import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-auth";
import { expenseReport, groupBy, views } from "@/lib/reports/expense-report";
import { display } from "@/lib/reports/financial";
import { ledgerUrl } from "@/lib/reports/ledgers";
import { demo } from "@/lib/reports/source";
import { sources } from "@/lib/reports/filters";
import { box, pageClass, input, primary } from "../../customers/shared";
import { adminLink } from "../../booking-navigation";
import { Files, Summary } from "./summary";
import styles from "../reports.module.css";

function Chart({ title, rows }: { title: string; rows: [string, bigint, bigint?][] }) {
  const max = rows.reduce((v, [, n, b]) => Math.max(v, Math.abs(Number(n)), Number(b ?? 0)), 1);
  return (
    <section className={box + " space-y-3 p-4 text-sm"}>
      <h3 className="font-semibold">{title}</h3>
      {rows.map(([name, value, other]) => (
        <div key={name} className="space-y-1 text-xs">
          <div className="flex flex-wrap justify-between gap-1">
            <span>{name}</span>
            <span>
              {display(value)}
              {other !== undefined && " / " + display(other)}
            </span>
          </div>
          {[value, other].map(
            (n, i) =>
              n !== undefined && (
                <div key={i} className="rounded-full bg-muted">
                  <div
                    className={
                      "h-1.5 rounded-full " + (i ? "bg-amber-500" : n < 0 ? "bg-red-500" : "bg-emerald-600")
                    }
                    style={{ width: (Math.abs(Number(n)) * 100) / max + "%" }}
                  />
                </div>
              ),
          )}
        </div>
      ))}
      {!rows.length && <p>No approved expenses yet.</p>}
    </section>
  );
}
export default async function Profit({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage("finance");
  const { all, items, totals, monthly, category, report, view, source, month, trip, query, rows } =
    await expenseReport(await searchParams);
  const path = "/admin/reports/expenses";
  const review = items.filter((l) => l.pending || l.changed);
  return (
    <main className={pageClass}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link className="text-sm text-emerald-800" href={"/admin/reports?source=" + source}>
            ← Financial reports
          </Link>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Expenses & profit</h1>
          <p className="text-sm text-muted-foreground">{report.description}</p>
        </div>
        {!!items.length && <Files query={query.toString()} />}
      </div>
      <form className={box + " flex flex-wrap items-end gap-3 p-4 text-sm"}>
        <input type="hidden" name="view" value={view} />
        <label>
          Data
          <select
            name="source"
            disabled={demo.sandbox}
            className={input + " mt-1 block"}
            defaultValue={source}
          >
            {(["real", "demo"] as const).map((s) => (
              <option value={s} key={s}>
                {sources[s]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Departure month
          <select name="month" className={input + " mt-1 block"} defaultValue={month}>
            <option value="">All months</option>
            {[...new Set(all.map((l) => l.day.slice(0, 7)))].map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label className="min-w-0 flex-1 basis-52">
          Departure
          <select name="trip" className={input + " mt-1 block w-full"} defaultValue={trip || ""}>
            <option value="">All departures</option>
            {all.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title} · {l.day}
              </option>
            ))}
          </select>
        </label>
        <button className={primary}>Apply</button>
        <Link href={path + "?source=" + source} className={adminLink}>
          Reset
        </Link>
      </form>
      {review.map((l) => (
        <Link
          className="block rounded-lg bg-amber-50 p-3 text-sm text-amber-900"
          key={l.id}
          href={ledgerUrl(l)}
        >
          {l.title} · {l.day} ·{" "}
          {l.changed
            ? "Review changes after closing"
            : l.pending + (l.pending === 1 ? " pending expense" : " pending expenses")}{" "}
          →
        </Link>
      ))}
      <Summary t={totals} />
      <nav className="flex flex-wrap gap-2">
        {Object.entries(views).map(([key, label]) => (
          <Link
            key={key}
            className={key === view ? primary : adminLink}
            aria-current={key === view ? "page" : undefined}
            href={path + "?" + new URLSearchParams({ ...Object.fromEntries(query), view: key })}
          >
            {label}
          </Link>
        ))}
      </nav>
      {rows.length ? (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                {report.columns.map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  {r.cells.map((v, j) => (
                    <td
                      key={j}
                      data-label={report.columns[j]}
                      className={typeof v === "bigint" && v < 0 ? "text-red-700" : ""}
                    >
                      {j === 0 && r.trip ? (
                        <Link
                          className="font-medium underline underline-offset-4"
                          href={"/admin/departures/" + r.trip + "/expenses?source=" + source}
                        >
                          {display(v)}
                        </Link>
                      ) : (
                        display(v)
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className={box + " p-5 text-sm"}>No matching records. Try another departure or month.</p>
      )}
      <p className="text-xs text-muted-foreground">
        Select a tour to open its accounts. Revenue includes booked fares after discounts and retained
        cancellation fees. Expenses include all approved costs, even unpaid amounts. Closed trips use saved
        totals.
      </p>
      {items.length > 0 && (view === "profit" || view === "monthly") && (
        <div className="grid items-start gap-3 md:grid-cols-2">
          <Chart
            title="Monthly revenue / expenses"
            rows={monthly.map((m) => [m.name, m.revenue, m.expenses])}
          />
          <Chart
            title="Profit by tour"
            rows={groupBy(items, (l) => l.title).map((m) => [m.name, m.profit])}
          />
          <Chart title="Expenses by category" rows={Array.from(category)} />
          {items.some((l) => l.plan) && (
            <Chart
              title="Budget / actual expenses"
              rows={items
                .filter((l) => l.plan)
                .map((l) => [l.title + " · " + l.day + " #" + l.id, l.plan!.cost, l.totals.expenses])}
            />
          )}
        </div>
      )}
    </main>
  );
}
