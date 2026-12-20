import assert from "node:assert/strict";
import test from "node:test";
import {
  codeSchema,
  couponSchema,
  groupSchema,
  emptyCoupon,
  eligible,
  dhakaDay,
  discounted,
  visibleOffers,
} from "../src/lib/discounts";
import { depositRequired } from "../src/lib/tour-payment-rules";
const settings = couponSchema.parse({
  ...emptyCoupon,
  value: 200,
  limit: 4,
  start: "2026-12-20",
  end: "2026-12-21",
  tours: [2],
});
const deal = { code: "WINTER", settings, used: 3, mine: 0 };
const quote = {
  total: "3000.50",
  adultSubtotal: "2400.00",
  childSubtotal: "100.50",
  roomSurcharge: "500.00",
  seatsRequired: 3,
};
const group = groupSchema.parse({
  enabled: true,
  tiers: [
    { adults: 2, amount: 100 },
    { adults: 4, amount: 150 },
  ],
});

test("Dhaka end dates are inclusive, with independent tour, customer and global restrictions", () => {
  const last = Date.parse("2026-12-21T17:59:59.999Z");
  assert.equal(eligible(deal, 2, dhakaDay(last)), true);
  assert.equal(eligible(deal, 2, dhakaDay(last + 1)), false);
  assert.equal(eligible(deal, 2, "2026-12-19"), false);
  assert.equal(eligible(deal, 1, settings.start), false);
  for (const d of [
    { ...deal, used: 4 },
    { ...deal, mine: 1 },
    { ...deal, settings: { ...settings, active: false } },
  ])
    assert.equal(eligible(d, 2, settings.start), false);
  assert.equal(visibleOffers([deal], 2, settings.start).coupons.length, 0);
  assert.equal(
    visibleOffers([{ ...deal, settings: { ...settings, listed: true } }], 2, settings.start).coupons[0].code,
    "WINTER",
  );
});
test("Invalid rules are rejected before storage", () => {
  assert.equal(codeSchema.parse(" winter-26 "), "WINTER-26");
  assert.equal(couponSchema.safeParse({ ...settings, kind: "percent", value: 101 }).success, false);
  assert.equal(couponSchema.safeParse({ ...settings, end: "2026-12-01" }).success, false);
  assert.equal(groupSchema.safeParse({ ...group, tiers: [...group.tiers].reverse() }).success, false);
});
test("Only the larger offer applies, preserving a coupon on ties", () => {
  assert.equal(discounted(quote, 2, group, deal)?.saving?.couponCode, null);
  assert.equal(discounted(quote, 4, group, deal)?.saving?.amount, "600.00");
  assert.equal(discounted(quote, 1, group, deal)?.saving?.couponCode, "WINTER");
  assert.equal(discounted(quote, 2, { ...group, enabled: false })?.saving, null);
  assert.equal(discounted(quote, 2, group, { ...deal, settings: { ...settings, minimum: 3001 } }), null);
});
test("Percentage savings round down to poisha, protect room charges and cap deposits", () => {
  const percent = { ...deal, settings: { ...settings, kind: "percent" as const, value: 15 } };
  assert.equal(discounted(quote, 2, group, percent)?.saving?.amount, "375.07");
  assert.equal(
    discounted(quote, 2, group, { ...percent, settings: { ...percent.settings, cap: 300 } })?.quote.total,
    "2700.50",
  );
  const large = { ...deal, settings: { ...settings, value: 9999 } };
  assert.equal(discounted(quote, 2, group, large)?.quote.total, "500.00");
  const net = discounted({ ...quote, total: "2500.50", roomSurcharge: "0.00" }, 2, group, {
    ...deal,
    settings: { ...settings, value: 2200 },
  })!.quote.total;
  assert.equal(depositRequired(net, 500), BigInt(30050));
});

test("a large group discount never reduces child fares or room charges", () => {
  const large = { enabled: true, tiers: [{ adults: 2, amount: 3000 }] };
  assert.equal(discounted(quote, 2, large)?.quote.total, "600.50");
  const free = { ...quote, childSubtotal: "0", total: "2900.00" };
  const coupon = { ...deal, settings: { ...settings, value: 5000 } };
  assert.equal(discounted(free, 2, large, coupon)?.saving?.couponCode, null);
});
