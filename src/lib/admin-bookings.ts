import "server-only";
import { demo, legacyTest } from "./reports/source";
import { phoneSearchDigits } from "./booking-search";
import { db } from "@/prisma/db";

export const adminPageSize = 20;

const bookingColumns = {
  id: "pg/int4@1",
  reference: "pg/text@1",
  tour: "pg/text@1",
  departure: "pg/timestamptz-date@1",
} as const;

const workColumns = {
  ...bookingColumns,
  hasTime: "pg/bool@1",
  customer: "pg/text@1",
  reason: "pg/text@1",
  amount: "pg/text@1",
  method: "pg/text@1",
  waitingSince: "pg/timestamptz-date@1",
  activeHold: { codecId: "pg/timestamptz-date@1", nullable: true },
} as const;

export function adminPageNumber(value: string | string[] | undefined) {
  const page = typeof value === "string" ? Number(value) : 1;
  return Number.isInteger(page) && page >= 1 && page <= 1_000_000 ? page : 1;
}

export async function adminBookingList(search: string, pendingOnly: boolean, page: number, paymentReview: boolean) {
  const phone = phoneSearchDigits(search);
  return db.runtime().query(db.raw.sql`
    SELECT b.id, b."bookingNumber" AS reference, t.title AS tour, d."departureDate" AS departure,
           coalesce(b."guestContactName", u.name, '') AS customer,
           coalesce(b."guestContactPhone", u.phone, '') AS phone,
           b."totalAmount"::text AS total,
           CASE WHEN b.status = 'PENDING' AND b."holdExpiresAt" <= statement_timestamp()
                THEN 'Expired' ELSE initcap(b.status::text) END AS status,
           payment.pending AS "paymentPending"
    FROM "Booking" b
    JOIN "Departure" d ON d.id = b."departureId"
    JOIN "Tour" t ON t.id = d."tourId"
    LEFT JOIN "User" u ON u.id = b."customerId"
    CROSS JOIN LATERAL (
      SELECT ${paymentReview}::boolean AND b."reservationKey" IS NOT NULL AND EXISTS (
        SELECT 1 FROM "Payment" p WHERE p."bookingId" = b.id AND p.status = 'PENDING'
      ) AS pending
    ) payment
    WHERE (position(lower(${search}::text) in lower(concat_ws(' ', b."bookingNumber", b."guestContactName",
      b."guestContactEmail", b."guestContactPhone", u.name, u.email, u.phone, t.title,
      to_char(d."departureDate" AT TIME ZONE 'Asia/Dhaka', 'YYYY-MM-DD')))) > 0
      OR (${phone}::text <> '' AND EXISTS (
        SELECT 1 FROM (VALUES (b."guestContactPhone"), (u.phone)) AS contacts(number)
        WHERE position(${phone}::text in regexp_replace(
          translate(contacts.number, '০১২৩৪৫৬৭৮৯', '0123456789'), '[^0-9]', '', 'g')) > 0
      )))
      AND (NOT ${pendingOnly}::boolean OR (
        b.status = 'PENDING' AND (b."holdExpiresAt" IS NULL OR b."holdExpiresAt" > statement_timestamp() OR payment.pending)
      ))
    ORDER BY b.id DESC
    LIMIT ${adminPageSize + 1}::int OFFSET ${(page - 1) * adminPageSize}::int
  `.returnsRow({
    ...bookingColumns, phone: "pg/text@1", customer: "pg/text@1", total: "pg/text@1", status: "pg/text@1", paymentPending: "pg/bool@1",
  }).build());
}

const nullableText = { codecId: "pg/text@1", nullable: true } as const;
const nullableTime = { codecId: "pg/timestamptz-date@1", nullable: true } as const;

export async function adminBookingQueue(filter: string, page: number, paymentReview: boolean) {
  const offset = (page - 1) * adminPageSize;
  // Before the payment migration, zero-fare holds still use staff confirmation.
  if (!paymentReview) {
    const rows = await db.runtime().query(db.raw.sql`
      SELECT b.id, b."bookingNumber" AS reference, t.title AS tour, d."departureDate" AS departure, d."departureTime" IS NOT NULL AS "hasTime",
             coalesce(b."guestContactName", '') AS customer,
             'Free booking awaiting confirmation'::text AS reason, ''::text AS amount, ''::text AS method,
             b."createdAt" AS "waitingSince", b."holdExpiresAt" AS "activeHold"
      FROM "Booking" b
      JOIN "Departure" d ON d.id = b."departureId"
      JOIN "Tour" t ON t.id = d."tourId"
      WHERE ${filter}::text = 'all' AND b."reservationKey" IS NOT NULL AND b."customerId" IS NULL
        AND b.status = 'PENDING' AND b."totalAmount" = 0
        AND b."holdExpiresAt" > statement_timestamp() AND d."departureDate" > statement_timestamp()
      ORDER BY (d."departureDate" <= statement_timestamp() + interval '48 hours') DESC,
        CASE WHEN d."departureDate" <= statement_timestamp() + interval '48 hours' THEN d."departureDate" END,
        b."createdAt", b.id
      LIMIT ${adminPageSize + 1}::int OFFSET ${offset}::int
    `.returnsRow(workColumns).build());
    return { rows, totals: null };
  }

  // Count all eligible work in the same snapshot, even on an empty filtered page.
  const result = await db.runtime().query(db.raw.sql`
    WITH work AS (
      SELECT (${demo.sandbox}::boolean OR lower(t.slug) LIKE ${demo.tour}
          OR b."bookingNumber" ~ ${demo.booking} OR coalesce(b."reservationKey", '') LIKE ${demo.reservation}
          OR encode(sha256(convert_to(b."bookingNumber",'UTF8')), 'hex') = ${legacyTest}) AS demo,
        b.id, b."bookingNumber" AS reference, t.title AS tour, d."departureDate" AS departure, d."departureTime" IS NOT NULL AS "hasTime",
        coalesce(b."guestContactName", '') AS customer,
        CASE
          WHEN p.id IS NOT NULL AND b.status = 'CONFIRMED' THEN 'Balance submitted'
          WHEN p.id IS NOT NULL AND b."holdExpiresAt" <= statement_timestamp() THEN 'Hold expired · payment submitted'
          WHEN p.id IS NOT NULL AND p.amount >= b."totalAmount" THEN 'Full payment submitted'
          WHEN p.id IS NOT NULL THEN 'Deposit submitted'
          WHEN terms."cancelledAt" IS NOT NULL AND b.status = 'CANCELLED' THEN 'Refund due'
          ELSE 'Free booking awaiting confirmation'
        END AS reason,
        coalesce(p.amount, terms."refundAmount") AS amount,
        coalesce(p.method::text, '') AS method,
        coalesce(p."createdAt", terms."cancelledAt", b."createdAt") AS "waitingSince",
        CASE WHEN b.status = 'PENDING' AND b."holdExpiresAt" > statement_timestamp()
             THEN b."holdExpiresAt" END AS "activeHold",
        CASE WHEN p.id IS NOT NULL THEN 'payments' WHEN b.status = 'CANCELLED' THEN 'refunds' ELSE 'confirmations' END AS kind
      FROM "Booking" b
      JOIN "Departure" d ON d.id = b."departureId"
      JOIN "Tour" t ON t.id = d."tourId"
      LEFT JOIN "BookingPaymentTerms" terms ON terms."bookingId" = b.id
      LEFT JOIN LATERAL (
        SELECT id, method, amount, "createdAt" FROM "Payment"
        WHERE "bookingId" = b.id AND status = 'PENDING' AND terms."bookingId" IS NOT NULL
          AND b.status IN ('PENDING', 'CONFIRMED')
        ORDER BY "createdAt", id LIMIT 1
      ) p ON true
      WHERE b."reservationKey" IS NOT NULL AND b."customerId" IS NULL AND (
        p.id IS NOT NULL OR
        (b.status = 'CANCELLED' AND terms."cancelledAt" IS NOT NULL AND terms."refundAmount" > 0 AND terms."refundedAt" IS NULL) OR
        (b.status = 'PENDING' AND b."totalAmount" = 0 AND b."holdExpiresAt" > statement_timestamp()
         AND d."departureDate" > statement_timestamp())
      )
    ), totals AS (
      SELECT count(*)::int AS "all",
        (count(*) FILTER (WHERE kind = 'payments'))::int AS payments,
        (count(*) FILTER (WHERE kind = 'refunds'))::int AS refunds,
        coalesce(sum(amount) FILTER (WHERE NOT demo AND kind = 'payments'), 0)::text AS "paymentTotal",
        coalesce(sum(amount) FILTER (WHERE NOT demo AND kind = 'refunds'), 0)::text AS "refundTotal",
        coalesce(sum(amount) FILTER (WHERE demo AND kind = 'payments'), 0)::text AS "demoPayments",
        coalesce(sum(amount) FILTER (WHERE demo AND kind = 'refunds'), 0)::text AS "demoRefunds"
      FROM work
    ), ranked AS (
      SELECT *, row_number() OVER (ORDER BY
        CASE WHEN kind = 'payments' AND "activeHold" IS NOT NULL AND departure > statement_timestamp() THEN 0
             WHEN kind <> 'refunds' AND departure > statement_timestamp()
               AND departure <= statement_timestamp() + interval '48 hours' THEN 1
             ELSE 2 END,
        CASE WHEN kind = 'payments' AND departure > statement_timestamp() THEN "activeHold" END NULLS LAST,
        CASE WHEN kind <> 'refunds' AND departure > statement_timestamp()
             AND departure <= statement_timestamp() + interval '48 hours' THEN departure END NULLS LAST,
        "waitingSince", id) AS position
      FROM work
      WHERE ${filter}::text = 'all' OR kind = ${filter}::text
    )
    SELECT totals.*, demo, "hasTime", id, reference, customer, tour, departure, reason, amount::text, method, "waitingSince", "activeHold"
    FROM totals LEFT JOIN ranked ON position > ${offset}::int AND position <= ${offset + adminPageSize + 1}::int
    ORDER BY position
  `.returnsRow({
    all: "pg/int4@1", payments: "pg/int4@1", refunds: "pg/int4@1",
    demo: { codecId: "pg/bool@1", nullable: true },
    demoPayments: "pg/text@1", demoRefunds: "pg/text@1",
    paymentTotal: "pg/text@1", refundTotal: "pg/text@1",
    hasTime: { codecId: "pg/bool@1", nullable: true },
    id: { codecId: "pg/int4@1", nullable: true },
    reference: nullableText, customer: nullableText, tour: nullableText,
    reason: nullableText, amount: nullableText, method: nullableText,
    departure: nullableTime, waitingSince: nullableTime, activeHold: nullableTime,
  }).build());

  const { all, payments, refunds, paymentTotal, refundTotal, demoPayments, demoRefunds } = result[0];
  const rows = result.flatMap(({ id, reference, customer, tour, departure, hasTime, reason, amount, method, waitingSince, activeHold, demo }) =>
    id === null || !departure || !waitingSince ? [] : [{
      id, reference, customer, tour, departure, hasTime, reason, amount, method, waitingSince, activeHold, demo,
    }]);
  return { rows, totals: { all, payments, refunds, paymentTotal, refundTotal, demoPayments, demoRefunds } };
}
