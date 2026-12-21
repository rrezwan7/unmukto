import "server-only";
import { db } from "@/prisma/db";
import type { BookingTransaction } from "./reservation-inventory";
import { missingSetup } from "./launch";

export async function launchDates(id = 0, tx?: BookingTransaction, rescheduling = 0) {
  const bool = "pg/bool@1";
  const query = db.raw.sql`
SELECT d.id,t.title,t.id AS "tourId",d."customerVisible" AS listed,d."bookingOpen" AS enabled,
to_char(d."departureDate" AT TIME ZONE 'Asia/Dhaka','YYYY-MM-DD HH24:MI') AS day,
p.id IS NOT NULL AS priced,
(coalesce(p."adultFare",0)>0 OR coalesce(p."childFeeEnabled" AND p."childFare">0,false)
 OR EXISTS(SELECT FROM "DepartureRoomOption" r WHERE r."departureId"=d.id AND r."isAvailable" AND r.surcharge>0)) AS paid,
(CASE WHEN t."usePaymentDefaults" THEN EXISTS(SELECT FROM "PaymentDefaults" WHERE id=1)
 ELSE EXISTS(SELECT FROM "TourPaymentPolicy" WHERE "tourId"=t.id) END) AS policy,
EXISTS(SELECT FROM "DepartureRoomOption" r WHERE r."departureId"=d.id AND r."isAvailable") AS rooms,
EXISTS(SELECT FROM "DepartureVehicle" a JOIN "Vehicle" v ON v.id=a."vehicleId" AND v."isActive"
 JOIN "Seat" s ON s."seatLayoutId"=v."seatLayoutId" AND s."isAvailable"
 WHERE a."departureId"=d.id AND a."visibleToCustomer") AS vehicle,
coalesce((d."returnDate" AT TIME ZONE 'Asia/Dhaka')::date > (d."departureDate" AT TIME ZONE 'Asia/Dhaka')::date,false) AS overnight,
EXISTS(SELECT FROM "HotelStay" WHERE "departureId"=d.id) AS lodging,
EXISTS(SELECT FROM "DepartureLodgingSettings" WHERE "departureId"=d.id AND "holdsEnabled") AS holds,
NOT EXISTS(SELECT FROM "HotelStay" h WHERE h."departureId"=d.id AND NOT EXISTS(SELECT FROM "RoomAllotment" a WHERE a."hotelStayId"=h.id)) AS allotted
FROM "Departure" d JOIN "Tour" t ON t.id=d."tourId" LEFT JOIN "DeparturePricing" p ON p."departureId"=d.id
WHERE (d."departureDate">statement_timestamp() OR d.id=${rescheduling}::int) AND (t.id=${id}::int OR
 (${id}::int=0 AND t."isActive" AND t.publication='published' AND d."customerVisible" AND d."bookingOpen"))
ORDER BY d."departureDate",d.id`
    .returnsRow({
      id: "pg/int4@1",
      tourId: "pg/int4@1",
      title: "pg/text@1",
      day: "pg/text@1",
      listed: bool,
      enabled: bool,
      priced: bool,
      paid: bool,
      policy: bool,
      rooms: bool,
      vehicle: bool,
      overnight: bool,
      lodging: bool,
      holds: bool,
      allotted: bool,
    })
    .build();
  const rows = await (tx ? tx.query(query) : db.runtime().query(query));
  return rows.map((d) => {
    const setup = "/admin/departures/" + d.id + "?tab=setup";
    const issues = missingSetup(d, d.policy).map((i) => ({
      ...i,
      href: (i.anchor === "#payments" ? "/admin/tours/" + d.tourId : setup) + i.anchor,
    }));
    return { ...d, setup, issues, ready: d.enabled && d.listed && !issues.some((i) => i.required) };
  });
}
