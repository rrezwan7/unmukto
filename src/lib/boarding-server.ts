import "server-only";
import { tripLocked } from "./trip-lock";
import { db } from "@/prisma/db";
import { type BookingTransaction, lockDeparture } from "./reservation-inventory";
import { passengerNeedsSeat } from "./seat-eligibility";
import { type Operator, allows } from "./staff-policy";
import { eventData } from "./staff";
import { canMark, counts, rosterKey, states, type Sheet, type Traveller } from "./boarding";
const int = "pg/int4@1",
  text = "pg/text@1",
  bool = "pg/bool@1";

export async function loadBoarding(
  id: number,
  client: Pick<BookingTransaction, "query"> = db.runtime(),
): Promise<Sheet | null> {
  const [trip] = await client.query(
    db.raw.sql`
 SELECT t.title||' · '||to_char(d."departureDate" AT TIME ZONE 'Asia/Dhaka','DD Mon YYYY') AS title,
 coalesce(m.id,0) AS revision,coalesce(m.snapshot,'') AS snapshot,
 coalesce(m.operator,'') AS operator,coalesce(to_char(m."createdAt" AT TIME ZONE 'Asia/Dhaka','YYYY-MM-DD HH24:MI'),'') AS at
 FROM "Departure" d JOIN "Tour" t ON t.id=d."tourId"
 LEFT JOIN LATERAL (SELECT * FROM "BoardingEvent" WHERE "departureId"=d.id AND "passengerId" IS NULL ORDER BY id DESC LIMIT 1) m ON true
 WHERE d.id=${id}::int
 `
      .returnsRow({ title: text, revision: int, snapshot: text, operator: text, at: text })
      .build(),
  );
  if (!trip) return null;
  const rows = await client.query(
    db.raw.sql`
 SELECT p.id,p.name,p."passengerType" AS type,b."bookingNumber" AS reference,b."childFeeEnabledAtBooking" AS child,
 b.status='COMPLETED' AS completed, coalesce(nullif(p.phone,''),nullif(b."guestContactPhone",''),u.phone,'') AS phone,
 coalesce(p.phone,'')='' AS "contactOnly",coalesce(sa."vehicleId",0) AS vehicle,
 concat_ws(' · ',coalesce(nullif(dv."displayName",''),v.name),nullif(v."registrationNumber",'')) AS bus,
 coalesce(s."seatNumber",'') AS seat,coalesce(e.id,0) AS revision,coalesce(e.state,'Waiting') AS state,
 coalesce(e.operator,'') AS operator,coalesce(to_char(e."createdAt" AT TIME ZONE 'Asia/Dhaka','YYYY-MM-DD HH24:MI'),'') AS at
 FROM "Booking" b JOIN "Passenger" p ON p."bookingId"=b.id LEFT JOIN "User" u ON b."customerId"=u.id
 LEFT JOIN "SeatAssignment" sa ON sa."passengerId"=p.id AND sa."departureId"=b."departureId"
 LEFT JOIN "DepartureVehicle" dv ON dv."vehicleId"=sa."vehicleId" AND dv."departureId"=b."departureId"
 LEFT JOIN "Vehicle" v ON v.id=sa."vehicleId" LEFT JOIN "Seat" s ON s.id=sa."seatId"
 LEFT JOIN LATERAL (SELECT * FROM "BoardingEvent" WHERE "departureId"=b."departureId" AND "passengerId"=p.id ORDER BY id DESC LIMIT 1) e ON true
 WHERE b."departureId"=${id}::int AND (b.status='CONFIRMED' OR (b.status='COMPLETED' AND e.id IS NOT NULL))
 ORDER BY p.id
 `
      .returnsRow({
        id: int,
        name: text,
        type: text,
        reference: text,
        child: bool,
        completed: bool,
        phone: text,
        contactOnly: bool,
        vehicle: int,
        bus: text,
        seat: text,
        revision: int,
        state: text,
        operator: text,
        at: text,
      })
      .build(),
  );
  const live: Traveller[] = rows.map(({ child, ...r }) => ({
    ...r,
    state: states.find((s) => s === r.state) ?? "Waiting",
    seat: r.seat || (passengerNeedsSeat(r.type, child) ? "Unassigned" : "No seat needed"),
  }));
  const { snapshot, ...meta } = trip;
  const people: Traveller[] = snapshot ? JSON.parse(snapshot) : live;
  return {
    ...meta,
    tripLocked: await tripLocked(id, client),
    people,
    closed: !!snapshot,
    changed: !!snapshot && rosterKey(people) !== rosterKey(live),
  };
}

export async function updateBoarding(id: number, user: Operator, input: Record<string, unknown>) {
  return db.transaction(async (tx) => {
    if (!allows(user, "assign", id) || !(await lockDeparture(tx, id))) return "Departure unavailable.";
    if (await tripLocked(id, tx)) return "Reopen this departure before changing attendance.";
    const sheet = await loadBoarding(id, tx);
    if (!sheet || input.sheet !== sheet.revision) return "Attendance changed. Refresh and try again.";
    const state = input.state;
    let passengerId: number | null = null,
      snapshot: string | null = null;
    if (state === "Reopened") {
      if (!sheet.closed || !allows(user, "manage")) return "Only an owner or manager can reopen attendance.";
    } else if (sheet.closed) return "Attendance is final.";
    else if (state === "Final") {
      if (!sheet.people.length || counts(sheet.people).waiting || input.roster !== rosterKey(sheet.people))
        return "Review the latest passenger list before finishing.";
      snapshot = JSON.stringify(sheet.people.map((p) => ({ ...p, phone: "" })));
    } else {
      const person = sheet.people.find((p) => p.id === input.passenger);
      if (
        !person ||
        typeof state !== "string" ||
        person.revision !== input.revision ||
        !canMark(person, state)
      )
        return "Passenger status changed or unavailable. Review the list.";
      passengerId = person.id;
    }
    await tx.orm.public.BoardingEvent.create({
      departureId: id,
      passengerId,
      state,
      operator: user.name,
      snapshot,
    });
    await tx.orm.public.StaffEvent.create(
      eventData(
        user,
        "Attendance",
        "Departure #" + id + " · " + (passengerId ? "Passenger #" + passengerId + " · " : "") + state,
      ),
    );
    return null;
  });
}
