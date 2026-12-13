import "server-only";
import { after } from "next/server";
import { db } from "@/prisma/db";
import { type BookingNotice, deliverNotice } from "./booking-email";

// Call only for a new transition, after the enclosing transaction commits.
export function notifyCustomer(bookingId: number, event: BookingNotice) {
  const { BOOKING_EMAIL_FROM: from, RESEND_API_KEY: key, AUTH_URL: origin } = process.env;
  if (process.env.BOOKING_EMAIL_ENABLED !== "true" || !from || !key || !origin) return;
  after(async () => {
    try {
      const owner = await db.orm.public.CustomerBooking.where({ bookingId })
        .include("customerAccount", account => account.select("email"))
        .include("booking", b => b.select("bookingNumber", "paidAmount", "dueAmount", "status")
          .include("departure", d => d.select("departureDate", "departureTime")
            .include("tour", t => t.select("title")))).first();
      // Never send private booking details to the editable guest contact address.
      const booking = owner?.booking;
      const trip = booking?.departure;
      const email = owner?.customerAccount?.email;
      if (!booking || !trip || !email) return;
      if (event.kind === "held" && booking.status !== "PENDING") return;
      if ((event.kind === "confirmed" || event.kind === "verified") && booking.status !== "CONFIRMED") return;
      const departure = new Intl.DateTimeFormat("en-GB", {
        dateStyle: "medium", timeStyle: trip.departureTime ? "short" : undefined, timeZone: "Asia/Dhaka",
      }).format(trip.departureDate.epochMilliseconds);
      const sent = await deliverNotice(event, {
        reference: booking.bookingNumber, paid: booking.paidAmount, due: booking.dueAmount,
        tour: trip.tour?.title ?? "Unmukto", departure: departure + " (Bangladesh)",
      }, email, { from, key, origin });
      if (sent) return;
    } catch {
      // Do not log provider payloads or customer details.
    }
    console.error("Booking notification failed", { bookingId, event: event.kind });
  });
}
