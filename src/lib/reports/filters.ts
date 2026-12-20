import { Temporal } from "temporal-polyfill";

export const sources = { real: "Real data", demo: "Demo data", all: "All data" };
export const tabs = { tours: "Tour summary", transactions: "Transactions", balances: "Outstanding balances", discounts: "Discounts" };
export const periods = {
  today: "Today", yesterday: "Yesterday", week: "This week", month: "This month",
  last: "Last month", all: "All time", custom: "Custom dates",
};
export const methods = {
  BKASH: "bKash", ROCKET: "Rocket", NAGAD: "Nagad", BANK_TRANSFER: "Bank transfer",
  DBBL: "DBBL", CASH: "Cash", OTHER: "Other",
};
export const statuses = {
  APPROVED: "Approved", PENDING: "Under review", REJECTED: "Rejected", REFUNDED: "Transfer returned",
  REFUND_DUE: "Refund due", REFUND_PAID: "Refund paid",
};

export type Params = Record<string, string | string[] | undefined>;
function choice<T extends object>(values: T, raw: Params[string], fallback: keyof T) {
  return typeof raw === "string" && Object.hasOwn(values, raw) ? raw as keyof T : fallback;
}
const text = (v: Params[string]) => typeof v === "string" ? v.trim().slice(0, 120) : "";
const id = (v: Params[string]) => !v ? "" : /^[1-9]\d{0,9}$/.test(text(v)) ? text(v) : "invalid";

export function filters(params: Params, today = Temporal.Now.plainDateISO("Asia/Dhaka")) {
  const source = choice(sources, params.source, "real");
  const tab = choice(tabs, params.tab, "tours");
  const period = tab === "balances" ? "all" : choice(periods, params.period, "month");
  let from = today, to = today, error = "";
  switch (period) {
    case "month": case "last":
      from = today.with({ day: 1 }).subtract({ months: period === "last" ? 1 : 0 });
      to = from.with({ day: from.daysInMonth });
      break;
    case "week":
      from = today.subtract({ days: today.dayOfWeek - 1 });
      to = from.add({ days: 6 });
      break;
    case "yesterday": from = to = today.subtract({ days: 1 }); break;
    case "custom":
      try {
        const start = text(params.from), end = text(params.to);
        from = Temporal.PlainDate.from(start);
        to = Temporal.PlainDate.from(end);
        if (start !== from.toString() || end !== to.toString() || start > end) throw new Error();
      } catch { error = "Choose valid dates with the start on or before the end."; }
  }
  const transactions = tab === "transactions";
  return {
    byTrip: transactions && params.dateBy === "departure",
    source, tab, period, error, from: from.toString(), to: to.toString(),
    tour: id(params.tour), trip: id(params.trip),
    method: transactions ? choice({ ...methods, "": "" }, params.method, "") : "",
    status: transactions ? choice({ ...statuses, "": "" }, params.status, "") : "",
    q: tab === "tours" ? "" : text(params.q),
  };
}
export type Filters = ReturnType<typeof filters>;

export function reportQuery(f: Filters, changes: Partial<Filters> = {}, page = 1) {
  const fields = { ...f, ...changes };
  const query = new URLSearchParams({ source: fields.source, tab: fields.tab });
  if (fields.tab !== "balances") {
    query.set("period", fields.period);
    if (fields.period === "custom") {
      query.set("from", fields.from);
      query.set("to", fields.to);
    }
  }
  if (fields.tour) query.set("tour", fields.tour);
  if (fields.trip) query.set("trip", fields.trip);
  if (fields.tab !== "tours" && fields.q) query.set("q", fields.q);
  if (fields.tab === "transactions") {
    if (fields.byTrip) query.set("dateBy", "departure");
    if (fields.status) query.set("status", fields.status);
    if (fields.method) query.set("method", fields.method);
  }
  if (page > 1) query.set("page", String(page));
  return query.toString();
}
