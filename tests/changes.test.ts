import test from "node:test";
import assert from "node:assert/strict";
import { adjustment, validParty, type Person } from "../src/lib/changes";
import { results, money } from "../src/lib/reports/profit";
import type { RecordInput } from "../src/lib/reports/financial";
test("transfers carry the deposit, apply the saved discount once and include the fee", () => {
  assert.deepEqual(adjustment("9250", "500", 250, "5000", "8000"), {
    total: "9000.00",
    due: "4000.00",
    refund: "0.00",
    increase: true,
  });
  assert.equal(adjustment("7650", "0", 0, "5000", "8000").due, "2650.00");
  assert.equal(adjustment("8500", "0", 0, "10000", "10000").refund, "1500.00");
  assert.equal(adjustment("1200.01", "0.02", 0, "1200", "1200").refund, "0.01");
  assert.throws(() => adjustment("200", "250", 0, "100", "400"));
});
test("edits keep at least one adult and reject duplicate and foreign passenger IDs", () => {
  const adult: Person = {
    id: 3,
    name: "Nabila",
    phone: "",
    type: "ADULT",
    replace: false,
  };
  assert.ok(validParty([adult, { ...adult, id: 0, type: "INFANT" }], [adult]));
  assert.ok(!validParty([{ ...adult, type: "CHILD" }], [adult]));
  assert.ok(!validParty([adult, adult], [adult]));
  assert.ok(!validParty([{ ...adult, id: 1 }], [adult]));
  assert.ok(!validParty(Array(21).fill({ ...adult, id: 0 }), [adult]));
});
test("adjustment refunds and cancellation refunds are separate and do not inflate retained revenue", () => {
  const input: RecordInput = {
    id: 1,
    reference: "T",
    customer: "K",
    phone: "",
    source: "demo",
    tour: 1,
    trip: 1,
    title: "Test",
    departure: "2027-02-01",
    guests: 2,
    status: "CANCELLED",
    paid: "8500",
    fare: "8500",
    due: "0",
    refund: "5100",
    refundRef: "",
    cancelled: "2026-12-01",
    refunded: "",
    payments: [
      {
        method: "BKASH",
        status: "APPROVED",
        amount: "10000",
        reference: "Demo",
        date: "",
      },
      {
        method: "",
        status: "REFUND_DUE",
        amount: "1500",
        reference: "Adjustment",
        date: "",
      },
    ],
  };
  const a = results([input], []);
  assert.equal(a.refundDue, money("6600"));
  assert.equal(a.revenue, money("3400"));
  input.payments[1].status = "REFUND_PAID";
  const b = results([input], []);
  assert.equal(b.cash, money("8500"));
  assert.equal(b.refundDue, money("5100"));
  assert.equal(b.revenue, a.revenue);
});
