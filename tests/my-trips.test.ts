import { test } from "node:test";
import assert from "node:assert/strict";
import { Temporal } from "temporal-polyfill";
import { daysUntil, tripAction, tripCalendar } from "../src/lib/my-trips";

const schedule = {
  departureDate: Temporal.Instant.from("2026-12-22T01:00Z"),
  departureTime: "07:00",
  returnDate: Temporal.Instant.from("2026-12-24T14:00Z"),
  returnTime: "20:00",
};

test("counts calendar days across midnight in Dhaka", () => {
  assert.equal(daysUntil(schedule.departureDate, Date.parse("2026-12-21T17:59Z")), 1);
  assert.equal(daysUntil(schedule.departureDate, Date.parse("2026-12-21T18:00Z")), 0);
});
test("payment and refund actions respect review and hold state", () => {
  const pending = {
    status: "PENDING",
    reviewing: false,
    canPay: true,
    days: 1,
    rejected: false,
    refundPending: false,
  };
  const confirmed = { ...pending, status: "CONFIRMED" };
  assert.equal(tripAction(pending), "deposit");
  assert.equal(tripAction({ ...pending, rejected: true }), "retry");
  assert.equal(tripAction({ ...pending, status: "EXPIRED", rejected: true }), "report");
  assert.equal(tripAction({ ...confirmed, reviewing: true }), "review");
  assert.equal(tripAction(confirmed), "balance");
  assert.equal(tripAction({ ...confirmed, canPay: false }), "travel");
  assert.equal(tripAction({ ...confirmed, canPay: false, days: 7 }), "voucher");
  assert.equal(tripAction({ ...confirmed, status: "CANCELLED", refundPending: true }), "refund");
  assert.equal(tripAction({ ...confirmed, status: "REFUNDED" }), "details");
});
test("calendar uses UTC times, escapes fields, and folds Bengali without splitting characters", () => {
  const name = "সাজেক ".repeat(30);
  const event = tripCalendar(schedule, "UM-1", name, "Station, Dhaka", "Meet; here\r\nBEGIN:VEVENT");
  assert.match(event, /DTSTART:20261222T010000Z\r\nDTEND:20261224T140000Z/);
  assert.ok(event.includes("LOCATION:Station\\, Dhaka"));
  assert.ok(event.includes("Meet\\; here\\nBEGIN:VEVENT"));
  assert.ok(event.replaceAll("\r\n ", "").includes(name));
  for (const line of event.split("\r\n")) assert.ok(Buffer.byteLength(line) <= 75);
});
test("untimed trips are all-day events ending after the return date", () => {
  const event = tripCalendar({ ...schedule, departureTime: null, returnTime: null }, "UM-2", "Tour", null, "");
  assert.match(event, /DTSTART;VALUE=DATE:20261222\r\nDTEND;VALUE=DATE:20261225/);
  assert.ok(!event.includes("LOCATION:"));
});
