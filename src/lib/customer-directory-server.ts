import "server-only";
import { db } from "@/prisma/db";
import { demo, legacyTest } from "./reports/source";
import { customers, type Source } from "./customer-directory";

export const sourceOf = (value: unknown): Source => (demo.sandbox || value === "demo" ? "demo" : "real");
const text = "pg/text@1",
  integer = "pg/int4@1";
export async function loadCustomers(source: Source, key = "") {
  const sandbox = source === "demo";
  const rows = await db.runtime().query(
    db.raw.sql`
 WITH scoped AS (
 SELECT b.*,coalesce('account-'||cb."customerAccountId",'user-'||b."customerId",'guest-'||b.id) AS owner,
  coalesce(a.name,u.name,'') AS owner_name,coalesce(a.email,u.email,'') AS owner_email,
  coalesce(nullif(b."guestContactPhone",''),u.phone,'') AS phone,
  d."departureDate" AS departure,t.title
 FROM "Booking" b JOIN "Departure" d ON d.id=b."departureId" JOIN "Tour" t ON t.id=d."tourId"
 LEFT JOIN "CustomerBooking" cb ON cb."bookingId"=b.id
 LEFT JOIN "CustomerAccount" a ON a.id=cb."customerAccountId"
 LEFT JOIN "User" u ON u.id=b."customerId" AND cb."bookingId" IS NULL
 WHERE (${demo.sandbox}::boolean OR lower(t.slug) LIKE ${demo.tour} OR b."bookingNumber" ~ ${demo.booking}
 OR coalesce(b."reservationKey",'') LIKE ${demo.reservation}
 OR encode(sha256(convert_to(b."bookingNumber",'UTF8')), 'hex')=${legacyTest})=${sandbox}::boolean
 ), money AS (
 SELECT p."bookingId",sum(amount) FILTER (WHERE p.status='APPROVED') AS verified,
 sum(amount) FILTER (WHERE p.status='PENDING') AS pending,max(p."updatedAt") AS activity,
 (array_agg(p.status::text ORDER BY p.id DESC))[1] AS latest
 FROM "Payment" p JOIN scoped s ON s.id=p."bookingId" GROUP BY p."bookingId"
 )
 SELECT b.owner AS key,b.owner_name AS name,b.owner_email AS email,b.phone,
 coalesce(b."guestContactName",'') AS contact,coalesce(b."guestContactEmail",'') AS "bookingEmail",
 to_char(b."createdAt" AT TIME ZONE 'Asia/Dhaka','YYYY-MM-DD') AS joined,
 b.id,b."departureId",b."bookingNumber" AS reference,b.title,b.departure::text AS departure,
 b."createdAt"::text AS created,greatest(b."updatedAt",m.activity,bt."cancelledAt",bt."refundedAt")::text AS activity,
 CASE WHEN b.status='PENDING' AND b."holdExpiresAt"<=statement_timestamp() AND coalesce(m.pending,0)=0 THEN 'EXPIRED' ELSE b.status::text END AS status,
 (SELECT count(*)::int FROM "Passenger" WHERE "bookingId"=b.id) AS guests,
 b."totalAmount"::text AS fare,coalesce(x.original,b."totalAmount")::text AS original,coalesce(x.amount,0)::text AS discount,
 coalesce(x."couponCode",'Group discount') AS offer,(coalesce(m.verified,0)-coalesce((SELECT sum(a.refund) FROM "BookingChange" a WHERE a."bookingId"=b.id AND a."refundedAt" IS NOT NULL),0))::text AS paid,b."dueAmount"::text AS due,
 coalesce(m.pending,0)::text AS pending,coalesce(bt."refundAmount",0)::text AS refund,
 bt."refundedAt" IS NOT NULL AS refunded,coalesce(m.latest,'') AS "lastPayment"
 FROM scoped b LEFT JOIN money m ON m."bookingId"=b.id
 LEFT JOIN "BookingPaymentTerms" bt ON bt."bookingId"=b.id LEFT JOIN "BookingDiscount" x ON x."bookingId"=b.id
 WHERE (${key}::text='' OR b.owner=${key})
 UNION ALL
 SELECT 'account-'||a.id,coalesce(a.name,''),a.email,'','','',
 to_char(a."createdAt" AT TIME ZONE 'Asia/Dhaka','YYYY-MM-DD'),0,0,'','','',a."createdAt"::text,a."createdAt"::text,'',0,
 '0','0','0','','0','0','0','0',false,''
 FROM "CustomerAccount" a WHERE NOT EXISTS(SELECT FROM "CustomerBooking" cb WHERE cb."customerAccountId"=a.id)
 AND (${demo.sandbox}::boolean OR a."googleSubject" LIKE 'demo-%')=${sandbox}::boolean
 AND (${key}::text='' OR 'account-'||a.id=${key})
 ORDER BY created DESC,id DESC
 `
      .returnsRow({
        key: text,
        name: text,
        email: text,
        phone: text,
        contact: text,
        bookingEmail: text,
        joined: text,
        id: integer,
        departureId: integer,
        reference: text,
        title: text,
        departure: text,
        created: text,
        activity: text,
        status: text,
        guests: integer,
        fare: text,
        original: text,
        discount: text,
        offer: text,
        paid: text,
        due: text,
        pending: text,
        refund: text,
        refunded: "pg/bool@1",
        lastPayment: text,
      })
      .build(),
  );
  const keys = [...new Set(rows.map((r) => source + ":" + r.key))];
  const files = keys.length ? await db.orm.public.CustomerFile.where((f) => f.key.in(keys)).all() : [];
  return customers(rows, new Map(files.map((f) => [f.key.slice(source.length + 1), f])));
}
