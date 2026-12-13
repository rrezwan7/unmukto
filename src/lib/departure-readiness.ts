import "server-only";
import { Temporal } from "temporal-polyfill";
import { localDepartureDay } from "@/lib/departure-schedule";
import { passengerNeedsSeat } from "@/lib/reservation-inventory";
import { takaMinor } from "@/lib/tour-payment-rules";
import { db } from "@/prisma/db";

export async function upcomingDepartureReadiness() {
  const now = Temporal.Now.instant();
  const today = localDepartureDay(now);
  const start = today.toZonedDateTime("Asia/Dhaka").toInstant();
  const end = today.add({ days: 7 }).toZonedDateTime("Asia/Dhaka").toInstant();
  const departures = await db.orm.public.Departure
    .where((trip) => trip.departureDate.gte(start))
    .where((trip) => trip.departureDate.lt(end))
    .select("id", "departureDate", "departureTime")
    .include("tour", (tour) => tour.select("title"))
    .include("hotelStays", (stays) => stays.select("id"))
    .include("bookings", (bookings) => bookings.where({ status: "CONFIRMED" })
      .select("dueAmount", "roomOptionId", "childFeeEnabledAtBooking")
      .include("passengers", (passengers) => passengers.select("passengerType")
        .include("seatAssignment", (seat) => seat.select("departureId"))
        .include("roomAssignments", (rooms) => rooms.select("hotelStayId"))))
    .orderBy([(trip) => trip.departureDate.asc(), (trip) => trip.id.asc()])
    .all();

  return departures.filter((trip) => !trip.departureTime || Temporal.Instant.compare(trip.departureDate, now) >= 0)
    .map((trip) => {
      let seatsToAssign = 0;
      let balancesDue = 0;
      let needsHotelStay = false;
      const incompleteStays = new Set<number>();
      for (const booking of trip.bookings) {
        if ((takaMinor(booking.dueAmount) ?? BigInt(0)) > BigInt(0)) balancesDue++;
        if (booking.roomOptionId !== null && booking.passengers.length && !trip.hotelStays.length) {
          needsHotelStay = true;
        }
        for (const passenger of booking.passengers) {
          if (passengerNeedsSeat(passenger.passengerType, booking.childFeeEnabledAtBooking) &&
              passenger.seatAssignment?.departureId !== trip.id) {
            seatsToAssign++;
          }
          if (booking.roomOptionId !== null) {
            const assigned = new Set(passenger.roomAssignments.map((room) => room.hotelStayId));
            for (const stay of trip.hotelStays) {
              if (!assigned.has(stay.id)) incompleteStays.add(stay.id);
            }
          }
        }
      }
      return {
        id: trip.id,
        title: trip.tour?.title ?? "Tour",
        departure: trip.departureDate.epochMilliseconds,
        hasDepartureTime: Boolean(trip.departureTime),
        confirmedBookings: trip.bookings.length,
        seatsToAssign,
        incompleteStays: incompleteStays.size,
        needsHotelStay,
        balancesDue,
      };
    });
}
