import "server-only";
import { db } from "@/prisma/db";
import { getPublicTours } from "./catalog";
import { demo, legacyTest } from "./reports/source";
import { fits, waitPriority, waitState } from "./waitlist";
import type { BookingTransaction } from "./reservation-inventory";

const i = "pg/int4@1",
  s = "pg/text@1",
  b = "pg/bool@1";
// Derive conversions from ownership, never from a matching name, email or phone.
export async function requests(
  departure = 0,
  owner = 0,
  client: Pick<BookingTransaction, "query"> = db.runtime(),
) {
  const rows = await client.query(
    db.raw.sql`
 SELECT w.id,w."departureId" AS trip,w.name,w.phone,w.email,w.seats,w.demo,w.withdrawn,
 w."joinedAt"::text AS joined, t.title,t.slug,t.id AS tour,
 to_char(w."joinedAt" AT TIME ZONE 'Asia/Dhaka','YYYY-MM-DD') AS day,
 to_char(d."departureDate" AT TIME ZONE 'Asia/Dhaka','YYYY-MM-DD') AS date,
 (d."departureDate">statement_timestamp() AND d."customerVisible" AND t."isActive" AND t.publication='published') AS future,
 coalesce(x.id,0) AS booking,coalesce(x.fare,'0') AS fare,
 EXISTS(SELECT FROM "CustomerBooking" c JOIN "Booking" h ON c."bookingId"=h.id
 WHERE c."customerAccountId"=w."customerAccountId" AND h."departureId"=d.id AND h.status='PENDING'
 AND (h."holdExpiresAt" IS NULL OR h."holdExpiresAt">statement_timestamp() OR EXISTS(SELECT FROM "Payment" p WHERE p."bookingId"=h.id AND p.status='PENDING'))) AS held,
 EXISTS(SELECT FROM "WaitContact" a WHERE a."requestId"=w.id AND a."createdAt">=w."joinedAt" AND a.channel<>'No answer') AS contacted
 FROM "WaitRequest" w JOIN "Departure" d ON d.id=w."departureId" JOIN "Tour" t ON t.id=d."tourId"
 LEFT JOIN LATERAL (
 SELECT h.id,h."totalAmount"::text AS fare FROM "CustomerBooking" c JOIN "Booking" h ON h.id=c."bookingId"
 WHERE c."customerAccountId"=w."customerAccountId" AND h."departureId"=d.id AND NOT w.withdrawn
 AND h.status IN ('CONFIRMED','COMPLETED') AND h."createdAt">=w."joinedAt"
 AND w.demo=(${demo.sandbox}::boolean OR lower(t.slug) LIKE ${demo.tour} OR h."bookingNumber" ~ ${demo.booking}
 OR coalesce(h."reservationKey",'') LIKE ${demo.reservation} OR encode(sha256(convert_to(h."bookingNumber",'UTF8')),'hex')=${legacyTest})
 ORDER BY h."createdAt",h.id LIMIT 1) x ON true
 WHERE (${departure}::int=0 OR d.id=${departure}::int) AND (${owner}::int=0 OR w."customerAccountId"=${owner}::int)
 `
      .returnsRow({
        id: i,
        trip: i,
        name: s,
        phone: s,
        email: s,
        seats: i,
        demo: b,
        withdrawn: b,
        joined: s,
        title: s,
        slug: s,
        tour: i,
        day: s,
        date: s,
        future: b,
        booking: i,
        fare: s,
        held: b,
        contacted: b,
      })
      .build(),
  );
  return rows.map((r) => ({ ...r, state: waitState(r) }));
}
export async function queue(departure = 0, owner = 0) {
  const rows = await requests(departure, owner);
  const tours = rows.some((r) => r.future && !r.withdrawn && !r.booking) ? await getPublicTours() : [];
  const open = tours.filter((t) => t.status === "open").sort((a, b) => a.date.localeCompare(b.date));
  return rows
    .map((r) => {
      const available = open.find((t) => t.id === r.trip)?.seats ?? 0;
      const other = open.find((t) => t.tourId === r.tour && t.id !== r.trip && t.seats >= r.seats);
      return { ...r, available, other, ready: fits(r.state, r.seats, available) };
    })
    .sort(waitPriority);
}
