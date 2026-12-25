import "server-only";
import { Temporal } from "temporal-polyfill";
import { db } from "@/prisma/db";
import type { BookingTransaction } from "../reservation-inventory";
import { reportBookings } from "./data";
import { demo } from "./source";
import { forecast, restore, results, snapshot, type Budget } from "./profit";

export function today() {
  return Temporal.Now.plainDateISO("Asia/Dhaka").toString();
}
export function dataSource(source: unknown): "real" | "demo" {
  return demo.sandbox || source === "demo" ? "demo" : "real";
}
export type Source = ReturnType<typeof dataSource>;
const text = "pg/text@1",
  int = "pg/int4@1",
  bool = "pg/bool@1";
type Client = Pick<BookingTransaction, "query">;
export async function departures(id: number, client: Client = db.runtime()) {
  return client.query(
    db.raw.sql`
  SELECT d.id,t.title,(${demo.sandbox}::boolean OR lower(t.slug) LIKE ${demo.tour}) AS demo,
  to_char(d."departureDate" AT TIME ZONE 'Asia/Dhaka','YYYY-MM-DD') AS day,
  to_char(coalesce(d."returnDate",d."departureDate") AT TIME ZONE 'Asia/Dhaka','YYYY-MM-DD') AS finish
  FROM "Departure" d JOIN "Tour" t ON t.id=d."tourId"
  WHERE (${id}::int=0 OR d.id=${id}::int)
  ORDER BY d."departureDate" DESC,d.id DESC
 `
      .returnsRow({ id: int, title: text, demo: bool, day: text, finish: text })
      .build(),
  );
}
export async function ledgers(source: Source, id = 0, client: Client = db.runtime()) {
  const isDemo = source === "demo";
  const trips = await departures(id, client);
  const bookings = await reportBookings(source, id, client);
  const books = await client.query(
    db.raw.sql`
 SELECT "departureId" AS trip,id,revision,coalesce(budget,'') AS budget,coalesce(snapshot,'') AS snapshot,
 coalesce("closedBy",'') AS closer,coalesce(to_char("closedAt" AT TIME ZONE 'Asia/Dhaka','YYYY-MM-DD HH24:MI'),'') AS closed
 FROM "TripLedger" WHERE demo=${isDemo}::boolean AND (${id}::int=0 OR "departureId"=${id}::int)
 `
      .returnsRow({
        trip: int,
        id: int,
        revision: int,
        budget: text,
        snapshot: text,
        closer: text,
        closed: text,
      })
      .build(),
  );
  const costs = await client.query(
    db.raw.sql`
 SELECT e.id,l."departureId" AS trip,e.category,e.description,e.amount::text,e.paid::text,e.vendor,e."spentOn",e."dueOn",e.notes,e.state,e.author,e.receipt IS NOT NULL AS proof
 FROM "TripExpense" e JOIN "TripLedger" l ON e."ledgerId"=l.id
 WHERE l.demo=${isDemo}::boolean AND (${id}::int=0 OR l."departureId"=${id}::int)
 ORDER BY (e.state='pending') DESC,e."spentOn" DESC,e.id DESC
 `
      .returnsRow({
        id: int,
        trip: int,
        category: text,
        description: text,
        amount: text,
        paid: text,
        vendor: text,
        spentOn: text,
        dueOn: text,
        notes: text,
        state: text,
        author: text,
        proof: bool,
      })
      .build(),
  );
  const salesByTrip = Map.groupBy(bookings, (b) => b.trip);
  const booksByTrip = new Map(books.map((b) => [b.trip, b]));
  const costsByTrip = Map.groupBy(costs, (c) => c.trip);
  return trips.flatMap((trip) => {
    const sales = salesByTrip.get(trip.id) ?? [];
    const book = booksByTrip.get(trip.id);
    if (trip.demo !== isDemo && !sales.length && !book) return [];
    const expenses = costsByTrip.get(trip.id) ?? [];
    const live = results(sales, expenses);
    const budget: Budget | undefined = book?.budget ? JSON.parse(book.budget) : undefined;
    return [
      {
        ...trip,
        sales,
        source,
        book,
        budget,
        plan: budget && forecast(budget),
        expenses,
        pending: expenses.filter((c) => c.state === "pending").length,
        totals: book?.snapshot ? restore(book.snapshot) : live,
        changed: !!book?.snapshot && book.snapshot !== snapshot(live),
      },
    ];
  });
}
export type Ledger = Awaited<ReturnType<typeof ledgers>>[number];
export type Expense = Ledger["expenses"][number];
export function ledgerUrl(l: Ledger) {
  return "/admin/departures/" + l.id + "/expenses?source=" + l.source;
}
