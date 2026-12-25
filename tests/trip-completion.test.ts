import assert from "node:assert/strict";
import test from "node:test";
import { Temporal } from "temporal-polyfill";
import { phaseFor, eligibleBookings, completionBlocker } from "../src/lib/trip-completion";
import type { Traveller } from "../src/lib/boarding";
import type { RecordInput } from "../src/lib/reports/financial";

test("trip phases respect timed returns, Dhaka end of day and explicit decisions", () => {
  const departureDate = Temporal.Instant.from("2026-12-21T10:00+06:00");
  const returnDate = Temporal.Instant.from("2026-12-22T14:00+06:00");
  const schedule = { departureDate, returnDate, departureTime: "10:00", returnTime: "14:00" };
  const start = departureDate.epochMilliseconds;
  const end = returnDate.epochMilliseconds;
  assert.equal(phaseFor(schedule, "", start - 1), "Upcoming");
  assert.equal(phaseFor(schedule, "", start), "In progress");
  assert.equal(phaseFor(schedule, "Reopened", end), "Awaiting completion");
  assert.equal(phaseFor(schedule, "Cancelled", start), "Cancelled");
  assert.equal(phaseFor(schedule, "Completed", end), "Completed");
  const untimed = { ...schedule, returnTime: null };
  assert.equal(phaseFor(untimed, "", end), "In progress");
  assert.equal(phaseFor(untimed, "", Date.parse("2026-12-22T18:00Z")), "Awaiting completion");
});

test("only returned trips with a current finalized roster can complete", () => {
  assert.ok(completionBlocker("In progress", 3, true, false));
  assert.ok(completionBlocker("Awaiting completion", 0, true, false));
  assert.ok(completionBlocker("Awaiting completion", 3, false, false));
  assert.ok(completionBlocker("Awaiting completion", 3, true, true));
  assert.equal(completionBlocker("Awaiting completion", 3, true, false), "");
});

test("only fully paid confirmed bookings with a boarded passenger can change status", () => {
  const sales: RecordInput[] = Array.from({ length: 7 }, (_, id) => ({
    id,
    reference: String(id),
    status: "CONFIRMED",
    fare: "1200",
    paid: "1200",
    due: "0",
    payments: [],
    customer: "Mita",
    phone: "",
    source: "demo",
    tour: 1,
    trip: 1,
    title: "Hill",
    departure: "2026-12-21",
    guests: 1,
    refund: "0",
    refundRef: "",
    cancelled: "",
    refunded: "",
  }));
  sales[1].due = "700";
  sales[2].paid = "500";
  sales[3].status = "CANCELLED";
  sales[4].status = "COMPLETED";
  sales[5].payments.push({ status: "PENDING", amount: "10", method: "BKASH", date: "", reference: "TX" });
  const roster = sales.map(
    ({ reference }) =>
      ({
        reference,
        state: reference === "6" ? "Absent" : "Boarded",
      }) as Traveller,
  );
  roster.push({ reference: "0", state: "Absent" } as Traveller);
  assert.deepEqual(eligibleBookings(sales, roster), [0]);
});
