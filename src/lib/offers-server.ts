import "server-only";
import { db } from "@/prisma/db";
import { demo } from "./reports/source";
import {
  codeSchema,
  couponSchema,
  groupSchema,
  dhakaDay,
  discounted,
  eligible,
  visibleOffers,
  type GroupOffer,
  type Deal,
} from "./discounts";
import type { BookingTransaction } from "./reservation-inventory";
import type { BookingQuote } from "./booking-quote";

export async function offersReady(tx?: BookingTransaction) {
  const plan = db.raw.sql`SELECT to_regclass('public."BookingDiscount"') IS NOT NULL AS ready`
    .returnsRow({ ready: "pg/bool@1" })
    .build();
  const [row] = await (tx ? tx.query(plan) : db.runtime().query(plan));
  return row.ready;
}
export const demoTour = (slug: string) => demo.sandbox || slug.toLowerCase().startsWith("demo-");

// A late transfer can still be reconciled, but cannot reclaim a released coupon.
export const releasedCouponNote =
  "Coupon hold expired before payment was reported. Return any received funds or reject an unmatched transfer.";

// Count each reservation once. Payment review retains the slot even after seat expiry.
// A confirmed redemption stays consumed after a subsequent cancellation or refund.
export async function usage(account = 0, code = "", tx?: BookingTransaction) {
  const plan = db.raw.sql`
 SELECT x."couponCode" AS code, (${demo.sandbox}::boolean OR lower(t.slug) LIKE ${demo.tour}) AS sandbox,
 count(*)::int AS used, (count(*) FILTER(WHERE cb."customerAccountId"=${account}::int))::int AS mine
 FROM "BookingDiscount" x JOIN "Booking" b ON b.id=x."bookingId"
 JOIN "Departure" d ON d.id=b."departureId" JOIN "Tour" t ON t.id=d."tourId"
 LEFT JOIN "CustomerBooking" cb ON cb."bookingId"=b.id
 WHERE x."couponCode" IS NOT NULL AND (${code}::text='' OR x."couponCode"=${code})
 AND (b.status IN ('CONFIRMED','COMPLETED') OR b."confirmedAt" IS NOT NULL OR
 (b.status='PENDING' AND (b."holdExpiresAt">statement_timestamp() OR EXISTS
 (SELECT 1 FROM "Payment" p WHERE p."bookingId"=b.id AND p.status IN ('PENDING','APPROVED') AND p.notes IS DISTINCT FROM ${releasedCouponNote}))))
 GROUP BY 1,2`
    .returnsRow({ code: "pg/text@1", sandbox: "pg/bool@1", used: "pg/int4@1", mine: "pg/int4@1" })
    .build();
  return tx ? tx.query(plan) : db.runtime().query(plan);
}
export async function lockCoupon(tx: BookingTransaction, code: string) {
  await tx.query(
    db.raw.sql`SELECT code FROM "Coupon" WHERE code=${code} FOR UPDATE`
      .returnsRow({ code: "pg/text@1" })
      .build(),
  );
}
export async function priceOffers(
  tour: { id: number; slug: string },
  quote: BookingQuote,
  adults: number,
  input: unknown,
  account: number | undefined,
  tx?: BookingTransaction,
) {
  const parsed = codeSchema.safeParse(input);
  if (input !== undefined && input !== "" && !parsed.success) return null;
  const code = parsed.data;
  if (!(await offersReady(tx))) return code ? null : { quote, saving: null, requiresAccount: false };
  const orm = (tx ?? db).orm.public;
  if (code && tx) await lockCoupon(tx, code);
  const group = await orm.GroupOffer.where({ tourId: tour.id }).first();
  let deal: Deal | undefined;
  if (code) {
    const row = await orm.Coupon.where({ code, archived: false }).first();
    if (!row) return null;
    const settings = couponSchema.parse(JSON.parse(row.settings));
    if (tx && settings.perCustomer && !account) return null;
    const counts = (await usage(account, code, tx)).find((r) => r.sandbox === demoTour(tour.slug));
    deal = { code, settings, used: counts?.used ?? 0, mine: counts?.mine ?? 0 };
    if (!eligible(deal, tour.id, dhakaDay(Date.now()))) return null;
  }
  const result = discounted(
    quote,
    adults,
    group ? groupSchema.parse(JSON.parse(group.settings)) : undefined,
    deal,
  );
  if (!result) return null;
  return { ...result, requiresAccount: Boolean(result.saving?.couponCode && deal?.settings.perCustomer) };
}

export async function publicOffers(tours: { tourId: number; slug: string }[], account?: number) {
  const result = new Map<number, ReturnType<typeof visibleOffers>>();
  if (!tours.length || !(await offersReady())) return result;
  const [rows, groups, counts] = await Promise.all([
    db.orm.public.Coupon.where({ archived: false }).all(),
    db.orm.public.GroupOffer.all(),
    usage(account),
  ]);
  const parsed = rows
    .map((r) => ({ code: r.code, settings: couponSchema.parse(JSON.parse(r.settings)) }))
    .filter((r) => r.settings.listed);
  const policies = new Map<number, GroupOffer>(
    groups.map((g) => [g.tourId, groupSchema.parse(JSON.parse(g.settings))]),
  );
  const today = dhakaDay(Date.now());
  for (const { tourId, slug } of tours) {
    if (result.has(tourId)) continue;
    const deals = parsed.map((r) => {
      const count = counts.find((c) => c.code === r.code && c.sandbox === demoTour(slug));
      return { ...r, used: count?.used ?? 0, mine: count?.mine ?? 0 };
    });
    result.set(tourId, visibleOffers(deals, tourId, today, policies.get(tourId)));
  }
  return result;
}

export async function expiredCouponHold(tx: BookingTransaction, bookingId: number) {
  if (!(await offersReady(tx))) return false;
  const saving = await tx.orm.public.BookingDiscount.where({ bookingId }).first();
  if (!saving?.couponCode) return false;
  await lockCoupon(tx, saving.couponCode);
  const active = await tx.query(
    db.raw.sql`SELECT id FROM "Booking" WHERE id=${bookingId}::int AND "holdExpiresAt">clock_timestamp()`
      .returnsRow({ id: "pg/int4@1" })
      .build(),
  );
  return !active.length;
}
