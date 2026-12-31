import { bookingBalance } from "../dashboard-summary";
import { takaMinor } from "../tour-payment-rules";
import type { RecordInput } from "./financial";

export type Budget = {
  guests: number;
  fare: string;
  lines: { name: string; perPerson: boolean; amount: string }[];
};
export const zero = BigInt(0);
export function money(value: string) {
  const n = takaMinor(value);
  if (n === null) throw Error("Invalid amount");
  return n;
}
export function margin(profit: bigint, revenue: bigint) {
  return revenue ? Number((profit * BigInt(10000)) / revenue) / 100 + "%" : "—";
}
export function forecast(b: Budget) {
  let fixed = zero,
    variable = zero;
  for (const item of b.lines)
    if (item.perPerson) variable += money(item.amount);
    else fixed += money(item.amount);
  const fare = money(b.fare),
    unit = fare - variable,
    count = BigInt(b.guests);
  const sales = fare * count,
    cost = fixed + variable * count,
    profit = sales - cost;
  return {
    sales,
    cost,
    profit,
    margin: margin(profit, sales),
    breakEven:
      unit > zero
        ? String((fixed + unit - BigInt(1)) / unit)
        : unit === zero && !fixed
          ? "0"
          : "Not reachable",
  };
}

type Cost = { state: string; amount: string; paid: string };
export function results(bookings: RecordInput[], costs: Cost[]) {
  let gross = zero,
    discount = zero,
    fares = zero,
    retained = zero,
    received = zero,
    review = zero,
    refundDue = zero,
    refunded = zero,
    receivable = zero,
    outstanding = zero,
    expenses = zero,
    paid = zero,
    guests = 0;
  for (const b of bookings) {
    let verified = zero, adjustment = zero;
    for (const p of b.payments) {
      if (p.status === "REFUND_PAID") { refunded += money(p.amount); adjustment += money(p.amount); }
      if (p.status === "REFUND_DUE") { refundDue += money(p.amount); adjustment += money(p.amount); }
      if (p.status === "APPROVED") verified += money(p.amount);
      if (p.status === "PENDING") review += money(p.amount);
    }
    received += verified;
    const refund = money(b.refund);
    if (b.refunded) refunded += refund;
    else refundDue += refund;
    if (b.status === "CONFIRMED" || b.status === "COMPLETED") {
      guests += b.guests;
      gross += money(b.discount?.original ?? b.fare);
      discount += money(b.discount?.amount ?? "0");
      fares += money(b.fare);
      receivable += money(b.due);
      outstanding += bookingBalance(
        b.due,
        b.payments.filter((p) => p.status === "PENDING"),
      ).outstanding;
    } else if (b.status === "CANCELLED" && verified > refund + adjustment) retained += verified - refund - adjustment;
  }
  for (const c of costs)
    if (c.state === "approved") {
      expenses += money(c.amount);
      paid += money(c.paid);
    }
  const revenue = fares + retained,
    profit = revenue - expenses;
  return {
    guests,
    gross,
    discount,
    fares,
    retained,
    revenue,
    received,
    review,
    refundDue,
    refunded,
    receivable,
    outstanding,
    expenses,
    paid,
    owed: expenses - paid,
    profit,
    cash: received - refunded - paid,
  };
}
export type Totals = ReturnType<typeof results>;
export const measures: Record<Exclude<keyof Totals, "guests">, string> = {
  revenue: "Revenue",
  expenses: "Expenses",
  profit: "Operating profit",
  gross: "Original fares",
  discount: "Discounts",
  fares: "Net booked fares",
  retained: "Cancellation fees",
  received: "Verified receipts",
  receivable: "Customer balance incl. review",
  outstanding: "Still to collect",
  review: "Payments under review",
  refundDue: "Refunds due",
  refunded: "Refunds paid",
  paid: "Paid to vendors",
  owed: "Due to vendors",
  cash: "Cash remaining",
};
export function totalsRows(t: Totals): [string, bigint][] {
  return (Object.keys(measures) as (keyof typeof measures)[]).map((k) => [measures[k], t[k]]);
}
export function snapshot(t: Totals) {
  return JSON.stringify(t, (_, v) => (typeof v === "bigint" ? String(v) : v));
}
export function restore(value: string): Totals {
  return JSON.parse(value, (_, v) => (typeof v === "string" ? BigInt(v) : v));
}
export function blockers(t: Totals, pending: number) {
  return [
    pending && "Expense approvals",
    t.review && "Payments under review",
    t.receivable && "Unverified balances",
    t.refundDue && "Refunds due",
    t.owed && "Vendor balances",
  ]
    .filter(Boolean)
    .join(" · ");
}
