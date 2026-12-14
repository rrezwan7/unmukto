import { phoneSearchDigits } from "../booking-search";
import { bookingBalance, takaLabel } from "../dashboard-summary";
import { takaMinor } from "../tour-payment-rules";
import { methods, sources, statuses, tabs, type Filters } from "./filters";

export type Payment = {
  method: keyof typeof methods | "";
  status: keyof typeof statuses;
  amount: string; reference: string; date: string;
};
export type RecordInput = {
  id: number; reference: string; customer: string; phone: string;
  source: string; tour: number; trip: number; title: string; departure: string;
  guests: number; status: string; paid: string; fare: string; due: string; payments: Payment[];
  refund: string; refundRef: string; cancelled: string; refunded: string;
};
export type Cell = string | number | bigint;
type Row = { cells: Cell[]; booking?: number; trip?: number; phone?: string };
const zero = BigInt(0);
const newTotals = () => ({
  collected: zero, outstanding: zero, refunds: zero, reviewing: zero, refundDue: zero, guests: 0,
});
type Totals = ReturnType<typeof newTotals>;

function amount(value: string) {
  const minor = takaMinor(value);
  if (minor === null) throw new Error("Invalid payment amount in booking record");
  return minor;
}
export function display(value: Cell) {
  if (typeof value !== "bigint") return String(value);
  return value < zero ? "−" + takaLabel(-value) : takaLabel(value);
}
const headings = {
  tours: ["Tour", "Departure", "Guests", "Collected", "To collect", "Under review", "Refunds paid", "Net"],
  transactions: ["Date", "Customer", "Booking", "Tour", "Method", "Reference", "Status", "Amount"],
  balances: ["Departure", "Customer", "Phone", "Booking", "Tour", "Fare", "Paid", "Under review", "To collect"],
};
function metrics(tab: Filters["tab"], t: Totals): [string, bigint][] {
  if (tab === "balances") return [["Still to collect", t.outstanding], ["Under review", t.reviewing]];
  return [
    ["Collected", t.collected],
    tab === "tours" ? ["Still to collect", t.outstanding] : ["Under review", t.reviewing],
    ["Refunds paid", t.refunds], ["Net collected", t.collected - t.refunds],
  ];
}

export function buildReport(input: RecordInput[], f: Filters, now = new Date()) {
  const tours = new Map<number, string>();
  const trips = new Map<number, { title: string; tour: number }>();
  const scoped = input.filter(b => b.source === f.source || f.source === "all");
  for (const b of scoped) {
    tours.set(b.tour, b.title);
    trips.set(b.trip, { title: b.departure + " · " + b.title, tour: b.tour });
  }
  const selectedTour = tours.get(Number(f.tour));
  const selectedTrip = trips.get(Number(f.trip));
  const error = f.error || ((f.tour && !selectedTour) || (f.trip && (!selectedTrip || (f.tour && selectedTrip.tour !== Number(f.tour))))
    ? "That tour or departure is unavailable for this data source. Clear the filters." : "");
  const range = f.period === "all" ? "All time" : f.from + " to " + f.to;
  const period = f.tab === "balances" ? "Current balances" :
    (f.tab === "tours" || f.byTrip ? "Departure dates · " : "Transaction dates · ") + range;
  const inPeriod = (date: string) => f.period === "all" || (date.slice(0,10) >= f.from && date.slice(0,10) <= f.to);
  const query = f.q.toLowerCase();
  const phone = phoneSearchDigits(f.q);
  const groups = (f.source === "all" ? ["real", "demo"] as const : [f.source]).map(source => {
    const totals = newTotals();
    const breakdown = new Map<string, bigint>();
    const departures = new Map<number, { title: string; date: string; totals: Totals }>();
    const rows: Row[] = [];
    for (const b of scoped) {
      if (error || b.source !== source || (f.tour && b.tour !== Number(f.tour)) || (f.trip && b.trip !== Number(f.trip))) continue;
      const customer = b.customer || "Guest";
      const match = !query || [customer, b.reference, b.phone].some(v => v.toLowerCase().includes(query))
        || Boolean(phone && phoneSearchDigits(b.phone).includes(phone));
      const confirmed = b.status === "CONFIRMED";
      const pending = b.payments.filter(p => p.status === "PENDING");
      const balance = bookingBalance(b.due, pending);
      if (f.tab === "balances") {
        if (!confirmed || !match || amount(b.due) === zero) continue;
        totals.outstanding += balance.outstanding;
        totals.reviewing += balance.underReview;
        rows.push({ booking: b.id, phone: b.phone, cells: [b.departure, customer, b.phone, b.reference, b.title,
          amount(b.fare), amount(b.paid), balance.underReview, balance.outstanding] });
        continue;
      }
      if (f.tab === "tours" && !inPeriod(b.departure)) continue;
      const trip = departures.get(b.trip) ?? { title: b.title, date: b.departure, totals: newTotals() };
      if (f.tab === "tours") {
        departures.set(b.trip, trip);
        if (confirmed || b.status === "COMPLETED") trip.totals.guests += b.guests;
        if (confirmed) {
          totals.outstanding += balance.outstanding;
          trip.totals.outstanding += balance.outstanding;
        }
      }
      // A cancellation refund belongs to the booking, never to each instalment.
      const events = [...b.payments];
      if (b.cancelled && amount(b.refund) > zero) events.push({
        method: "", status: b.refunded ? "REFUND_PAID" : "REFUND_DUE", date: b.refunded || b.cancelled,
        reference: b.refundRef, amount: b.refund,
      });
      for (const p of events) {
        const method = p.method ? methods[p.method] : "—";
        if (f.tab === "transactions") {
          if (!inPeriod(f.byTrip ? b.departure : p.date) || (f.method && f.method !== p.method) || (f.status && p.status !== f.status)
            || (!match && !p.reference.toLowerCase().includes(query))) continue;
          rows.push({ booking: b.id, cells: [p.date, customer, b.reference, b.title, method, p.reference, statuses[p.status], amount(p.amount)] });
        }
        const value = amount(p.amount);
        if (p.status === "APPROVED") breakdown.set(method, (breakdown.get(method) ?? zero) + value);
        for (const target of [totals, trip.totals]) {
          if (p.status === "APPROVED") target.collected += value;
          if (p.status === "REFUND_PAID") target.refunds += value;
          if (p.status === "REFUND_DUE") target.refundDue += value;
          if (p.status === "PENDING") target.reviewing += value;
        }
      }
    }
    for (const [id, { title, date, totals: t }] of departures) {
      rows.push({ trip: id, cells: [title, date, t.guests, t.collected, t.outstanding, t.reviewing, t.refunds, t.collected - t.refunds] });
    }
    const dateIndex = f.tab === "tours" ? 1 : 0;
    rows.sort((a,b) => String(a.cells[dateIndex]).localeCompare(String(b.cells[dateIndex])) * (f.tab === "transactions" ? -1 : 1));
    const summary = metrics(f.tab, totals);
    const pending: [string, bigint][] = [];
    if (f.tab === "tours") pending.push(["Under review", totals.reviewing]);
    if (f.tab !== "balances") pending.push(["Refunds due", totals.refundDue]);
    return { source, label: sources[source], summary, pending, rows, breakdown: Array.from(breakdown) };
  });
  const description = [period, selectedTrip?.title || selectedTour, f.method && methods[f.method],
    f.status && statuses[f.status], f.q && "Search · " + f.q].filter(Boolean).join("  /  ");
  const generated = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka",
  }).format(now) + " · Bangladesh time";
  return { error, groups, tours, trips, generated, description, period, f, title: tabs[f.tab], columns: headings[f.tab] };
}
export type Report = ReturnType<typeof buildReport>;
