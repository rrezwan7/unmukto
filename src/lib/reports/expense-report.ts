import { type Cell, type ExportReport } from "./financial";
import { dataSource, ledgers, today, type Ledger } from "./ledgers";
import { money, zero, margin, totalsRows } from "./profit";
import { sources } from "./filters";

export const views = {
  profit: "Profit by trip",
  monthly: "Monthly summary",
  register: "Expense register",
  vendors: "Vendor balances",
};
export type View = keyof typeof views;
type Params = Record<string, string | string[] | undefined>;
export function sum(items: Ledger[]) {
  return items.reduce(
    (a, l) => ({
      revenue: a.revenue + l.totals.revenue,
      expenses: a.expenses + l.totals.expenses,
      profit: a.profit + l.totals.profit,
      owed: a.owed + l.totals.owed,
      budget: a.budget + (l.plan?.cost ?? zero),
    }),
    { revenue: zero, expenses: zero, profit: zero, owed: zero, budget: zero },
  );
}
export function groupBy(items: Ledger[], key: (l: Ledger) => string) {
  const groups = new Map<string, Ledger[]>();
  for (const l of items) {
    const name = key(l);
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name)!.push(l);
  }
  return Array.from(groups, ([name, rows]) => ({ name, ...sum(rows) }));
}
export async function expenseReport(q: Params) {
  const source = dataSource(q.source);
  const view: View = typeof q.view === "string" && Object.hasOwn(views, q.view) ? (q.view as View) : "profit";
  const month = typeof q.month === "string" && /^\d{4}-(0[1-9]|1[012])$/.test(q.month) ? q.month : "";
  const all = await ledgers(source);
  const trip = q.trip ? Number(q.trip) : 0;
  const items = all.filter((l) => (!q.trip || l.id === trip) && l.day.startsWith(month));
  const totals = sum(items),
    monthly = groupBy(items, (l) => l.day.slice(0, 7));
  const category = new Map<string, bigint>();
  const costs = items.flatMap((l) =>
    l.expenses
      .filter((e) => e.state === "approved")
      .map((e) => {
        category.set(e.category, (category.get(e.category) ?? zero) + money(e.amount));
        return { l, e, owed: money(e.amount) - money(e.paid) };
      }),
  );
  const rows: { cells: Cell[]; trip?: number }[] = [];
  const register = view === "vendors" || view === "register";
  if (register) {
    for (const { l, e, owed } of costs.sort((a, b) =>
      view === "vendors" ? a.e.dueOn.localeCompare(b.e.dueOn) : b.e.spentOn.localeCompare(a.e.spentOn),
    )) {
      if (view === "vendors" && !owed) continue;
      rows.push({
        trip: l.id,
        cells: [
          l.title + " · " + l.day,
          e.spentOn,
          e.category,
          e.description,
          e.vendor || "—",
          money(e.amount),
          money(e.paid),
          owed,
          e.dueOn || "Paid",
        ],
      });
    }
  } else if (view === "monthly") {
    for (const m of monthly)
      rows.push({
        cells: [
          m.name,
          items.filter((l) => l.day.startsWith(m.name)).length,
          m.revenue,
          m.budget,
          m.expenses,
          m.profit,
          margin(m.profit, m.revenue),
          m.owed,
        ],
      });
  } else {
    for (const l of items) {
      const t = l.totals;
      rows.push({
        trip: l.id,
        cells: [
          l.title + (l.changed ? " · Review" : l.book?.closed ? " · Closed" : ""),
          l.day,
          t.revenue,
          l.plan?.cost ?? "—",
          t.expenses,
          t.profit,
          margin(t.profit, t.revenue),
          t.owed,
        ],
      });
    }
  }
  const single = trip && items.length === 1 ? items[0] : undefined;
  const summary: [string, bigint][] =
    single && view === "profit"
      ? totalsRows(single.totals)
      : register
        ? [
            ["Approved costs", totals.expenses],
            ["Vendor balances", totals.owed],
          ]
        : [
            ["Revenue", totals.revenue],
            ["Expenses", totals.expenses],
            ["Operating profit", totals.profit],
          ];
  const description = [
    sources[source],
    month || "All departure dates",
    single?.title,
    "BDT",
    items.some((l) => l.changed) ? "Closed totals need review" : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const report: ExportReport = {
    f: { tab: view },
    title: views[view],
    generated: today() + " · Bangladesh time",
    description,
    columns: register
      ? ["Tour", "Spent", "Category", "Description", "Vendor", "Cost", "Paid", "Due", "Due date"]
      : [
          view === "monthly" ? "Month" : "Tour",
          view === "monthly" ? "Trips" : "Departure",
          "Revenue",
          "Budget",
          "Expenses",
          "Profit",
          "Margin",
          "Due to vendors",
        ],
    groups: [{ source, label: sources[source], rows, summary, pending: [], breakdown: [] }],
  };
  const query = new URLSearchParams({ source, view, month, trip: q.trip ? String(trip) : "" });
  return { all, items, totals, monthly, category, report, view, source, month, trip, query, rows };
}
