import { getCustomerSession } from "@/customer-auth";
import { db } from "@/prisma/db";
import { dashboardFormat } from "@/lib/customer-bookings";
import { bookingIdIsValid } from "@/lib/departure-booking-quote";
import { ownedBookings } from "@/lib/owned-bookings";
import { passengerNeedsSeat } from "@/lib/reservation-inventory";
import { briefLines } from "@/lib/follow-ups";
import { pickupFor } from "@/lib/trip-content";
import { publicGuide } from "@/lib/trip-content-server";
import { voucherPdf } from "@/lib/voucher-pdf";
import { englishBookings } from "../language";

export const runtime = "nodejs";
const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(request: Request) {
  const session = await getCustomerSession();
  if (!session) return new Response(null, { status: 401, headers: privateHeaders });
  const id = Number(new URL(request.url).searchParams.get("booking"));
  const [link] = bookingIdIsValid(id) ? await ownedBookings(session.customerAccountId, id) : [];
  const booking = link?.booking;
  const trip = booking?.departure;
  if (!booking || !trip || (booking.status !== "CONFIRMED" && booking.status !== "COMPLETED")) {
    return new Response(null, { status: 404, headers: privateHeaders });
  }

  const days = await db.orm.public.Itinerary.where({ tourId: trip.tourId })
    .select("dayNumber", "title")
    .include("destinations", stops => stops.select("name").orderBy(stop => stop.displayOrder.asc()))
    .orderBy(day => day.dayNumber.asc()).all();
  const english = await englishBookings();
  const fmt = dashboardFormat(english);
  const pending = english ? "Unassigned" : "বরাদ্দ হয়নি";
  const { guide, pickups } = await publicGuide(trip.tourId,[booking.departureId]);
  const { pickup, reportingTime } = pickupFor(guide,pickups[0]);
  const brief = await db.orm.public.DepartureBrief.where({departureId:booking.departureId}).first();
  const pdf = await voucherPdf({
    instructions: [
      ...(pickup ? [(english ? "Meeting point · " : "মিলনস্থল · ") + pickup] : []),
      ...(reportingTime ? [(english ? "Report at " : "রিপোর্টিং সময় · ") + reportingTime] : []),
      ...briefLines(brief ?? {},english),
    ], mapUrl: brief?.mapUrl,
    english, reference: booking.bookingNumber, title: trip.tour?.title ?? "Unmukto",
    completed: booking.status === "COMPLETED",
    departure: (trip.departureTime ? fmt.deadline : fmt.date)(trip.departureDate.epochMilliseconds),
    returnDate: trip.returnDate && (trip.returnTime ? fmt.deadline : fmt.date)(trip.returnDate.epochMilliseconds),
    savings: [booking.changeFees ? (english ? "Change fees " : "পরিবর্তন ফি ") + fmt.money(String(booking.changeFees)) : "", booking.discount ? [
      (english ? "Original fare " : "মূল ভাড়া ") + fmt.money(booking.discount.original),
      (booking.discount.couponCode ?? (english ? "Group discount" : "গ্রুপ ছাড়")) + " −" + fmt.money(booking.discount.amount),
    ].join(" · ") : ""].filter(Boolean).join(" · ") || undefined,
    total: fmt.money(booking.totalAmount), paid: fmt.money(booking.paidAmount), due: fmt.money(booking.dueAmount),
    travellers: booking.passengers.map(p => {
      const seat = p.seatAssignment?.departureId === booking.departureId ? p.seatAssignment : null;
      const bus = seat?.departureVehicle;
      const vehicle = bus?.visibleToCustomer ? bus.displayName || bus.vehicle?.name : null;
      return {
        name: p.name,
        seat: passengerNeedsSeat(p.passengerType, booking.childFeeEnabledAtBooking)
          ? [vehicle, seat?.seat?.seatNumber || pending].filter(Boolean).join(" · ")
          : (english ? "No separate seat" : "আলাদা আসন নেই"),
        stays: booking.roomOptionId ? trip.hotelStays.map(stay => {
          const number = p.roomAssignments.find(a => a.hotelStayId === stay.id)?.room?.roomNumber;
          return [fmt.date(stay.checkInDate.epochMilliseconds), stay.hotel?.name,
            (english ? "Room " : "রুম ") + (number || pending)].filter(Boolean).join(" · ");
        }) : [],
      };
    }),
    days: days.map(day => ({
      number: fmt.number(day.dayNumber), title: day.title, stops: day.destinations.map(stop => stop.name),
    })),
  });
  const filename = booking.bookingNumber.replace(/[^A-Za-z0-9_-]/g, "_");
  return new Response(new Uint8Array(pdf), { headers: {
    ...privateHeaders, "Content-Type": "application/pdf",
    "Content-Disposition": `attachment; filename="Unmukto-${filename}.pdf"`,
  } });
}
