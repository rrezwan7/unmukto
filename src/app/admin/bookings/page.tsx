import { BookingStatus } from "../booking-status";
import Form from "next/form";
import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-auth";
import { adminBookingList, adminPageNumber, adminPageSize } from "@/lib/admin-bookings";
import { tourPaymentsAvailable } from "@/lib/tour-payment-policy";
import { adminDate, adminLink, bookingListHref, bookingSearch } from "../booking-navigation";
import { BookingPagination } from "../booking-list-controls";

export default async function AdminBookings({ searchParams }: PageProps<"/admin/bookings">) {
  await requireAdminPage("bookings");
  const params = await searchParams;
  const search = bookingSearch(params.q);
  const pending = params.status === "pending";
  const page = adminPageNumber(params.page);
  const rows = await adminBookingList(search, pending, page, await tourPaymentsAvailable());

  return (
    <main className="mx-auto max-w-5xl space-y-4 px-4 py-6 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight">Bookings</h1>
      <Form action="/admin/bookings" className="space-y-2">
        {pending && <input type="hidden" name="status" value="pending" />}
        <label htmlFor="booking-search" className="text-sm font-medium">Search by booking reference, customer, phone number, or departure</label>
        <div className="flex flex-wrap gap-2">
          <input id="booking-search" key={search} name="q" type="search" defaultValue={search} maxLength={100}
            className="h-10 min-w-0 grow rounded-md border bg-background px-3 sm:max-w-md" />
          <button className={adminLink} type="submit">Search</button>
          {search && <Link className={adminLink} href={bookingListHref({ pending })}>Clear search</Link>}
        </div>
      </Form>
      <nav aria-label="Booking status" className="flex flex-wrap gap-2">
        {[false, true].map((onlyPending) => (
          <Link key={String(onlyPending)} href={bookingListHref({ search, pending: onlyPending })}
            aria-current={onlyPending === pending ? "page" : undefined}
            className={`${adminLink} ${onlyPending === pending ? "border-foreground bg-muted" : ""}`}>
            {onlyPending ? "Pending" : "All bookings"}
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? <p className="rounded-lg border bg-card p-4 text-sm">No bookings match this view.</p> : (
        <ul className="divide-y rounded-xl border bg-card px-4 sm:px-6">
          {rows.slice(0, adminPageSize).map((row) => {
            const query = new URLSearchParams({ from: "bookings", page: String(page) });
            if (search) query.set("q", search);
            if (pending) query.set("status", "pending");
            return (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4 text-sm">
                <div className="min-w-0 space-y-1">
                  <p className="wrap-anywhere font-semibold">{row.reference} · {row.tour}</p>
                  {(row.customer || row.phone) && <p className="wrap-anywhere">{[row.customer, row.phone].filter(Boolean).join(" · ")}</p>}
                  <p className="text-muted-foreground">
                    {adminDate.format(row.departure)} (Bangladesh time) · ৳{row.total}
                  </p>
                  <BookingStatus status={row.status} paymentPending={row.paymentPending} />
                </div>
                <Link href={`/admin/bookings/${row.id}?${query}`} className={adminLink} aria-label={`Open booking ${row.reference}`}>Open booking</Link>
              </li>
            );
          })}
        </ul>
      )}
      <BookingPagination page={page} more={rows.length > adminPageSize} href={(nextPage) => bookingListHref({ search, pending, page: nextPage })} />
    </main>
  );
}
