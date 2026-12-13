import assert from "node:assert/strict";
import test from "node:test";
import { summarizeTrip, takaLabel, waitingTime } from "../src/lib/dashboard-summary";

const guest = { passengerType: "ADULT", seatAssignment: { departureId: 1 }, roomAssignments: [{ hotelStayId: 4 }] };
const booking = {
  dueAmount: "0", payments: [], childFeeEnabledAtBooking: false,
  roomOptionId: 1, passengers: [guest],
};
const trip = { id: 1, hotelStays: [{ id: 4 }], bookings: [booking] };

test("readiness requires confirmed guests and every requested stay", () => {
  assert.equal(summarizeTrip({ ...trip, bookings: [] }).ready, false);
  assert.equal(summarizeTrip(trip).ready, true);
  const missing = summarizeTrip({ ...trip, hotelStays: [] });
  assert.equal(missing.needsHotelStay, true);
  assert.equal(missing.ready, false);
  const partial = summarizeTrip({ ...trip, hotelStays: [{ id: 4 }, { id: 5 }], bookings: [booking, booking] });
  assert.equal(partial.incompleteStays, 1);
  assert.equal(partial.guestsWithAllRooms, 0);
  assert.equal(partial.guestsNeedingRooms, 2);
  assert.equal(partial.ready, false);
});

test("seat progress respects child pricing and the departure, rooms only apply when requested", () => {
  const child = { ...guest, passengerType: "CHILD", seatAssignment: null };
  const family = { ...booking, roomOptionId: null, passengers: [guest, child, { ...child, passengerType: "INFANT" }] };
  const summary = summarizeTrip({ ...trip, bookings: [family] });
  assert.equal(summary.passengers, 3);
  assert.equal(summary.seatsRequired, 1);
  assert.equal(summary.guestsNeedingRooms, 0);
  assert.equal(summary.ready, true);
  const paidChild = summarizeTrip({ ...trip, id: 2, bookings: [{ ...family, childFeeEnabledAtBooking: true }] });
  assert.equal(paidChild.seatsRequired, 2);
  assert.equal(paidChild.seatsAssigned, 0);
  assert.equal(paidChild.ready, false);
});

test("pending transfers are separate from collections and never reduce another booking's balance", () => {
  const pending = { ...booking, dueAmount: "500", payments: [{ amount: "500" }] };
  const covered = summarizeTrip({ ...trip, bookings: [pending] });
  assert.equal(covered.ready, false);
  assert.equal(covered.outstanding, BigInt(0));
  assert.equal(covered.underReview, BigInt(50000));
  const summary = summarizeTrip({ ...trip, bookings: [
    { ...pending, dueAmount: "400" }, { ...pending, dueAmount: "700.25" }, { ...booking, dueAmount: "1200" },
  ] });
  assert.equal(takaLabel(summary.outstanding), "৳1,400.25");
  assert.equal(takaLabel(summary.underReview), "৳1,000");
  assert.equal(takaLabel("1234567890123456.50"), "৳1,234,567,890,123,456.50");
});

test("queue age handles clock skew and minute, hour and day boundaries", () => {
  const since = new Date(0);
  assert.equal(waitingTime(since, -100), "Just now");
  assert.equal(waitingTime(since, 60_000), "1 min ago");
  assert.equal(waitingTime(since, 3600_000), "1 hr ago");
  assert.equal(waitingTime(since, 86400_000), "1 day ago");
});
