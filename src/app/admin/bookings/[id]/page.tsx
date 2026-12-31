import { ChangeReview } from "@/app/change-review";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/admin-auth";
import { adminPageNumber } from "@/lib/admin-bookings";
import { lodgingHoldSchemaAvailable } from "@/lib/room-inventory";
import { isDatabaseId } from "@/lib/tour-editor";
import { db } from "@/prisma/db";
import { adminDate, bookingListHref, bookingSearch, queueFilter, queueHref } from "../../booking-navigation";
import GuestReservations from "../../departures/[id]/guest-reservations";

export default async function AdminBooking({ params, searchParams }: PageProps<"/admin/bookings/[id]">) {
  const staff = await requireAdminPage("bookings");
  const id = Number((await params).id);
  if (!isDatabaseId(id)) notFound();
  const booking = await db.orm.public.Booking.where({ id }).select("bookingNumber", "departureId")
    .include("departure", (departure) => departure.select("departureDate").include("tour", (tour) => tour.select("title")))
    .first();
  if (!booking?.departure) notFound();

  const query = await searchParams;
  const page = adminPageNumber(query.page);
  const fromQueue = query.from === "queue";
  const customer = query.from === "customer" && typeof query.customer === "string" &&
    /^(guest|user|account)-[1-9]\d{0,9}$/.test(query.customer) ? query.customer : null;
  const customerQuery = new URLSearchParams({source:query.source === "demo" ? "demo" : "real"});
  for (const key of ["tab","q","filter","sort","page"]) {
    const value = query[key];
    if (typeof value === "string") customerQuery.set(key,value.slice(0,100));
  }
  const back = customer ? "/admin/customers/"+customer+"?"+customerQuery : fromQueue ? queueHref(queueFilter(query.filter), page) + "#needs-attention" :
    bookingListHref({ search: bookingSearch(query.q), pending: query.status === "pending", page });

  return (
    <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      <Link className="text-sm font-medium underline underline-offset-4" href={back}>{customer ? "Back to customer" : fromQueue ? "Back to dashboard" : "Back to bookings"}</Link>
      <h1 className="mt-4 text-2xl font-semibold">{booking.bookingNumber}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {booking.departure.tour?.title} · {adminDate.format(booking.departure.departureDate.epochMilliseconds)} (Bangladesh time)
      </p>
      <ChangeReview id={id} staff={staff} />
      <GuestReservations bookingId={id} departureId={booking.departureId} lodgingAvailable={await lodgingHoldSchemaAvailable()} />
    </main>
  );
}
