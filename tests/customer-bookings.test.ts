import { test } from "node:test";
import assert from "node:assert/strict";
import { phoneSearchDigits } from "../src/lib/booking-search";
import { bookingTab } from "../src/lib/customer-bookings";

test("phone searches normalize local, international and Bangla numbers", () => {
  for (const value of ["01700-000000", "+880 1700 000 000", "০১৭০০ ০০০০০০", "008801700000000"]) {
    assert.equal(phoneSearchDigits(value), "01700000000");
  }
  assert.equal(phoneSearchDigits("UM-1234"), "");
  assert.equal(phoneSearchDigits("( )"), "");
});

test("booking tabs keep confirmed trips upcoming and expired payments under review visible", () => {
  assert.equal(bookingTab("CONFIRMED", 3, 2, true), "upcoming");
  assert.equal(bookingTab("CONFIRMED", 1, 2, false), "history");
  assert.equal(bookingTab("PENDING", 3, 2, false), "pending");
  assert.equal(bookingTab("EXPIRED", 3, 2, true), "pending");
  for (const status of ["CANCELLED", "COMPLETED", "REFUNDED", "EXPIRED"]) {
    assert.equal(bookingTab(status, 3, 2, false), "history");
  }
});
