import "server-only";
import { db } from "@/prisma/db";
import { createHash } from "node:crypto";
import { calculateBookingQuote } from "./booking-quote";
import { adjustment, validParty, validPhone, type Details, type Proposal, type Person } from "./changes";
import { committedSeatCounts, transportSeatCapacity, type BookingTransaction } from "./reservation-inventory";
import { passengerNeedsSeat } from "./seat-eligibility";
import { planCheckoutRoomHolds, checkoutLodgingSetting } from "./booking-room-holds";
import { tripLocked } from "./trip-lock";
import { takaMinor } from "./tour-payment-rules";

export class ChangeError extends Error {}
export function check(value: unknown, message: string): asserts value {
  if (!value) throw new ChangeError(message);
}
export function changesFor(bookingId: number, tx?: BookingTransaction) {
  return (tx ?? db).orm.public.BookingChange.where({ bookingId })
    .orderBy((c) => c.id.desc())
    .all();
}
export async function current(id: number, tx?: BookingTransaction) {
  const b = await (tx ?? db).orm.public.Booking.where({ id })
    .include("passengers", (q) =>
      q
        .orderBy((p) => p.id.asc())
        .include("seatAssignment")
        .include("roomAssignments"),
    )
    .include("discount")
    .include("departure", (d) => d.include("tour"))
    .include("roomOption")
    .include("accountBooking")
    .include("payments")
    .first();
  check(b && b.departure && b.departure.tour, "Booking not found.");
  const before: Details = {
    trip: b.departureId,
    room: b.roomOptionId ?? 0,
    name: b.guestContactName ?? "",
    email: b.guestContactEmail ?? "",
    phone: b.guestContactPhone ?? "",
    people: b.passengers.map((p) => ({
      id: p.id,
      name: p.name,
      phone: p.phone ?? "",
      type: p.passengerType,
      replace: false,
    })),
  };
  return { b, before, from: b.departure, tour: b.departure.tour };
}
export type Current = Awaited<ReturnType<typeof current>>;
export async function unlocked(tx: BookingTransaction, c: Current) {
  const { b, from } = c;
  check(
    b.status === "CONFIRMED" &&
      from.departureDate.epochMilliseconds > Date.now() &&
      !(await tripLocked(from.id, tx)),
    "Only upcoming confirmed bookings can change.",
  );
  const rows = await tx.query(
    db.raw
      .sql`SELECT id FROM "BoardingEvent" WHERE "departureId"=${from.id}::int AND ("passengerId" IN (SELECT id FROM "Passenger" WHERE "bookingId"=${b.id}::int) OR "passengerId" IS NULL) LIMIT 1`
      .returnsRow({ id: "pg/int4@1" })
      .build(),
  );
  check(!rows.length, "Attendance has already started for this booking.");
}
export function dateLabel(value: { epochMilliseconds: number }) {
  return new Date(value.epochMilliseconds).toLocaleString("en-GB", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    timeStyle: "short",
  });
}
export function parseEdit(form: FormData): Details {
  const values = (field: string) => form.getAll(field).map((x) => String(x).trim());
  const field = (key: string) => String(form.get(key) ?? "").trim();
  const ids = values("pid"),
    phones = values("mobile"),
    types = values("type"),
    replace = values("replace");
  return {
    trip: Number(field("trip")),
    room: Number(field("room")),
    name: field("name"),
    phone: field("phone"),
    email: field("email"),
    people: values("person").map((name, i) => ({
      id: Number(ids[i]),
      name,
      phone: phones[i] ?? "",
      type: types[i] as Person["type"],
      replace: replace.includes(ids[i]),
    })),
  };
}
export async function quoteChange(
  tx: BookingTransaction,
  c: Current,
  after: Details,
  reason: string,
  override: number | null,
) {
  const { b, before, from, tour } = c;
  const transfer = after.trip !== before.trip,
    roomChange = after.room !== before.room;
  check(
    validParty(after.people, before.people),
    "Check the passenger details. Include at least one adult and no more than 20 travellers.",
  );
  check(
    after.name.length <= 100 &&
      (!before.name || after.name) &&
      validPhone(after.phone) &&
      (!before.phone || after.phone) &&
      after.email.length <= 160 &&
      (!after.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(after.email)),
    "Check the booking contact details.",
  );
  check(reason && reason.length <= 500, "Give a reason for the change.");
  check(JSON.stringify(before) !== JSON.stringify(after), "Change at least one detail first.");
  const structural =
    transfer ||
    roomChange ||
    after.people.length !== before.people.length ||
    after.people.some((p) => !before.people.some((o) => o.id === p.id && o.type === p.type));
  const financial = structural || after.people.some((p) => p.replace);
  const target = transfer ? await tx.orm.public.Departure.where({ id: after.trip }).first() : from;
  check(
    target && target.tourId === from.tourId && target.departureDate.epochMilliseconds > Date.now(),
    "Choose an upcoming departure of this tour.",
  );
  if (transfer) {
    check(
      target.bookingOpen &&
        target.customerVisible &&
        tour.isActive &&
        tour.publication === "published" &&
        !(await tripLocked(target.id, tx)),
      "This date is no longer open.",
    );
    const started = await tx.orm.public.BoardingEvent.where({ departureId: target.id }).first();
    check(!started, "Check-in has begun on that date.");
  }
  const room = after.room
    ? await tx.orm.public.DepartureRoomOption.where({ id: after.room, departureId: target.id }).first()
    : null;
  check(!after.room || room, "Invalid room option.");
  const fee = financial ? (override ?? tour.modificationFee) : 0;
  check(Number.isInteger(fee) && fee >= 0 && fee <= 1000000, "Enter a valid fee.");
  const oldTotal = b.totalAmount,
    paid = b.paidAmount;
  let fares = {
    adultFare: b.adultFareAtBooking,
    childFare: b.childFareAtBooking,
    childFeeEnabled: b.childFeeEnabledAtBooking,
  };
  let surcharge = b.roomSurchargeAtBooking;
  let plan: Awaited<ReturnType<typeof planCheckoutRoomHolds>> = [];
  let original = b.discount?.original ?? oldTotal;
  let amounts = { total: oldTotal, refund: "0.00", due: b.dueAmount, increase: false };
  const rehouse = transfer || roomChange || after.people.length !== before.people.length;
  if (financial) {
    check(
      !b.payments.some((p) => p.status === "PENDING"),
      "Resolve the pending payment before making this change.",
    );
    const closed = await tx.query(
      db.raw
        .sql`SELECT id FROM "TripLedger" WHERE "departureId" IN (${before.trip}::int,${after.trip}::int) AND "closedAt" IS NOT NULL LIMIT 1`
        .returnsRow({ id: "pg/int4@1" })
        .build(),
    );
    check(!closed.length, "Reopen the financial accounts before changing this fare.");
    if (transfer) {
      const price = await tx.orm.public.DeparturePricing.where({ departureId: after.trip }).first();
      check(price, "No fare for this date.");
      fares = {
        adultFare: price.adultFare,
        childFare: price.childFare,
        childFeeEnabled: price.childFeeEnabled,
      };
    }
    if (transfer || roomChange) check(room?.isAvailable, "Choose an available room for this date.");
    if (roomChange || transfer) surcharge = room!.surcharge;
    const count = (t: string) => after.people.filter((p) => p.type === t).length;
    const calc = calculateBookingQuote(
      { adults: count("ADULT"), children: count("CHILD"), infants: count("INFANT") },
      fares,
      {
        maxAdults: room?.maxAdults ?? null,
        maxChildren: room?.maxChildren ?? null,
        maxOccupants: room?.maxOccupants ?? null,
        surcharge,
      },
    );
    check(calc, "The group exceeds the selected room limits.");
    const oldSeats = transfer
      ? 0
      : b.passengers.filter(
          (p) => p.seatAssignment || passengerNeedsSeat(p.passengerType, b.childFeeEnabledAtBooking),
        ).length;
    const used = (await committedSeatCounts(after.trip, tx)).get(after.trip) ?? 0;
    check(
      used - oldSeats + calc.seatsRequired <= (await transportSeatCapacity(after.trip, tx)),
      "Not enough seats. The original booking is unchanged.",
    );
    if (rehouse) {
      const stays = await tx.orm.public.HotelStay.where({ departureId: after.trip }).first();
      if (stays || (await checkoutLodgingSetting(after.trip, tx)).enabled) {
        check(room, "Choose a room for the scheduled stays.");
        plan = await planCheckoutRoomHolds(
          tx,
          after.trip,
          room.roomType,
          after.people.length,
          b.id,
          b.passengers.flatMap((p) => p.roomAssignments.map((a) => a.roomId)),
        );
        check(plan, "There is no matching room allotment for every night. Check hotel availability.");
      }
    }
    original = calc.total;
    check(
      takaMinor(original)! >= takaMinor(b.discount?.amount ?? "0")!,
      "The saved discount exceeds the new fare.",
    );
    amounts = adjustment(original, b.discount?.amount ?? "0", b.changeFees + fee, paid, oldTotal);
  }
  const assignments = b.passengers.map((p) => [
    p.id,
    p.seatAssignment?.id,
    p.seatAssignment?.seatId,
    p.seatAssignment?.vehicleId,
    p.roomAssignments.map((a) => [a.id, a.roomId]).sort(),
  ]);
  const version = createHash("sha256")
    .update(
      JSON.stringify([
        before,
        after,
        assignments,
        oldTotal,
        paid,
        amounts,
        fee,
        fares,
        surcharge,
        from.departureDate.toString(),
        target.departureDate.toString(),
        b.updatedAt,
        tour.modificationFee,
        room?.roomType,
      ]),
    )
    .digest("hex");
  const proposal: Proposal = {
    before,
    after,
    reason,
    financial,
    structural,
    fee,
    oldTotal,
    paid,
    ...amounts,
    beforeDate: dateLabel(from.departureDate),
    afterDate: dateLabel(target.departureDate),
    beforeRoom: b.roomOption?.roomType ?? "—",
    afterRoom: room?.roomType ?? "—",
    release: structural,
    version,
  };
  return { proposal, plan, fares, surcharge, original, rehouse, transfer };
}

export async function applyChange(
  tx: BookingTransaction,
  c: Current,
  result: Awaited<ReturnType<typeof quoteChange>>,
) {
  const { b } = c;
  const { proposal: p, transfer, rehouse, plan, fares, surcharge, original } = result;
  const { after } = p;
  const o = tx.orm.public;
  const roster: number[] = [];
  if (rehouse) {
    await tx.query(
      db.raw
        .sql`DELETE FROM "RoomAssignment" WHERE "passengerId" IN (SELECT id FROM "Passenger" WHERE "bookingId"=${b.id}::int) RETURNING id`
        .returnsRow({ id: "pg/int4@1" })
        .build(),
    );
    await tx.query(
      db.raw.sql`DELETE FROM "BookingRoomHold" WHERE "bookingId"=${b.id}::int RETURNING id`
        .returnsRow({ id: "pg/int4@1" })
        .build(),
    );
  }
  for (const old of b.passengers) {
    const next = after.people.find((x) => x.id === old.id);
    if (old.seatAssignment && (transfer || !next || !passengerNeedsSeat(next.type, fares.childFeeEnabled)))
      await o.SeatAssignment.where({ passengerId: old.id }).delete();
    if (!next) await o.Passenger.where({ id: old.id }).delete();
  }
  for (const person of after.people) {
    const data = { name: person.name, phone: person.phone || null, passengerType: person.type };
    if (person.id) {
      await o.Passenger.where({ id: person.id }).update({
        ...data,
        ...(person.replace ? { email: null, gender: null, notes: null, dateOfBirth: null } : {}),
      });
      roster.push(person.id);
    } else {
      const row = await o.Passenger.create({ ...data, bookingId: b.id });
      roster.push(row.id);
    }
  }
  const net = takaMinor(p.refund)! > 0 ? p.total : p.paid;
  await o.Booking.where({ id: b.id }).update({
    departureId: after.trip,
    roomOptionId: after.room || null,
    guestContactName: after.name || null,
    guestContactEmail: after.email || null,
    guestContactPhone: after.phone || null,
    totalAmount: p.total,
    paidAmount: net,
    dueAmount: p.due,
    changeFees: b.changeFees + p.fee,
    adultFareAtBooking: fares.adultFare,
    childFareAtBooking: fares.childFare,
    childFeeEnabledAtBooking: fares.childFeeEnabled,
    roomSurchargeAtBooking: surcharge,
    updatedAt: new Date().toISOString(),
  });
  if (b.discount && p.financial) await o.BookingDiscount.where({ bookingId: b.id }).update({ original });
  if (plan?.length) {
    await o.BookingRoomHold.createAll(plan.map((h) => ({ ...h, bookingId: b.id })));
    for (const [stay, rooms] of Map.groupBy(plan, (h) => h.hotelStayId)) {
      const slots = rooms.flatMap((r) => Array<number>(r.places).fill(r.roomId));
      const assigned = new Map<number, number>();
      for (const id of roster) {
        const prior = b.passengers
          .find((p) => p.id === id)
          ?.roomAssignments.find((r) => r.hotelStayId === stay);
        if (prior && slots.includes(prior.roomId))
          assigned.set(id, slots.splice(slots.indexOf(prior.roomId), 1)[0]);
      }
      await o.RoomAssignment.createAll(
        roster.map((passengerId) => ({
          passengerId,
          hotelStayId: stay,
          roomId: assigned.get(passengerId) ?? slots.shift()!,
        })),
      );
    }
  }
}
