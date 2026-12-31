import "server-only";
import { db } from "@/prisma/db";
import { type Filters } from "./filters";
import { buildReport, type Payment } from "./financial";

import { demo, legacyTest } from "./source";

const text = "pg/text@1";

export async function loadReport(f: Filters) {
  return buildReport(await reportBookings(f.source), f);
}
export async function reportBookings(source: Filters["source"], trip=0, client: Pick<import("../reservation-inventory").BookingTransaction,"query">=db.runtime()) {
  // Classify before returning financial data. Tour slugs are immutable in the
  // editor. Reserved demo URLs also cover subsequent bookings on those tours.
  const rows = await client.query(db.raw.sql`
    WITH classified AS (
      SELECT b.id, b."bookingNumber" AS reference, b.status, b."dueAmount"::text AS due, b."totalAmount"::text AS fare, b."paidAmount"::text AS paid,
        coalesce(b."guestContactName", u.name, '') AS customer,
        coalesce(b."guestContactPhone", u.phone, '') AS phone,
        t.id AS tour, t.title, d.id AS trip,
        to_char(d."departureDate" AT TIME ZONE 'Asia/Dhaka','YYYY-MM-DD') AS departure,
        CASE WHEN ${demo.sandbox}::boolean OR lower(t.slug) LIKE ${demo.tour}
          OR b."bookingNumber" ~ ${demo.booking} OR coalesce(b."reservationKey", '') LIKE ${demo.reservation}
          OR encode(sha256(convert_to(b."bookingNumber",'UTF8')), 'hex') = ${legacyTest}
          THEN 'demo' ELSE 'real' END AS source
      FROM "Booking" b JOIN "Departure" d ON d.id=b."departureId"
      JOIN "Tour" t ON t.id=d."tourId" LEFT JOIN "User" u ON u.id=b."customerId"
    )
    SELECT c.*, x."couponCode" AS code, x.original::text AS original, x.amount::text AS discount, (SELECT count(*)::int FROM "Passenger" WHERE "bookingId"=c.id) AS guests,
      coalesce(bt."refundAmount",0)::text AS refund,
      coalesce(bt."refundReference",'') AS "refundRef",
      coalesce(to_char(bt."cancelledAt" AT TIME ZONE 'Asia/Dhaka','YYYY-MM-DD HH24:MI'),'') AS cancelled,
      coalesce(to_char(bt."refundedAt" AT TIME ZONE 'Asia/Dhaka','YYYY-MM-DD HH24:MI'),'') AS refunded,
      (coalesce((SELECT json_agg(json_build_object(
        'method',p.method,'status',p.status,'amount',p.amount::text,
        'reference',coalesce(p."referenceNumber",p."transactionId",''),
        'date',to_char((CASE WHEN p.status IN ('REFUNDED','REJECTED') THEN coalesce(p."paymentDate",p."updatedAt")
                       WHEN p.status='APPROVED' THEN coalesce(p."paymentDate",p."createdAt")
                       ELSE p."createdAt" END) AT TIME ZONE 'Asia/Dhaka','YYYY-MM-DD HH24:MI')
        ) ORDER BY p.id) FROM "Payment" p WHERE p."bookingId"=c.id),'[]')::jsonb ||
      coalesce((SELECT jsonb_agg(jsonb_build_object('method','','status',CASE WHEN a."refundedAt" IS NULL THEN 'REFUND_DUE' ELSE 'REFUND_PAID' END,
        'reference','Adjustment #'||a.id||coalesce(' · '||a."refundRef",''),'amount',a.refund::text,
        'date',to_char(coalesce(a."refundedAt",a."updatedAt") AT TIME ZONE 'Asia/Dhaka','YYYY-MM-DD HH24:MI')))
        FROM "BookingChange" a WHERE a."bookingId"=c.id AND a.refund>0),'[]'::jsonb))::text AS entries
    FROM classified c LEFT JOIN "BookingPaymentTerms" bt ON bt."bookingId"=c.id
    LEFT JOIN "BookingDiscount" x ON x."bookingId"=c.id
    WHERE (${source}::text='all' OR c.source=${source}::text)
    AND (${trip}::int = 0 OR c.trip = ${trip}::int)
    ORDER BY c.departure, c.trip, c.id
  `.returnsRow({
    id: "pg/int4@1", tour: "pg/int4@1", trip: "pg/int4@1", guests: "pg/int4@1",
    reference: text, status: text, due: text, fare: text, paid: text, customer: text, phone: text, title: text,
    departure: text, source: text, refund: text, refundRef: text, cancelled: text,
    refunded: text, entries: text, code: text, original: text, discount: text,
  }).build());
  return rows.map(({ entries, original, discount, code, ...row }) => ({
    ...row, discount: discount ? { amount: discount, original, couponCode: code } : undefined, payments: JSON.parse(entries) as Payment[],
  }));
}
