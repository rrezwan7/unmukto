"use server";

import {logActivity} from "@/lib/staff";
import { revalidatePath } from "next/cache";
import { Temporal } from "temporal-polyfill";
import type { ActionMessage } from "@/components/action-form";
import { requireAdminPage } from "@/lib/admin-auth";
import { confirmGuestBookingManually } from "@/lib/manual-booking-confirmation";
import { lockDeparture } from "@/lib/reservation-inventory";
import { tourPaymentsAvailable } from "@/lib/tour-payment-policy";
import { takaMinor } from "@/lib/tour-payment-rules";
import type { BookingNotice } from "@/lib/booking-email";
import { notifyCustomer } from "@/lib/booking-notifications";
import { db } from "@/prisma/db";

export async function reviewPayment(
  departureId: number,
  bookingId: number,
  paymentId: number | null,
  _previous: ActionMessage,
  form: FormData,
): Promise<ActionMessage> {
  const session = await requireAdminPage("finance");
  const adminGithubId = session.actor;
  if (!adminGithubId) return { error: "Admin session required." };
  const decision = form.get("decision");

  try {
    let result: ActionMessage;
    if (paymentId && decision === "approve") {
      const confirmation = await confirmGuestBookingManually({ departureId, bookingId, adminGithubId, form, paymentId });
      result = "error" in confirmation ? confirmation : { message: "Payment verified." };
    } else {
      let notice: BookingNotice | undefined;
      result = await db.transaction(async (tx) => {
        if (!await tourPaymentsAvailable(tx) || !await lockDeparture(tx, departureId)) {
          return { error: "The payment record is unavailable." };
        }
        const { Booking, BookingPaymentTerms, Payment } = tx.orm.public;
        const booking = await Booking.where({ id: bookingId, departureId }).first();
        const terms = await BookingPaymentTerms.where({ bookingId }).first();
        if (!booking || !terms) return { error: "The booking was not found." };
        const reference = String(form.get("refundReference") ?? "").trim();
        if (paymentId) {
          const payment = await Payment.where({ id: paymentId, bookingId }).first();
          if (!payment || payment.status !== "PENDING") return { error: "Payment is no longer pending." };
          if (decision === "reject") {
            await Payment.where({ id: paymentId }).update({
              status: "REJECTED", notes: `Rejected by operator ${adminGithubId}`,
            });
            notice = { kind: "rejected", paymentId, amount: payment.amount };
            return { message: "Payment submission rejected." };
          }
          if (decision !== "returned" || !reference || reference.length > 120 || !payment.referenceNumber ||
              takaMinor(form.get("paymentAmount")) !== takaMinor(payment.amount) ||
              String(form.get("paymentReference") ?? "").trim().toUpperCase() !== payment.referenceNumber.toUpperCase()) {
            return { error: "Enter the verified transfer amount, original transaction ID, and completed refund reference." };
          }
          const key = `${payment.method}:${payment.referenceNumber.toUpperCase()}`;
          if (await Payment.where({ manualVerificationKey: key }).first()) return { error: "That transaction is already recorded." };
          await Payment.where({ id: paymentId }).update({
            status: "REFUNDED", manualVerificationKey: key, paymentDate: Temporal.Now.instant(),
            notes: `Return ${reference} recorded by operator ${adminGithubId}`,
          });
          notice = { kind: "returned", paymentId, amount: payment.amount };
          return { message: "Returned payment recorded." };
        }
        const refundAmount = takaMinor(terms.refundAmount);
        if (decision !== "refund" || booking.status !== "CANCELLED" || !terms.cancelledAt ||
            refundAmount === null || refundAmount <= BigInt(0)) {
          return { error: "No cancellation refund is due." };
        }
        if (terms.refundedAt) return { message: "Refund already recorded." };
        if (!reference || reference.length > 120 || takaMinor(form.get("refundAmount")) !== refundAmount) {
          return { error: "Enter the exact amount refunded and the completed refund reference." };
        }
        await BookingPaymentTerms.where({ bookingId }).update({
          refundReference: reference, refundedAt: Temporal.Now.instant(), refundedByGithubId: adminGithubId,
        });
        notice = { kind: "refunded", amount: terms.refundAmount! };
        return { message: "Refund recorded." };
      });
      if (notice) notifyCustomer(bookingId, notice);
    }
    if(result.message)await logActivity(session,"Payments",result.message+" · Booking #"+bookingId);
    revalidatePath(`/admin/departures/${departureId}`);
    revalidatePath(`/admin/bookings/${bookingId}`);
    revalidatePath("/admin/bookings");
    revalidatePath("/admin");
    revalidatePath("/account/bookings");
    return result;
  } catch (error) {
    console.error("PAYMENT REVIEW ERROR:", error);
    return { error: "The update could not be recorded. Check the transaction and try again." };
  }
}
