import assert from "node:assert/strict";
import test from "node:test";
import { cancellationDeadline, depositRequired, refundFor, takaMinor, takaString } from "../src/lib/tour-payment-rules";

test("the deposit is capped at the booking total and handles a zero-fare trip", () => {
  assert.equal(takaString(depositRequired("1800.50", 750)), "750.00");
  assert.equal(takaString(depositRequired("320.50", 500)), "320.50");
  assert.equal(takaString(depositRequired("0", 500)), "0.00");
});

test("payment and refund calculations retain exact poisha", () => {
  assert.equal(takaMinor(" 501.01 "), BigInt(50101));
  assert.equal(takaMinor("501.001"), null);
  assert.equal(takaMinor("5e2"), null);
  assert.equal(refundFor("501.01", 50), "250.50");
  assert.equal(refundFor("1500.99", 100), "1500.99");
});

test("the cancellation cutoff uses whole days before the departure instant", () => {
  const departure = Date.parse("2030-01-12T19:00:00+06:00");
  assert.equal(cancellationDeadline(departure, 7), Date.parse("2030-01-05T19:00:00+06:00"));
  assert.equal(cancellationDeadline(departure, 0), departure);
});
