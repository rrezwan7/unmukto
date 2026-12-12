import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-auth";
import { adminBookingQueue, adminPageNumber, adminPageSize } from "@/lib/admin-bookings";
import { tourPaymentsAvailable } from "@/lib/tour-payment-policy";
import { paymentChannels } from "@/lib/tour-payment-rules";
import { adminDate, adminLink, bookingListHref, queueFilter, queueHref, workFilters } from "./booking-navigation";
import { BookingPagination } from "./booking-list-controls";
import { upcomingDepartureReadiness } from "@/lib/departure-readiness";
import { UpcomingDepartures } from "./upcoming-departures";

export default async function AdminDashboard({ searchParams }: PageProps<"/admin">) {
  await requireAdminPage();
  const params = await searchParams;
  const paymentReview = await tourPaymentsAvailable();
  const filter = paymentReview ? queueFilter(params.filter) : "all";
  const page = adminPageNumber(params.page);
  const [rows, departures] = await Promise.all([
    adminBookingQueue(filter, page, paymentReview),
    upcomingDepartureReadiness(),
  ]);

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <div className="flex flex-wrap gap-2">
          <a href="#upcoming-departures" className={adminLink}>Upcoming departures</a>
          <Link className={adminLink} href={bookingListHref()}>Find a booking</Link>
        </div>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="needs-attention" className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="needs-attention" className="text-lg font-semibold">Needs attention</h2>
            <span className="text-xs text-muted-foreground">All times in Bangladesh time</span>
          </div>
          {!paymentReview && <p className="rounded-lg border bg-muted/40 p-3 text-sm">
            Payment and refund review will appear here once the payment migration is applied.
          </p>}
          {paymentReview && <nav aria-label="Filter tasks" className="flex flex-wrap gap-2">
            {workFilters.map(({ value, label }) => (
              <Link key={value} href={queueHref(value)} aria-current={value === filter ? "page" : undefined}
                className={`${adminLink} ${value === filter ? "border-foreground bg-muted" : ""}`}>{label}</Link>
            ))}
          </nav>}
          {rows.length === 0 ? (
            <div className="rounded-lg bg-muted/30 p-4 text-sm">
              <p>{page > 1 ? "No more items in this view." : paymentReview
                ? "Nothing needs attention in this view." : "No free bookings are awaiting confirmation."}</p>
              <Link className="mt-2 inline-block underline underline-offset-4" href={bookingListHref({ pending: true })}>See pending bookings</Link>
            </div>
          ) : (
            <ul className="divide-y">
              {rows.slice(0, adminPageSize).map((row) => {
                const method = paymentChannels.find((channel) => channel.method === row.method)?.label ?? row.method;
                const action = method ? "Review payment" : row.reason === "Refund due" ? "Open refund" : "Review booking";
                const query = new URLSearchParams({ from: "queue", filter, page: String(page) });
                return (
                  <li key={row.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
                    <div className="min-w-0 space-y-1 text-sm">
                      <p className="wrap-anywhere font-semibold">{row.reason}{row.amount && ` · ৳${row.amount}`}{method && ` via ${method}`}</p>
                      <p className="wrap-anywhere">{row.reference} · {row.tour}</p>
                      <p className="text-muted-foreground">Departs {adminDate.format(row.departure)}</p>
                      <p className="text-muted-foreground">
                        {row.activeHold ? `Hold ends ${adminDate.format(row.activeHold)}` : `Waiting since ${adminDate.format(row.waitingSince)}`}
                      </p>
                    </div>
                    <Link className={adminLink} href={`/admin/bookings/${row.id}?${query}`} aria-label={`${action} ${row.reference}`}>{action}</Link>
                  </li>
                );
              })}
            </ul>
          )}
          <BookingPagination page={page} more={rows.length > adminPageSize} href={(nextPage) => queueHref(filter, nextPage)} />
        </section>
        <UpcomingDepartures departures={departures} />
      </div>
    </main>
  );
}
