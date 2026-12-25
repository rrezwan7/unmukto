import "server-only";
import { Temporal } from "temporal-polyfill";
import type { BookingNotice } from "@/lib/booking-email";
import { notifyCustomer } from "@/lib/booking-notifications";
import { tripLocked } from "./trip-lock";
import { db } from "@/prisma/db";
import { bookingRoomHolds, checkoutLodgingSetting, lockHeldRooms, planCheckoutRoomHolds } from "@/lib/booking-room-holds";
import { expiredCouponHold, releasedCouponNote } from "@/lib/offers-server";
import { committedSeatCounts, lockDeparture, passengerNeedsSeat, transportSeatCapacity } from "@/lib/reservation-inventory";
import { tourPaymentsAvailable } from "@/lib/tour-payment-policy";
import { depositRequired, takaMinor, takaString } from "@/lib/tour-payment-rules";

const paymentMethods = ["BKASH", "NAGAD", "ROCKET", "DBBL", "CASH", "BANK_TRANSFER", "OTHER"] as const;

function normalizeTaka(value: string) {
  const parts = /^(\d{1,80})(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!parts) return null;
  const [, whole, fraction = ""] = parts;
  return `${BigInt(whole)}.${fraction.padEnd(2, "0")}`;
}

export type ManualConfirmation = { confirmed: true } | { error: string };

export async function confirmGuestBookingManually({
  departureId,
  bookingId,
  adminGithubId,
  form,
  paymentId, freeOnly=false,
}: {
  departureId: number;
  bookingId: number;
  adminGithubId: string;
  form: FormData;
  paymentId?: number; freeOnly?:boolean;
}): Promise<ManualConfirmation> {
  try {
    let notice: BookingNotice | undefined;
    const result = await db.transaction(async (tx): Promise<ManualConfirmation> => {
      if (!(await lockDeparture(tx, departureId))) return { error: "Departure not found." };
      const [lockedBooking] = await tx.query(db.raw.sql`
        SELECT id, coalesce("holdExpiresAt" > clock_timestamp(), false) AS active
        FROM "Booking"
        WHERE id = ${bookingId}::int AND "departureId" = ${departureId}::int FOR UPDATE
      `.returnsRow({ id: "pg/int4@1", active: "pg/bool@1" }).build());
      const booking = await tx.orm.public.Booking.where({ id: bookingId, departureId }).first();
      if (!booking?.reservationKey || booking.customerId !== null) {
        return { error: "Reservation not found on this departure." };
      }
      const terms = await tourPaymentsAvailable(tx)
        ? await tx.orm.public.BookingPaymentTerms.where({ bookingId }).first() : null;
      const payment = paymentId && terms
        ? await tx.orm.public.Payment.where({ id: paymentId, bookingId }).first() : null;
      if (payment?.status === "APPROVED") return { confirmed: true };
      if (paymentId && (!payment || payment.status !== "PENDING")) return { error: "Payment is no longer pending." };
      if (payment?.notes === releasedCouponNote) return { error: releasedCouponNote };
      const paid = takaMinor(booking.paidAmount);
      const quotedTotal = takaMinor(booking.totalAmount);
      if (paid === null || quotedTotal === null) return { error: "Review the booking balance." };
      if(freeOnly&&quotedTotal!==BigInt(0))return {error:"A payment reviewer is required."};
      if (terms && quotedTotal > BigInt(0) && !payment) return { error: "Review the customer's submitted transaction first." };

      const submittedAmount = payment ? takaMinor(payment.amount) : null;
      const submittedKey = payment?.referenceNumber ? `${payment.method}:${payment.referenceNumber.toUpperCase()}` : null;
      if (payment && (!submittedKey || submittedAmount === null || submittedAmount <= BigInt(0) ||
          paid + submittedAmount > quotedTotal ||
          takaMinor(form.get("paymentAmount")) !== submittedAmount ||
          String(form.get("paymentReference") ?? "").trim().toUpperCase() !== payment.referenceNumber?.toUpperCase())) {
        return { error: "Enter the matching amount and reference from the merchant record." };
      }
      if (payment && submittedKey &&
          await tx.orm.public.Payment.where({ manualVerificationKey: submittedKey }).select("id").first()) {
        return { error: "This payment reference has already been recorded for that method." };
      }

      if (payment && submittedAmount !== null && booking.status === "CONFIRMED") {
        // Review may happen after return. Only accept balances submitted before departure.
        const departure = await tx.orm.public.Departure.where({ id: departureId }).first();
        if (!departure || !(Date.parse(payment.createdAt) < departure.departureDate.epochMilliseconds) || paid + submittedAmount !== quotedTotal) {
          return { error: "This payment does not settle an active booking's outstanding balance." };
        }
        await tx.orm.public.Booking.where({ id: bookingId }).update({
          paidAmount: takaString(paid + submittedAmount), dueAmount: "0",
        });
        await tx.orm.public.Payment.where({ id: payment.id }).update({
          status: "APPROVED", manualVerificationKey: submittedKey, paymentDate: Temporal.Now.instant(),
          notes: `Verified by operator ${adminGithubId}`,
        });
        notice = { kind: "verified", paymentId: payment.id, amount: payment.amount };
        return { confirmed: true };
      }
      if (booking.status === "CONFIRMED") return { confirmed: true };
      if (await tripLocked(departureId, tx)) return { error: "This departure is already completed or cancelled." };
      if (booking.status !== "PENDING" || !booking.holdExpiresAt) {
        return { error: "Only a pending reservation can be confirmed." };
      }
      const late = !lockedBooking?.active;
      if (!payment && (late || await expiredCouponHold(tx, bookingId))) {
        return { error: "The hold has expired. Review availability before arranging another reservation." };
      }
      if (booking.roomOptionId !== null && form.get("lodgingVerified") !== "on") {
        return { error: "Verify lodging availability for every stay before confirming." };
      }

      const total = normalizeTaka(booking.totalAmount);
      if (!total || normalizeTaka(booking.paidAmount) !== "0.00") {
        return { error: "Review the existing booking balance before confirming payment." };
      }

      const paymentRequired = total !== "0.00";
      const method = paymentMethods.find((value) => value === form.get("paymentMethod"));
      const referenceValue = form.get("paymentReference");
      const reference = typeof referenceValue === "string" ? referenceValue.trim() : "";
      const amount = form.get("paymentAmount");
      const paymentKey = method && reference ? `${method}:${reference.toUpperCase()}` : null;
      if (payment && (!terms || submittedAmount === null || submittedAmount < depositRequired(total, terms.minimumDeposit))) {
        return { error: "The submitted payment is below the required deposit." };
      }
      if (paymentRequired && !payment) {
        if (typeof amount !== "string" || normalizeTaka(amount) !== total) {
          return { error: "Enter the full quoted total you verified as received." };
        }
        if (!method || !paymentKey || reference.length > 120) {
          return { error: "Select the payment method and enter the verified receipt or transaction reference." };
        }
        const duplicate = await tx.orm.public.Payment
          .where({ manualVerificationKey: paymentKey })
          .select("id")
          .first();
        if (duplicate) return { error: "This payment reference has already been recorded for that method." };
      }

      const [capacity, committed, passengers] = await Promise.all([
        transportSeatCapacity(departureId, tx),
        committedSeatCounts(departureId, tx),
        tx.orm.public.Passenger.where({ bookingId }).select("id", "passengerType")
          .orderBy((passenger) => passenger.id.asc()).all(),
      ]);
      const requiredSeats = late
        ? passengers.filter((passenger) => passengerNeedsSeat(passenger.passengerType, booking.childFeeEnabledAtBooking)).length : 0;
      if (capacity === 0 || (committed.get(departureId) ?? 0) + requiredSeats > capacity) {
        return { error: "The departure no longer has enough configured seats. Review its capacity before confirming." };
      }

      const currentHolds = await bookingRoomHolds(bookingId, tx);
      let roomHolds = currentHolds;
      if (late && (currentHolds.length || (await checkoutLodgingSetting(departureId, tx)).enabled)) {
        const room = booking.roomOptionId === null ? null
          : await tx.orm.public.DepartureRoomOption.where({ id: booking.roomOptionId, departureId }).first();
        const replacement = room ? await planCheckoutRoomHolds(tx, departureId, room.roomType, passengers.length) : null;
        if (!replacement?.length) return { error: "The prior room hold expired and matching rooms are unavailable." };
        roomHolds = replacement;
      }
      const roomAssignments: { passengerId: number; hotelStayId: number; roomId: number }[] = [];
      if (roomHolds.length > 0) {
        if (!late) await lockHeldRooms(tx, departureId, bookingId);
        const stays = await tx.orm.public.HotelStay.where({ departureId }).select("id").all();
        const coveredStayIds = new Set(roomHolds.map((hold) => hold.hotelStayId));
        if (!passengers.length || !stays.length || coveredStayIds.size !== stays.length) {
          return { error: "The lodging hold is incomplete. Review the scheduled stays before confirming." };
        }
        for (const stay of stays) {
          const held = roomHolds.filter((hold) => hold.hotelStayId === stay.id);
          if (held.reduce((total, room) => total + room.places, 0) !== passengers.length) {
            return { error: "The lodging hold does not cover all passengers at every stay." };
          }
          let start = 0;
          for (const { roomId, places } of held) {
            for (const passenger of passengers.slice(start, start + places)) {
              roomAssignments.push({ passengerId: passenger.id, hotelStayId: stay.id, roomId });
            }
            start += places;
          }
        }
      }

      const credited = submittedAmount ?? quotedTotal;
      const [confirmation] = await tx.query(db.raw.sql`
        WITH confirmation_time AS (SELECT clock_timestamp() AS "at")
        UPDATE "Booking" b
        SET status = 'CONFIRMED',
            "paidAmount" = ${takaString(credited)}::numeric, "dueAmount" = b."totalAmount" - ${takaString(credited)}::numeric,
            "confirmedAt" = confirmation_time."at",
            "confirmedByGithubId" = ${adminGithubId}::text,
            "updatedAt" = confirmation_time."at"
        FROM "Departure" d, confirmation_time
        WHERE b.id = ${bookingId}::int AND b."departureId" = ${departureId}::int
          AND d.id = b."departureId" AND d."departureDate" > confirmation_time."at"
          AND b.status = 'PENDING' AND (${late}::boolean OR b."holdExpiresAt" > confirmation_time."at")
        RETURNING b."confirmedAt"
      `.returnsRow({ confirmedAt: "pg/timestamptz-date@1" }).build());
      if (!confirmation) return { error: "The hold has expired or the departure has passed. Review availability before arranging another reservation." };

      if (late && currentHolds.length) {
        await tx.query(db.raw.sql`
          DELETE FROM "BookingRoomHold" WHERE "bookingId" = ${bookingId}::int RETURNING "bookingId"
        `.returnsRow({ bookingId: "pg/int4@1" }).build());
      }
      if (late && roomHolds.length) {
        await tx.orm.public.BookingRoomHold.createAll(roomHolds.map((hold) => ({ ...hold, bookingId })));
      }

      if (roomAssignments.length > 0) {
        await tx.orm.public.RoomAssignment.createAll(roomAssignments);
      }

      if (payment) {
        await tx.orm.public.Payment.where({ id: payment.id }).update({
          status: "APPROVED", manualVerificationKey: submittedKey,
          paymentDate: Temporal.Instant.fromEpochMilliseconds(confirmation.confirmedAt.getTime()),
          notes: `Verified by operator ${adminGithubId}`,
        });
      } else if (paymentRequired && method && paymentKey) {
        const verifiedAt = Temporal.Instant.fromEpochMilliseconds(confirmation.confirmedAt.getTime()).toString();
        await tx.orm.public.Payment.create({
          bookingId,
          amount: total,
          method,
          status: "APPROVED",
          referenceNumber: reference,
          manualVerificationKey: paymentKey,
          createdAt: verifiedAt,
        });
      }

      notice = { kind: "confirmed" };
      return { confirmed: true };
    });
    if (notice) notifyCustomer(bookingId, notice);
    return result;
  } catch (error) {
    if (error instanceof Error && /Payment_manualVerificationKey_key/.test(error.message)) {
      return { error: "This payment reference has already been recorded for that method." };
    }
    console.error("MANUAL BOOKING CONFIRMATION ERROR:", error);
    return { error: "Could not confirm the booking. Check the booking status before trying again." };
  }
}
