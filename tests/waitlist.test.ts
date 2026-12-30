import test from "node:test";
import assert from "node:assert/strict";
import { waitState, waitPriority, fits, waitPhone } from "../src/lib/waitlist";

test("local numbers and country codes normalize for duplicate checks", () => {
  for (const phone of ["01712345678", "+880 1712-345678", "8801712345678"])
    assert.equal(waitPhone(phone), "01712345678");
  for (const phone of ["", "01712", "01212345678", "017123456789", "0171234567X"])
    assert.equal(waitPhone(phone), "");
});

test("only active requests with enough seats qualify for an opening", () => {
  assert.equal(fits("Waiting", 3, 2), false);
  assert.equal(fits("Waiting", 2, 2), true);
  assert.equal(fits("Contacted", 1, 2), true);
  for (const s of ["Left", "Closed", "Booked", "Reserved"] as const) assert.equal(fits(s, 1, 3), false);
});

test("groups that fit go first and keep their original order", () => {
  const list = [false, true, true, true].map((ready, id) => ({
    id,
    ready,
    joined: id === 1 ? "2027-01-02" : "2027-01-01",
  }));
  assert.deepEqual(
    list.sort(waitPriority).map((r) => r.id),
    [2, 3, 1, 0],
  );
});

test("a temporary hold is separate from a conversion and withdrawn requests stay out", () => {
  const row = { withdrawn: false, held: false, future: true, contacted: true, booking: 0 };
  assert.equal(waitState(row), "Contacted");
  assert.equal(waitState({ ...row, held: true }), "Reserved");
  assert.equal(waitState({ ...row, future: false }), "Closed");
  assert.equal(waitState({ ...row, booking: 8, future: false }), "Booked");
  assert.equal(waitState({ ...row, booking: 8, withdrawn: true }), "Left");
});
