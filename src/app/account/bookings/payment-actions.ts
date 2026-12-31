"use server";

import { expiredCouponHold, releasedCouponNote } from "@/lib/offers-server";
import { redirect } from "next/navigation";
import { englishBookings } from "./language";
import { revalidatePath } from "next/cache";
import { Temporal } from "temporal-polyfill";
import { getCustomerSession } from "@/customer-auth";
import type { ActionMessage } from "@/components/action-form";
import { lockDeparture } from "@/lib/reservation-inventory";
import { tourPaymentsAvailable } from "@/lib/tour-payment-policy";
import { cancellationDeadline, depositRequired, paymentChannels, refundFor, takaMinor, takaString } from "@/lib/tour-payment-rules";
import type { BookingNotice } from "@/lib/booking-email";
import { notifyCustomer } from "@/lib/booking-notifications";
import { db } from "@/prisma/db";

export async function manageBookingPayment(
  departureId: number,
  bookingId: number,
  operation: "submit" | "cancel",
  _previous: ActionMessage,
  form: FormData,
): Promise<ActionMessage> {
  const en = await englishBookings();
  const customer = await getCustomerSession();
  if (!customer) return { error: en ? "Please sign in again." : "আবার সাইন ইন করুন।" };

  let result: ActionMessage;
  let notice: BookingNotice | undefined;
  try {
    result = await db.transaction(async (tx) => {
      const missing = { error: en ? "Booking unavailable." : "বুকিংটি পাওয়া যায়নি।" };
      if (!await tourPaymentsAvailable(tx) || !await lockDeparture(tx, departureId)) return missing;
      const { Booking, CustomerBooking, BookingPaymentTerms, Departure, Payment } = tx.orm.public;
      const owner = await CustomerBooking.where({ bookingId, customerAccountId: customer.customerAccountId }).first();
      if (!owner) return missing;
      const booking = await Booking.where({ id: bookingId, departureId }).first();
      const terms = await BookingPaymentTerms.where({ bookingId }).first();
      const departure = await Departure.where({ id: departureId }).first();
      if (!booking || !terms || !departure) return missing;

      const pending = await Payment.where({ bookingId, status: "PENDING" }).first();
      const now = Temporal.Now.instant();
      if (operation === "cancel") {
        if (terms.cancelledAt) return { message: en ? "Booking cancelled." : "বুকিং বাতিল হয়েছে।" };
        if (booking.status !== "CONFIRMED" && booking.status !== "PENDING") return missing;
        if (now.epochMilliseconds >= cancellationDeadline(departure.departureDate.epochMilliseconds, terms.cancellationDays)) {
          return { error: en ? "The cancellation deadline has passed." : "বুকিং বাতিল করার সময় শেষ হয়েছে।" };
        }
        if (pending) return { error: en ? "Payment under review. Contact staff about cancelling." : "পেমেন্ট যাচাই চলছে। বুকিং বাতিল করতে কর্মীদের সঙ্গে যোগাযোগ করুন।" };

        const refund = refundFor(booking.paidAmount, terms.refundPercent);
        if (form.get("refund") !== refund) {
          return { error: en ? "The refund has changed. Refresh and review it again." : "ফেরতের পরিমাণ বদলেছে। পাতা রিফ্রেশ করে আবার দেখুন।" };
        }

        // Lock physical rooms in the same order as inventory edits before freeing their places.
        await tx.query(db.raw.sql`
          SELECT s.id FROM "HotelStay" s WHERE s."departureId" = ${departureId}::int ORDER BY s.id FOR UPDATE
        `.returnsRow({ id: "pg/int4@1" }).build());
        await tx.query(db.raw.sql`
          SELECT r.id FROM "Room" r WHERE EXISTS (
            SELECT 1 FROM "RoomAssignment" a JOIN "Passenger" p ON p.id = a."passengerId"
            WHERE a."roomId" = r.id AND p."bookingId" = ${bookingId}::int
          ) ORDER BY r.id FOR UPDATE
        `.returnsRow({ id: "pg/int4@1" }).build());
        await tx.query(db.raw.sql`
          DELETE FROM "SeatAssignment" a USING "Passenger" p
          WHERE a."passengerId" = p.id AND p."bookingId" = ${bookingId}::int
          RETURNING a."passengerId"
        `.returnsRow({ passengerId: "pg/int4@1" }).build());
        await tx.query(db.raw.sql`
          DELETE FROM "RoomAssignment" a USING "Passenger" p
          WHERE a."passengerId" = p.id AND p."bookingId" = ${bookingId}::int
          RETURNING a."passengerId"
        `.returnsRow({ passengerId: "pg/int4@1" }).build());
        const changes = await tx.orm.public.BookingChange.where({ bookingId }).all();
        for (const change of changes.filter(c=>["Requested","Proposed","Accepted"].includes(c.state))) {
          await tx.orm.public.BookingChange.where({id:change.id}).update({
            state:"Withdrawn",revision:change.revision+1,
            history:JSON.stringify([...JSON.parse(change.history),{actor:"Customer",at:new Date().toISOString(),state:"Withdrawn",note:"Booking cancelled"}]),
          });
        }
        await Booking.where({ id: bookingId }).update({ status: "CANCELLED", dueAmount: "0" });
        await BookingPaymentTerms.where({ bookingId }).update({
          cancelledAt: now, refundAmount: refund,
        });
        notice = { kind: "cancelled", amount: refund };
        return { message: en ? "Booking cancelled." : "বুকিং বাতিল হয়েছে।" };
      }

      if ((booking.status !== "CONFIRMED" && booking.status !== "PENDING") ||
          now.epochMilliseconds >= departure.departureDate.epochMilliseconds) return missing;
      const amount = takaMinor(form.get("amount"));
      const due = takaMinor(booking.dueAmount) ?? BigInt(0);
      const minimum = booking.status === "PENDING" ? depositRequired(booking.totalAmount, terms.minimumDeposit) : due;
      const channel = paymentChannels.find(({ method, field }) => method === form.get("method") && terms[field]);
      const reference = String(form.get("reference") ?? "").trim();
      if (!channel || !reference || reference.length > 120 || amount === null ||
          amount <= BigInt(0) || amount < minimum || amount > due) {
        return { error: en ? "Check the payment method, amount and transaction ID." : "সঠিক পেমেন্ট মাধ্যম, টাকার পরিমাণ ও ট্রানজ্যাকশন আইডি দিন।" };
      }
      if (pending) {
        if (pending.method === channel.method && takaMinor(pending.amount) === amount &&
            pending.referenceNumber?.toUpperCase() === reference.toUpperCase()) {
          return { message: en ? "Payment already submitted for review." : "পেমেন্ট যাচাইয়ের জন্য জমা আছে।" };
        }
        return { error: en ? "Your previous payment is still under review." : "আগের পেমেন্টটি এখনও যাচাই চলছে।" };
      }
      const existing = await Payment.where({ manualVerificationKey: `${channel.method}:${reference.toUpperCase()}` }).first();
      if (existing) return { error: en ? "That transaction ID has already been verified." : "এই ট্রানজ্যাকশন আইডি আগে যাচাই করা হয়েছে।" };
      const released = booking.status === "PENDING" && await expiredCouponHold(tx, bookingId);
      const payment = await Payment.create({
        ...(released && { notes: releasedCouponNote }),
        bookingId, method: channel.method, amount: takaString(amount), referenceNumber: reference, status: "PENDING",
      });
      notice = { kind: "submitted", paymentId: payment.id, amount: payment.amount };
      return { message: en ? "Payment submitted for review." : "পেমেন্ট যাচাইয়ের জন্য জমা হয়েছে।" };
    });
    if (notice) notifyCustomer(bookingId, notice);
    revalidatePath("/account/bookings");
    revalidatePath(`/admin/departures/${departureId}`);
  } catch (error) {
    console.error("BOOKING PAYMENT ACTION ERROR:", error);
    return { error: en ? "Request unsuccessful. Please try again." : "অনুরোধটি সম্পন্ন হয়নি। আবার চেষ্টা করুন।" };
  }
  if (operation === "cancel" && result.message) redirect("/account/bookings?tab=history");
  return result;
}
