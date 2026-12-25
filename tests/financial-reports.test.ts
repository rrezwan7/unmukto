import { results, forecast, margin, blockers, snapshot, restore, money } from "../src/lib/reports/profit";
import assert from "node:assert/strict";
import test from "node:test";
import { Temporal } from "temporal-polyfill";
import { filters, reportQuery } from "../src/lib/reports/filters";
import { buildReport, type RecordInput } from "../src/lib/reports/financial";
import { reportExcel } from "../src/lib/reports/excel";
import { reportPdf } from "../src/lib/reports/pdf";

const booking: RecordInput = {
  id: 5, reference: "CHECK", customer: "রুবেল", phone: "01700000000",
  source: "real", tour: 12, trip: 23, title: "Lake", departure: "2026-12-29", guests: 2,
  status: "CONFIRMED", paid: "500", fare: "1200", due: "700",
  refund: "0", refundRef: "", cancelled: "", refunded: "",
  payments: [
    { method: "BKASH", status: "APPROVED", amount: "500", reference: "=TEST", date: "2026-12-01 00:00" },
    { method: "BANK_TRANSFER", status: "PENDING", amount: "300.50", reference: "B", date: "2026-12-31 23:59" },
  ],
};
const demo: RecordInput = {
  ...booking, id: 7, source: "demo", status: "CANCELLED", refund: "720", cancelled: "2026-12-31", refunded: "2027-01-01",
  payments: [booking.payments[0], { ...booking.payments[1], amount: "700", status: "APPROVED" },
    { ...booking.payments[0], status: "REFUNDED" }, { ...booking.payments[0], status: "REJECTED" }],
};
const input = [booking, demo];
const today = Temporal.PlainDate.from("2026-12-14");
const report = (params: Record<string,string>) => buildReport(input, filters(params, today));

test("default and unknown scopes exclude demo, all keeps amounts separate even on one departure", () => {
  for (const source of ["real", "", "toString"]) {
    assert.deepEqual(report({ source }).groups.map(g => g.rows[0].cells.slice(2)),
      [[2, BigInt(50000), BigInt(39950), BigInt(30050), BigInt(0), BigInt(50000)]]);
  }
  const groups = report({ source: "all" }).groups;
  assert.equal(groups.length, 2);
  assert.deepEqual(groups[1].rows[0].cells.slice(2), [0, BigInt(120000), BigInt(0), BigInt(0), BigInt(72000), BigInt(48000)]);
  assert.equal(report({ tab: "balances", source: "all" }).groups[1].rows.length, 0);
  assert.ok(report({ trip: "24" }).error);
});

test("activity dates include both endpoints, record refunds once, and allow negative net", () => {
  const params = { tab: "transactions", source: "demo" };
  assert.equal(report(params).groups[0].rows.length, 4);
  const january = report({ ...params, period: "custom", from: "2027-01-01", to: "2027-01-01" }).groups[0];
  assert.equal(january.rows.length, 1);
  assert.equal(january.summary[3][1], BigInt(-72000));
  const unpaid = buildReport([{ ...demo, refunded: "" }],filters(params, today)).groups[0];
  assert.equal(unpaid.pending[0][1], BigInt(72000));
  assert.equal(unpaid.summary[3][1], BigInt(120000));
  assert.equal(report({ ...params, method: "BANK_TRANSFER", q: "B" }).groups[0].rows.length, 1);
  assert.equal(report({ tab: "balances", q: "01700-000000" }).groups[0].rows.length, 1);
});

test("custom ranges and filter links retain selected dates and source", () => {
  assert.ok(report({ period: "custom", from: "2026-01-30", to: "2026-01-02" }).error);
  assert.equal(filters({period:"week"}, today).to, "2026-12-20");
  const f = filters({ tab:"transactions", source:"demo", period:"custom", from:"2026-02-01", to:"2026-02-28", q:"=TEST", dateBy:"departure" });
  assert.deepEqual(filters(Object.fromEntries(new URLSearchParams(reportQuery(f)))), f);
});

test("both exports support Bengali, multiple sources and multiple pages", async () => {
  const r = buildReport(Array(25).fill(input).flat(), filters({ tab:"transactions", source:"all", period:"all" }));
  assert.equal((await reportExcel(r)).subarray(0,2).toString(), "PK");
  const pdf = (await reportPdf(r)).toString("latin1");
  assert.ok((pdf.match(/\/Type \/Page\b/g) ?? []).length > 2);
});

test("discount reports use confirmed fare snapshots once per booking and keep demo totals separate", async () => {
  const coupon = { ...booking, discount: { original: "1350", amount: "150", couponCode: "HELLO" } };
  const group = { ...demo, status: "COMPLETED", discount: { original: "1500", amount: "300", couponCode: null } };
  const rows = [coupon, group, booking, demo, { ...coupon, status: "PENDING" }];
  const f = filters({ tab: "discounts", source: "all", period: "all" });
  const r = buildReport(rows, f);
  assert.deepEqual(r.groups[0].summary.map(([,value]) => value), [255000,15000,0,240000].map(BigInt));
  assert.deepEqual(r.groups[1].summary.map(([,value]) => value), [150000,0,30000,120000].map(BigInt));
  assert.equal(buildReport(rows,{ ...f, q:"hello" }).groups[0].rows.length, 1);
  assert.equal((await reportExcel(r)).subarray(0,2).toString(), "PK");
  assert.equal((await reportPdf(r)).subarray(0,4).toString(), "%PDF");
});

test("trip profit counts discounts once, incurred costs in full and verified money only", () => {
  const totals = results([{...booking, discount:{ original:"1400", amount:"200", couponCode:"SALE" }}], [
    {state:"approved", amount:"730.75", paid:"130.25"},
    {state:"void", amount:"250", paid:"250"},
    {state:"pending", amount:"500", paid:"500"},
    {state:"rejected", amount:"250", paid:"250"},
  ]);
  assert.equal(totals.gross, money("1400"));
  assert.equal(totals.discount, money("200"));
  assert.equal(totals.profit, money("469.25"));
  assert.equal(totals.cash, money("369.75"));
  assert.equal(totals.owed, money("600.50"));
  assert.equal(totals.review, money("300.50"));
  assert.equal(totals.receivable, money("700"));
  assert.equal(totals.outstanding, money("399.50"));
  assert.deepEqual(restore(snapshot(totals)), totals);
  assert.match(blockers(totals, 1), /Expense approvals.*Payments.*Vendor/);
});

test("refund settlement only changes cash and refund liability, returned transfers are excluded", () => {
  const pending = results([{...demo, refunded:""}], []);
  const settled = results([demo], []);
  assert.equal(pending.profit, money("480"));
  assert.equal(pending.cash, money("1200"));
  assert.equal(pending.refundDue, money("720"));
  assert.equal(settled.profit, pending.profit);
  assert.equal(settled.cash, money("480"));
  assert.equal(blockers(settled, 0), "");
  assert.equal(results([{...booking,status:"COMPLETED"}],[]).revenue,money("1200"));
});

test("break-even rounds up and flags unprofitable passenger rates", () => {
  const plan = { guests:5, fare:"1200", lines:[
    {name:"Bus",amount:"2100",perPerson:false}, {name:"Food",amount:"200",perPerson:true}
  ] };
  assert.equal(forecast(plan).breakEven, "3");
  assert.equal(forecast(plan).profit, money("2900"));
  assert.equal(forecast({...plan,fare:"199"}).breakEven, "Not reachable");
  assert.equal(margin(-money("10"),money("20")),"-50%");
  assert.equal(margin(money("0"),money("0")),"—");
});
