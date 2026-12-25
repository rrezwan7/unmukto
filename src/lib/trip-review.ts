import "server-only";
import { Temporal } from "temporal-polyfill";
import { db } from "@/prisma/db";
import { type BookingTransaction } from "./reservation-inventory";
import { loadBoarding } from "./boarding-server";
import { counts } from "./boarding";
import { ledgers } from "./reports/ledgers";
import { phaseFor, eligibleBookings, completionBlocker } from "./trip-completion";
import { snapshot } from "./reports/profit";
import { demo } from "./reports/source";
import { createHash } from "node:crypto";
const int = "pg/int4@1",
  text = "pg/text@1",
  bool = "pg/bool@1",
  date = "pg/timestamptz-date@1";
type Reader = Pick<BookingTransaction, "query">;

export async function tripStatuses(id = 0, client: Reader = db.runtime()) {
  const rows = await client.query(
    db.raw.sql`
 SELECT d.id,t.title,
 CASE WHEN NOT d."customerVisible" THEN 'Hidden' WHEN d."bookingOpen" THEN 'Booking open' ELSE 'Booking closed' END AS visibility,
 concat_ws(' – ',nullif(d."departureTime",''),to_char(d."returnDate" AT TIME ZONE 'Asia/Dhaka','DD Mon YYYY')||coalesce(' '||d."returnTime",'')) AS schedule,d."departureDate" AS start,coalesce(d."returnDate",d."departureDate") AS finish,
 coalesce(d."returnTime",'') AS "returnTime",
 to_char(d."departureDate" AT TIME ZONE 'Asia/Dhaka','DD Mon YYYY') AS day,
 coalesce(l.id,0) AS revision,coalesce(l.kind,'') AS decision,
 coalesce(l."changedBookings",'[]') AS ids,
 coalesce(l.author,'') AS author,coalesce(to_char(l."createdAt" AT TIME ZONE 'Asia/Dhaka','DD Mon YYYY HH24:MI'),'') AS at,
 coalesce(l.detail,'') AS reason,
 (${demo.sandbox}::boolean OR lower(t.slug) LIKE ${demo.tour}) AS demo,
 b.confirmed,b.completed,b.held,b.pending,
 EXISTS(SELECT FROM "BoardingEvent" e WHERE e."departureId"=d.id) AS attendance,
 EXISTS(SELECT FROM "TripLedger" g JOIN "TripExpense" e ON e."ledgerId"=g.id
 WHERE g."departureId"=d.id AND (e.state='pending' OR (e.state='approved' AND e.amount>e.paid))
 AND g.demo=(${demo.sandbox}::boolean OR lower(t.slug) LIKE ${demo.tour})) AS expenses
 FROM "Departure" d JOIN "Tour" t ON d."tourId"=t.id
 LEFT JOIN LATERAL (SELECT * FROM "TripLog" WHERE "departureId"=d.id AND kind IN ('Completed','Cancelled','Reopened') ORDER BY id DESC LIMIT 1) l ON true
 CROSS JOIN LATERAL (
 SELECT count(*) FILTER (WHERE b.status='CONFIRMED')::int AS confirmed,
 count(*) FILTER (WHERE b.status='COMPLETED')::int AS completed,
 count(*) FILTER (WHERE b.status='PENDING' AND (b."holdExpiresAt" IS NULL OR b."holdExpiresAt">statement_timestamp()))::int AS held,
 count(*) FILTER (WHERE EXISTS(SELECT FROM "Payment" p WHERE p."bookingId"=b.id AND p.status='PENDING'))::int AS pending
 FROM "Booking" b WHERE b."departureId"=d.id
 ) b
 WHERE (${id}::int=0 OR d.id=${id}::int) ORDER BY d."departureDate" DESC,d.id DESC
 `
      .returnsRow({
        id: int,
        title: text,
        visibility: text,
        schedule: text,
        start: date,
        finish: date,
        returnTime: text,
        day: text,
        revision: int,
        decision: text,
        ids: text,
        author: text,
        at: text,
        reason: text,
        demo: bool,
        confirmed: int,
        completed: int,
        held: int,
        pending: int,
        attendance: bool,
        expenses: bool,
      })
      .build(),
  );
  const now = Date.now();
  return rows.map(({ start, finish, returnTime, ...row }) => {
    const phase = phaseFor(
      {
        departureDate: Temporal.Instant.fromEpochMilliseconds(start.getTime()),
        departureTime: null,
        returnDate: Temporal.Instant.fromEpochMilliseconds(finish.getTime()),
        returnTime: returnTime || null,
      },
      row.decision || (!row.confirmed && row.completed ? "Completed" : ""),
      now,
    );
    const terminal = phase === "Completed" || phase === "Cancelled";
    return {
      ...row,
      phase,
      terminal,
      canCancel:
        !terminal && !row.confirmed && !row.completed && !row.held && !row.pending && !row.attendance,
    };
  });
}
export type TripStatus = Awaited<ReturnType<typeof tripStatuses>>[number];

export async function tripReview(id: number, client: Reader = db.runtime()) {
  const [trip] = await tripStatuses(id, client);
  const sheet = await loadBoarding(id, client);
  if (!trip || !sheet) return null;
  const sources = trip.demo ? (["demo"] as const) : (["real", "demo"] as const);
  const accounts = [];
  for (const source of sources) {
    const [ledger] = await ledgers(source, id, client);
    if (!ledger) continue;
    const refs = new Set(ledger.sales.map((b) => b.reference));
    const people = sheet.people.filter((p) => refs.has(p.reference));
    const passengers = ledger.sales
      .filter((b) => ["CONFIRMED", "COMPLETED"].includes(b.status))
      .reduce((n, b) => n + b.guests, 0);
    accounts.push({
      ledger,
      passengers,
      attendance: counts(people),
      absent: people.filter((p) => p.state === "Absent"),
    });
  }
  // A departure may contain only test reservations on a non-demo tour.
  if (accounts.length > 1) {
    const empty = accounts.findIndex(({ ledger }) => !ledger.sales.length && !ledger.book);
    if (empty >= 0) accounts.splice(empty, 1);
  }
  const allSales = accounts.flatMap((a) => a.ledger.sales);
  const eligible = eligibleBookings(allSales, sheet.people);
  const stats = counts(sheet.people);
  const blocked = completionBlocker(trip.phase, stats.total, sheet.closed, sheet.changed);
  const version = createHash("sha256")
    .update(
      JSON.stringify([
        trip.revision,
        trip.phase,
        trip.canCancel,
        sheet.revision,
        blocked,
        eligible,
        accounts.map(({ ledger }) => [ledger.book?.revision, ledger.pending, snapshot(ledger.totals), ledger.changed]),
      ]),
    )
    .digest("hex");
  return { trip, sheet, stats, accounts, eligible, blocked, version };
}
export type Review = NonNullable<Awaited<ReturnType<typeof tripReview>>>;
