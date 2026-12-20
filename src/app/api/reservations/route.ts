import { createHash, randomBytes } from "node:crypto";
import { Temporal } from "temporal-polyfill";
import { getCustomerSession } from "@/customer-auth";
import { isSameOrigin } from "@/lib/auth-policy";
import { bookingRoomHolds, checkoutLodgingSetting, planCheckoutRoomHolds } from "@/lib/booking-room-holds";
import { guestBookingIsEnabled } from "@/lib/booking-settings";
import { bookingIdIsValid, getDepartureBookingQuote } from "@/lib/departure-booking-quote";
import { lockDeparture } from "@/lib/reservation-inventory";
import { notifyCustomer } from "@/lib/booking-notifications";
import { db } from "@/prisma/db";

const holdMinutes = 15;
const maxTravelers = 20;
const passengerTypes = ["ADULT", "CHILD", "INFANT"] as const;
type PassengerType = typeof passengerTypes[number];

function fail(error: string, status: number) {
  return Response.json({ error }, { status });
}

function textValue(value: unknown, maxLength: number) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= maxLength ? trimmed : null;
}

function parsePassenger(value: unknown) {
  if (typeof value !== "object" || value === null) return null;
  const { type, name } = value as Record<string, unknown>;
  const passengerType = passengerTypes.find((allowed) => type === allowed);
  const passengerName = textValue(name, 100);
  return passengerType && passengerName ? { passengerType, name: passengerName } : null;
}

function validKey(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail("এই পেজ থেকে আবার চেষ্টা করুন।", 403);
  const input: unknown = await request.json().catch(() => null);
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return fail("বুকিংয়ের তথ্য দিন।", 400);
  }

  const { departureId, roomOptionId, reservationKey, quoteVersion, contactName, contactPhone, contactEmail, passengers, mode, lodgingHoldsEnabled, coupon } =
    input as Record<string, unknown>;
  if (
    (mode !== undefined && mode !== "customer") ||
    (lodgingHoldsEnabled !== undefined && typeof lodgingHoldsEnabled !== "boolean") ||
    !bookingIdIsValid(departureId) || !bookingIdIsValid(roomOptionId) ||
    !validKey(reservationKey) || typeof quoteVersion !== "string" || !/^[a-f0-9]{64}$/.test(quoteVersion) ||
    !Array.isArray(passengers) || passengers.length === 0 || passengers.length > maxTravelers
  ) {
    return fail("যাত্রী, রুম ও ভাড়ার হিসাব যাচাই করে আবার চেষ্টা করুন। এক বুকিংয়ে সর্বোচ্চ ২০ জন যাত্রী যোগ করা যাবে।", 400);
  }

  const name = textValue(contactName, 100);
  const phone = textValue(contactPhone, 30)?.replace(/[ ()-]/g, "");
  const email = textValue(contactEmail, 254)?.toLowerCase() ?? null;
  if (!name || !phone || !/^\+?\d{7,15}$/.test(phone) ||
      (contactEmail !== "" && (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))) {
    return fail("যোগাযোগের নাম, সঠিক ফোন নম্বর ও প্রযোজ্য হলে ইমেইল দিন।", 400);
  }

  const travelers: { passengerType: PassengerType; name: string }[] = [];
  const counts = { adults: 0, children: 0, infants: 0 };
  for (const passenger of passengers) {
    const traveler = parsePassenger(passenger);
    if (!traveler) return fail("প্রত্যেক যাত্রীর নাম দিন।", 400);
    travelers.push(traveler);
    if (traveler.passengerType === "ADULT") counts.adults++;
    if (traveler.passengerType === "CHILD") counts.children++;
    if (traveler.passengerType === "INFANT") counts.infants++;
  }
  if (!counts.adults) return fail("কমপক্ষে একজন প্রাপ্তবয়স্ক যাত্রী যোগ করুন।", 400);

  try {
    const customer = mode === "customer" ? await getCustomerSession() : null;
    if (mode === "customer" && !customer) {
      return fail("আসন সংরক্ষণ করতে আবার সাইন ইন করুন।", 401);
    }

    const hash = createHash("sha256");
    // Keep existing guest fingerprints valid while scoping signed-in retries to the account.
    if (customer) hash.update(`customer:${customer.customerAccountId}:`);
    const fingerprint = hash.update(JSON.stringify([
      departureId, roomOptionId, quoteVersion, name, phone, email, travelers,
    ])).digest("hex");

    let createdId: number | undefined;
    const response = await db.transaction(async (tx) => {
      // Serialize availability checks and inserts for the same departure.
      if (!(await lockDeparture(tx, departureId))) return fail("এই যাত্রাটি পাওয়া যায়নি।", 404);

      if (customer && !await tx.orm.public.CustomerAccount.where({ id: customer.customerAccountId }).select("id").first()) {
        return fail("গ্রাহক অ্যাকাউন্ট পাওয়া যায়নি। আবার সাইন ইন করুন।", 401);
      }
      const existing = await tx.orm.public.Booking.where({ reservationKey }).first();
      if (existing) {
        if (existing.reservationFingerprint !== fingerprint) {
          return fail("বুকিংয়ের তথ্য পরিবর্তন হয়েছে। নতুন করে ভাড়ার হিসাব দেখুন।", 409);
        }
        if (existing.status === "CONFIRMED") {
          return Response.json({ bookingNumber: existing.bookingNumber, status: "CONFIRMED" });
        }
        if (existing.status === "CANCELLED") {
          return fail("এই সংরক্ষণটি বাতিল হয়েছে। নতুন করে ভাড়া হিসাব করুন।", 409);
        }
        if (existing.status !== "PENDING" || !existing.holdExpiresAt ||
            existing.holdExpiresAt.epochMilliseconds <= Date.now()) {
          return fail("এই আসন সংরক্ষণের মেয়াদ শেষ হয়েছে। নতুন করে ভাড়া হিসাব করুন।", 409);
        }
        return Response.json({
          bookingNumber: existing.bookingNumber,
          holdExpiresAt: existing.holdExpiresAt.toString(),
          lodgingHeld: (await bookingRoomHolds(existing.id, tx)).length > 0,
        });
      }

      if (!customer && !(await guestBookingIsEnabled(tx))) {
        return fail("এই মুহূর্তে অতিথি হিসেবে বুকিং বন্ধ আছে।", 403);
      }

      const result = await getDepartureBookingQuote(departureId, roomOptionId, counts, tx, coupon, customer?.customerAccountId);
      if (result.error !== undefined) return fail(result.error, result.status);
      if (quoteVersion !== result.quoteVersion) {
        return fail("ভাড়া পরিবর্তন হয়েছে। নতুন হিসাব দেখে আবার চেষ্টা করুন।", 409);
      }
      if (result.manualPaymentSetupRequired) {
        return fail("এই ট্যুরের পেমেন্টের তথ্য এখনও প্রস্তুত হয়নি।", 409);
      }
      if (result.policy && !customer) {
        return fail("পেমেন্ট জমা দিতে সাইন ইন করুন।", 401);
      }

      const lodging = await checkoutLodgingSetting(departureId, tx);
      if (typeof lodgingHoldsEnabled === "boolean" && lodging.enabled !== lodgingHoldsEnabled) {
        return fail("রুম সংরক্ষণের নিয়ম পরিবর্তন হয়েছে। আবার ভাড়া হিসাব করুন।", 409);
      }
      const roomHolds = lodging.enabled
        ? await planCheckoutRoomHolds(tx, departureId, result.roomType, travelers.length)
        : [];
      if (!roomHolds) {
        return fail("সব নির্ধারিত হোটেলে আপনার দলের জন্য এই ধরনের রুম খালি নেই। অন্য রুম বা যাত্রা বেছে নিন।", 409);
      }

      const [clock] = await tx.query(db.raw.sql`
        SELECT clock_timestamp()::timestamptz AS "createdAt"
      `.returnsRow({ createdAt: "pg/timestamptz-date@1" }).build());
      const createdAt = Temporal.Instant.fromEpochMilliseconds(clock.createdAt.getTime());
      const holdExpiresAt = createdAt.add({ minutes: holdMinutes });
      const { quote, pricing } = result;
      const booking = await tx.orm.public.Booking.create({
        bookingNumber: `UM-${randomBytes(8).toString("hex").toUpperCase()}`,
        departureId,
        roomOptionId,
        status: "PENDING",
        guestContactName: name,
        guestContactPhone: phone,
        guestContactEmail: email,
        reservationKey,
        reservationFingerprint: fingerprint,
        createdAt: createdAt.toString(),
        updatedAt: createdAt.toString(),
        holdExpiresAt,
        totalAmount: quote.total,
        dueAmount: quote.total,
        adultFareAtBooking: pricing.adultFare,
        childFareAtBooking: pricing.childFeeEnabled ? pricing.childFare : "0",
        roomSurchargeAtBooking: quote.roomSurcharge,
        childFeeEnabledAtBooking: pricing.childFeeEnabled,
      });
      if (result.saving) await tx.orm.public.BookingDiscount.create({ bookingId: booking.id, ...result.saving });
      await tx.execute(tx.sql.public.Passenger.insert(
        travelers.map((traveler) => ({
          ...traveler,
          bookingId: booking.id,
          updatedAt: createdAt.toString(),
        }))
      ).build());

      if (roomHolds.length > 0) {
        await tx.orm.public.BookingRoomHold.createAll(roomHolds.map((hold) => ({ ...hold, bookingId: booking.id })));
      }

      if (customer) {
        await tx.orm.public.CustomerBooking.create({
          bookingId: booking.id,
          customerAccountId: customer.customerAccountId,
        });
      }
      if (result.policy) {
        const { minimumDeposit, cancellationDays, refundPercent, bkash, rocket, nagad, bankTransfer } = result.policy;
        await tx.orm.public.BookingPaymentTerms.create({
          bookingId: booking.id, minimumDeposit, cancellationDays, refundPercent, bkash, rocket, nagad, bankTransfer,
        });
      }

      createdId = booking.id;
      return Response.json({
        bookingNumber: booking.bookingNumber,
        holdExpiresAt: holdExpiresAt.toString(),
        lodgingHeld: roomHolds.length > 0,
      }, { status: 201 });
    });
    if (customer && createdId) notifyCustomer(createdId, { kind: "held" });
    return response;
  } catch (error) {
    console.error("CREATE RESERVATION ERROR:", error);
    return fail("এখন আসন সংরক্ষণ করা যাচ্ছে না। কিছুক্ষণ পর আবার চেষ্টা করুন।", 500);
  }
}
