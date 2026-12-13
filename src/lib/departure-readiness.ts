import "server-only";
import { Temporal } from "temporal-polyfill";
import { localDepartureDay } from "@/lib/departure-schedule";
import { summarizeTrip } from "./dashboard-summary";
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
      .include("payments", (payments) => payments.where({ status: "PENDING" }).select("amount"))
      .include("passengers", (passengers) => passengers.select("passengerType")
        .include("seatAssignment", (seat) => seat.select("departureId"))
        .include("roomAssignments", (rooms) => rooms.select("hotelStayId"))))
    .orderBy([(trip) => trip.departureDate.asc(), (trip) => trip.id.asc()])
    .all();

  return departures.filter((trip) => !trip.departureTime || Temporal.Instant.compare(trip.departureDate, now) >= 0)
    .map((trip) => ({
      id: trip.id,
      title: trip.tour?.title ?? "Tour",
      departure: trip.departureDate.epochMilliseconds,
      hasDepartureTime: Boolean(trip.departureTime),
      ...summarizeTrip(trip),
    }));
}
