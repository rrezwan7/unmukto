import { getCustomerSession } from "@/customer-auth";
import { ownedBookings } from "@/lib/owned-bookings";
import { publicGuide } from "@/lib/trip-content-server";
import { pickupFor } from "@/lib/trip-content";
import { tourName } from "@/lib/discovery";
import { bookingIdIsValid } from "@/lib/departure-booking-quote";
import { tripCalendar } from "@/lib/my-trips";
import { dashboardFormat } from "@/lib/customer-bookings";
import { englishBookings } from "../language";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
export async function GET(request: Request) {
  const customer = await getCustomerSession();
  if (!customer) return new Response(null, { status: 401, headers });
  const id = Number(new URL(request.url).searchParams.get("booking"));
  const [row] = bookingIdIsValid(id) ? await ownedBookings(customer.customerAccountId, id) : [];
  const booking = row?.booking;
  const trip = booking?.departure;
  if (!trip || booking?.status !== "CONFIRMED") return new Response(null, { status: 404, headers });
  const en = await englishBookings();
  const { guide, pickups } = await publicGuide(trip.tourId, [booking.departureId]);
  const { pickup, reportingTime } = pickupFor(guide, pickups[0]);
  const notes = [
    reportingTime &&
      (en ? "Report at " : "রিপোর্টিং সময় ") + reportingTime + (en ? " (Bangladesh time)" : " (বাংলাদেশ সময়)"),
    trip.returnDate &&
      !trip.returnTime &&
      (en ? "Return date · " : "ফেরার তারিখ · ") + dashboardFormat(en).date(trip.returnDate.epochMilliseconds),
    "Unmukto · " + booking.bookingNumber,
  ]
    .filter(Boolean)
    .join("\n");
  return new Response(
    tripCalendar(trip, booking.bookingNumber, tourName(trip.tour?.title ?? "Unmukto", en), pickup ?? null, notes),
    {
      headers: {
        ...headers,
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'attachment; filename="unmukto-' + id + '.ics"',
      },
    },
  );
}
