import { z } from "zod";
import type { BookingQuote } from "./booking-quote";
import { takaMinor, takaString } from "./tour-payment-rules";

const whole = z.number().int().min(1).max(99999999);
const date = z.union([z.literal(""), z.iso.date()]);
export const codeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9][A-Z0-9_-]{2,29}$/);
export const couponSchema = z
  .object({
    kind: z.enum(["fixed", "percent"]),
    value: whole,
    cap: whole.nullable(),
    minimum: whole.nullable(),
    start: date,
    end: date,
    limit: whole.nullable(),
    perCustomer: whole.nullable(),
    tours: z.array(z.number().int().positive().max(2147483647)).max(500),
    active: z.boolean(),
    listed: z.boolean(),
  })
  .refine((c) => c.kind !== "percent" || c.value <= 100, "Percentage must be between 1 and 100.")
  .refine((c) => !c.start || !c.end || c.start <= c.end, "End date must be on or after start date.")
  .refine((c) => c.kind === "percent" || !c.cap, "Only percentages can have a cap.");
export const groupSchema = z
  .object({
    enabled: z.boolean(),
    tiers: z.array(z.object({ adults: z.number().int().min(2).max(20), amount: whole })).max(10),
  })
  .refine((g) => !g.enabled || g.tiers.length > 0, "Add a group size before enabling discounts.")
  .refine(
    (g) =>
      g.tiers.every(
        (tier, i) => !i || (tier.adults > g.tiers[i - 1].adults && tier.amount > g.tiers[i - 1].amount),
      ),
    "Increase both group size and savings in each row.",
  );
export type Coupon = z.infer<typeof couponSchema>;
export type GroupOffer = z.infer<typeof groupSchema>;
export type Saving = { original: string; amount: string; couponCode: string | null; rule: string };
export type Deal = { code: string; settings: Coupon; used: number; mine: number };
export type PublicOffers = {
  coupons: {
    code: string;
    kind: Coupon["kind"];
    value: number;
    cap: number | null;
    minimum: number | null;
    end: string;
  }[];
  tiers: GroupOffer["tiers"];
};
export const emptyCoupon: Coupon = {
  active: true,
  listed: false,
  kind: "fixed",
  value: 0,
  minimum: null,
  cap: null,
  limit: null,
  perCustomer: 1,
  tours: [],
  start: "",
  end: "",
};
export function dhakaDay(now = Date.now()) {
  return new Date(now + 6 * 3600000).toISOString().slice(0, 10);
}
export function couponStatus(c: Coupon, today: string, used: number) {
  if (!c.active) return "Inactive";
  if (c.end && today > c.end) return "Expired";
  if (c.start && today < c.start) return "Scheduled";
  if (c.limit && used >= c.limit) return "Exhausted";
  return "Active";
}
export function eligible(d: Deal, tourId: number, today: string) {
  const c = d.settings;
  return (
    couponStatus(c, today, d.used) === "Active" &&
    (!c.tours.length || c.tours.includes(tourId)) &&
    (!c.perCustomer || d.mine < c.perCustomer)
  );
}
export function visibleOffers(
  deals: Deal[],
  tourId: number,
  today: string,
  group?: GroupOffer,
): PublicOffers {
  return {
    coupons: deals
      .filter((d) => d.settings.listed && eligible(d, tourId, today))
      .map(({ code, settings: { kind, value, cap, minimum, end } }) => ({
        code,
        kind,
        value,
        cap,
        minimum,
        end,
      })),
    tiers: group?.enabled ? group.tiers : [],
  };
}
const bdt = (n: number) => BigInt(n) * BigInt(100);
export function discounted(quote: BookingQuote, adults: number, group?: GroupOffer, deal?: Deal) {
  const adultFare = takaMinor(quote.adultSubtotal)!;
  const fares = adultFare + takaMinor(quote.childSubtotal)!;
  const original = takaMinor(quote.total)!;
  const tier = group?.enabled ? [...group.tiers].reverse().find((t) => t.adults <= adults) : undefined;
  const groupValue = tier ? bdt(tier.amount) * BigInt(adults) : BigInt(0);
  const groupAmount = groupValue > adultFare ? adultFare : groupValue;
  const c = deal?.settings;
  let coupon = BigInt(0);
  if (c) {
    if (c.minimum && original < bdt(c.minimum)) return null;
    coupon = c.kind === "percent" ? (fares * BigInt(c.value)) / BigInt(100) : bdt(c.value);
    if (c.cap && coupon > bdt(c.cap)) coupon = bdt(c.cap);
    if (!coupon || !fares) return null;
  }
  if (coupon > fares) coupon = fares;
  const useGroup = groupAmount >= coupon;
  const amount = useGroup ? groupAmount : coupon;
  if (amount === BigInt(0)) return { quote, saving: null };
  const saving: Saving = {
    original: quote.total,
    amount: takaString(amount),
    couponCode: useGroup ? null : deal!.code,
    rule: useGroup
      ? JSON.stringify(tier)
      : JSON.stringify({ kind: c!.kind, value: c!.value, cap: c!.cap, minimum: c!.minimum }),
  };
  return { quote: { ...quote, total: takaString(original - amount) }, saving };
}
