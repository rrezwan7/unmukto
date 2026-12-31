import { ChangeAlerts } from "./change-alerts";
import { WaitAlerts } from "./waitlist";
import {TripAlerts} from "./trip-phase";
import {ExpenseAlerts} from "./expense-alerts";
import StaffDashboard from "./staff-dashboard";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, Search, Undo2, Wallet, type LucideIcon } from "lucide-react";
import { requireAdminPage } from "@/lib/admin-auth";
import { adminBookingQueue, adminPageNumber, adminPageSize } from "@/lib/admin-bookings";
import { takaLabel, waitingTime } from "@/lib/dashboard-summary";
import { tourPaymentsAvailable } from "@/lib/tour-payment-policy";
import { paymentChannels } from "@/lib/tour-payment-rules";
import { upcomingDepartureReadiness } from "@/lib/departure-readiness";
import { adminDate, adminDay, adminLink, bookingListHref, queueFilter, queueHref, workFilters } from "./booking-navigation";
import { BookingPagination } from "./booking-list-controls";
import { LaunchAlerts } from "./launch-panel";
import { DashboardRefresh } from "./dashboard-refresh";
import { UpcomingDepartures } from "./upcoming-departures";

function queueAmounts(real: string, demo: string, action: string) {
  if (Number(demo) === 0) return takaLabel(real) + " " + action;
  const sample = "Demo " + takaLabel(demo);
  return Number(real) === 0 ? sample : "Real " + takaLabel(real) + " · " + sample;
}

function SummaryCard({ href, icon: Icon, label, count, detail, tone }: {
  href: string; icon: LucideIcon; label: string; count: number; detail: string; tone: string;
}) {
  return (
    <Link href={href} className="group relative min-w-0 rounded-xl border border-[#dce4da] bg-white p-2.5 hover:border-[#407258] sm:py-4 sm:pl-16 sm:pr-4">
      <div className="flex items-center justify-between sm:absolute sm:inset-x-4 sm:top-4">
        <span className={`rounded-lg p-2 ${tone}`}><Icon size={18} aria-hidden /></span>
        <ArrowUpRight className="text-[#64766b] group-hover:text-[#193d32] sm:max-md:hidden" size={16} aria-hidden />
      </div>
      <p className="mt-2 text-[11px] font-medium min-[360px]:text-xs sm:mt-0 sm:text-sm">{label}</p>
      <p className="my-1 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{count}</p>
      <p className="wrap-anywhere text-xs text-[#506459] sm:text-sm">{detail}</p>
    </Link>
  );
}

export default async function AdminDashboard({ searchParams }: PageProps<"/admin">) {
  const user=await requireAdminPage("staff");
  const params = await searchParams;
  if(user.role!=="owner"&&user.role!=="manager")return <StaffDashboard user={user} params={params}/>;
  const paymentReview = await tourPaymentsAvailable();
  const filter = paymentReview ? queueFilter(params.filter) : "all";
  const page = adminPageNumber(params.page);
  const [{ rows, totals }, departures] = await Promise.all([
    adminBookingQueue(filter, page, paymentReview),
    upcomingDepartureReadiness(),
  ]);
  const now = new Date();

  return (
    <main className="min-h-screen bg-[#f6f7f1] text-[#193d32]">
      <DashboardRefresh />
      <div className="mx-auto max-w-6xl space-y-5 px-3 py-6 sm:px-6">
        {params.denied && <p className="rounded-lg bg-amber-50 p-3">Owner access required.</p>}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
            <p className="mt-1 text-xs text-[#506459]">{adminDate.format(now)} · Bangladesh time</p>
          </div>
          <div className="flex flex-wrap gap-2"><Link className={adminLink+" bg-white"} href="/admin/customers/follow-ups">Follow-ups</Link>
          <Link className={`${adminLink} gap-2 bg-white`} href={bookingListHref()}><Search size={16} aria-hidden />Find a booking</Link></div>
        </header>

        <nav aria-label="Dashboard summary" className={totals ? "grid grid-cols-3 gap-2 sm:gap-4" : "grid"}>
          {totals && <>
            <SummaryCard label="Payments" count={totals.payments} detail={queueAmounts(totals.paymentTotal, totals.demoPayments, "to verify")}
              href={queueHref("payments") + "#needs-attention"} icon={Wallet} tone="bg-amber-50 text-amber-800" />
            <SummaryCard label="Refunds" count={totals.refunds} detail={queueAmounts(totals.refundTotal, totals.demoRefunds, "due")}
              href={queueHref("refunds") + "#needs-attention"} icon={Undo2} tone="bg-rose-50 text-rose-800" />
          </>}
          <SummaryCard label="Departures" count={departures.length} detail="Next 7 days"
            href="#upcoming-departures" icon={CalendarDays} tone="bg-emerald-50 text-emerald-800" />
        </nav>

        <ChangeAlerts role={user.role} />
        <WaitAlerts />
        <TripAlerts />
        <ExpenseAlerts />
        <LaunchAlerts />
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <section aria-labelledby="needs-attention" className="min-w-0 space-y-4 rounded-xl border border-[#dce4da] bg-white p-4 sm:p-6">
            <h2 id="needs-attention" className="scroll-mt-6 text-lg font-semibold">Needs attention</h2>
            {totals ? (
              <nav aria-label="Filter tasks" className="flex flex-wrap gap-1.5">
                {workFilters.map(({ value, label }) => (
                  <Link key={value} href={queueHref(value) + "#needs-attention"} aria-current={value === filter ? "page" : undefined}
                    className={`inline-flex min-h-10 items-center gap-1 rounded-full px-2 text-xs sm:gap-1.5 sm:px-3 font-medium sm:text-sm ${value === filter
                      ? "bg-[#193d32] text-white" : "bg-[#f2f5ef] hover:bg-[#e4ecdf]"}`}>
                    {value === "all" ? "All" : label} <span className="tabular-nums">{totals[value]}</span>
                  </Link>
                ))}
              </nav>
            ) : <p className="text-sm">Payment and refund review will appear here once the payment migration is applied.</p>}
            {rows.length === 0 ? (
              <div className="rounded-lg bg-[#f6f7f1] p-4 text-sm">
                <p>{page > 1 ? "No more items in this view." : filter === "payments" ? "No payments to verify."
                  : filter === "refunds" ? "No refunds due." : "Nothing needs attention right now."}</p>
                <Link className="mt-2 inline-block underline underline-offset-4" href={bookingListHref({ pending: true })}>See pending bookings</Link>
              </div>
            ) : (
              <ul className="divide-y">
                {rows.slice(0, adminPageSize).map((row) => {
                  const method = paymentChannels.find(channel => channel.method === row.method)?.label ?? row.method;
                  const refund = row.reason === "Refund due";
                  const action = method ? "Review payment" : refund ? "Open refund" : "Review booking";
                  const tone = refund || row.reason?.startsWith("Hold expired") ? "bg-rose-50 text-rose-800"
                    : method ? "bg-amber-50 text-amber-900" : "bg-blue-50 text-blue-800";
                  const query = new URLSearchParams({ from: "queue", filter, page: String(page) });
                  return (
                    <li key={row.id} className="space-y-2 py-5 text-sm first:pt-1 last:pb-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className={`rounded-md px-2 py-1 text-xs font-medium ${tone}`}>{row.reason}</span>
                        <time className="text-xs text-[#506459]" dateTime={row.waitingSince.toISOString()} title={adminDate.format(row.waitingSince)}>
                          {waitingTime(row.waitingSince, now.getTime())}
                        </time>
                      </div>
                      <div className="space-y-1 wrap-anywhere">
                        <p className="font-semibold">{row.customer || row.reference}</p>
                        <p>{row.tour} · {(row.hasTime ? adminDate : adminDay).format(row.departure)}</p>
                        {row.customer && <p className="text-xs text-[#506459]">{row.reference}</p>}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          {row.amount && <p className="font-semibold">{"demo" in row && row.demo ? "Demo · " : ""}{takaLabel(row.amount)}{method && ` · ${method}`}</p>}
                          {row.activeHold && <p className="text-xs text-amber-900">Hold ends {adminDate.format(row.activeHold)}</p>}
                        </div>
                        <Link href={`/admin/bookings/${row.id}?${query}`} aria-label={`${action} ${row.reference}`}
                          className="inline-flex min-h-10 items-center rounded-lg bg-[#193d32] px-4 font-medium text-white hover:bg-[#295c49]">{action}</Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <BookingPagination page={page} more={rows.length > adminPageSize} href={(nextPage) => queueHref(filter, nextPage) + "#needs-attention"} />
          </section>
          <UpcomingDepartures departures={departures} />
        </div>
      </div>
    </main>
  );
}
