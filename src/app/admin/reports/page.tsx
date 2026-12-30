import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-auth";
import { loadReport } from "@/lib/reports/data";
import { WaitReport } from "../waitlist";
import { filters, reportQuery, sources, tabs } from "@/lib/reports/filters";
import { display, type Report } from "@/lib/reports/financial";
import { adminPageNumber, adminPageSize } from "@/lib/admin-bookings";
import { BookingPagination } from "../booking-list-controls";
import { BrandLogo } from "@/components/brand-logo";
import { Controls, Downloads, PrintButton } from "./controls";
import styles from "./reports.module.css";

const href = (query: string) => "/admin/reports?" + query;
const link = "min-h-10 inline-flex items-center rounded-lg px-3 py-2 text-sm font-medium aria-[current=page]:bg-[#193d32] aria-[current=page]:text-white hover:bg-[#edf1eb]";

function Results({ report, group, page, print }: {
  report: Report; group: Report["groups"][number]; page: number; print: boolean;
}) {
  const { f, columns } = report;
  const { source, rows, summary, pending, breakdown } = group;
  const offset = (page - 1) * adminPageSize;
  const visible = print ? rows : rows.slice(offset, offset + adminPageSize);
  return (
    <section className="min-w-0 space-y-4 print:break-before-auto">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">{group.label} · {rows.length} {rows.length === 1 ? "result" : "results"}</h2>
        <p className="text-xs text-[#496357]">{report.period}</p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-4 print:grid-cols-4">
        {summary.map(([title,value]) => <div key={title} className="rounded-xl border bg-white p-3 sm:p-4">
          <p className="text-sm text-[#496357]">{title}</p>
          <p className="mt-1 wrap-anywhere text-xl font-semibold tabular-nums sm:text-2xl">{display(value)}</p>
        </div>)}
      </div>
      {pending.some(([,v]) => v > 0) && <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {pending.map(([title,value]) => value > 0 && <Link key={title} className="rounded-md bg-amber-50 px-3 py-2 text-amber-950 underline underline-offset-4"
          href={href(reportQuery(f, { source, tab: "transactions", byTrip: f.tab === "tours" || f.byTrip,
            status: title === "Refunds due" ? "REFUND_DUE" : "PENDING" }))}>
          {title} · {display(value)} <span className="print:hidden">→</span>
        </Link>)}
      </div>}
      {breakdown.length > 0 && <details open={print} className="rounded-xl border bg-white p-3 text-sm">
        <summary className="cursor-pointer font-medium">Approved payments by method</summary>
        <dl className="mt-3 flex flex-wrap gap-4">
          {breakdown.map(([method,value]) => <div key={method}><dt className="text-xs">{method}</dt><dd className="font-semibold">{display(value)}</dd></div>)}
        </dl>
      </details>}
      {visible.length === 0 ? <p className="rounded-xl border bg-white p-6 text-sm">
        {rows.length ? "No more results on this page." : "No matching records. Try another period or data source."}
      </p> : <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead><tr>{columns.map(name => <th key={name} scope="col">{name}</th>)}</tr></thead>
          <tbody>{visible.map((row,index) => <tr key={index}>
            {row.cells.map((value,i) => {
              const name = columns[i];
              const url = row.trip && name === "Tour" ? href(reportQuery(f,{ source, tab:"transactions", period:"all", trip:String(row.trip) }))
                : row.booking && name === "Booking" ? `/admin/bookings/${row.booking}` : "";
              const content = display(value) || "—";
              return <td key={name} data-label={name} className={typeof value === "bigint" ? "font-medium tabular-nums" : ""}>
                <span>{url ? <Link className="font-semibold underline underline-offset-4" href={url}>{content}</Link>
                  : name === "Phone" && row.phone ? <a className="underline" href={`tel:${row.phone}`}>{content}</a> : content}</span>
              </td>;
            })}
          </tr>)}</tbody>
        </table>
      </div>}
      {!print && rows.length > 0 && <BookingPagination page={page} more={rows.length > offset + adminPageSize}
        href={n => href(reportQuery(f,{},n))} />}
    </section>
  );
}

export default async function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  await requireAdminPage("finance");
  const params = await searchParams;
  const f = filters(params);
  const report = await loadReport(f);
  const print = params.print === "1";
  const query = reportQuery(f);
  const page = adminPageNumber(params.page);
  return (
    <main className="min-h-screen bg-[#f6f7f1] text-[#193d32] print:bg-white">
      <div className="mx-auto max-w-6xl space-y-5 px-3 py-6 sm:px-6 print:px-0">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {print && <BrandLogo size={46} />}
            <div><h1 className="text-2xl font-semibold tracking-tight">{print ? `Unmukto · ${report.title}` : "Financial reports"}</h1>
            <p className="mt-1 text-xs text-[#496357]">{report.generated} · BDT</p></div>
          </div>
          {print ? <PrintButton /> : !report.error && <Downloads query={query} />}
        </header>
        {print ? <p className="text-sm">{report.description}</p> : <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav aria-label="Report type" className="flex flex-wrap gap-1">
              <Link className={link} href={"/admin/reports/expenses?source="+(f.source==="demo"?"demo":"real")}>Expenses & profit</Link>
              {Object.entries(tabs).map(([tab,name]) => <Link key={tab} aria-current={tab === f.tab ? "page" : undefined}
                href={href(reportQuery(f,{tab:tab as typeof f.tab, q:"", method:"",status:"",byTrip:false,
                  period:f.tab === "balances" ? "month" : f.period}))} className={link}>{name}</Link>)}
            </nav>
            <nav aria-label="Data source" className="flex flex-wrap rounded-xl border bg-white p-1">
              {Object.entries(sources).map(([source,name]) => <Link key={source} aria-current={source === f.source ? "page" : undefined}
                href={href(reportQuery(f,{source:source as typeof f.source, tour:"",trip:"",q:""}))} className={link}>{name}</Link>)}
            </nav>
          </div>
          <Controls key={query} f={f} tours={Array.from(report.tours)} trips={Array.from(report.trips)} />
        </>}
        {f.source !== "real" && <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
          {f.source === "demo" ? "Demo only · Test amounts are excluded from real reports." : "All data · Real and demo amounts are shown separately."}
        </p>}
        {!print && !report.error && f.tab==="tours" && <WaitReport f={f} />}
        {report.error ? <p role="alert">{report.error}</p> : report.groups.map(group =>
          <Results key={group.source} report={report} group={group} page={page} print={print} />)}
        <p className="text-xs text-[#496357]">{f.tab === "balances" ? "Confirmed bookings only. Pending transfers are excluded from the amount still to collect."
          : f.tab === "discounts" ? "Confirmed and completed bookings by departure date. Net booked is the fare after discounts, including unpaid balances."
          : f.tab === "tours" ? "Includes all payments and refunds for the selected departures. Only confirmed and completed guests are counted."
          : "Approved payments use verification dates. Refunds use completion dates. Pending refunds use cancellation dates."}</p>
      </div>
    </main>
  );
}
