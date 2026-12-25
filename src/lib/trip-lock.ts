import "server-only";
import { db } from "@/prisma/db";
import type { BookingTransaction } from "./reservation-inventory";

export async function tripLocked(id: number, client: Pick<BookingTransaction, "query"> = db.runtime()) {
  const [row] = await client.query(
    db.raw.sql`
 SELECT coalesce((SELECT kind FROM "TripLog" WHERE "departureId"=${id}::int AND kind IN ('Completed','Cancelled','Reopened') ORDER BY id DESC LIMIT 1),
   CASE WHEN count(*) FILTER (WHERE status='COMPLETED')>0 AND count(*) FILTER (WHERE status='CONFIRMED')=0 THEN 'Completed' ELSE '' END) AS kind
 FROM "Booking" WHERE "departureId"=${id}::int
 `
      .returnsRow({ kind: "pg/text@1" })
      .build(),
  );
  return row?.kind === "Completed" || row?.kind === "Cancelled";
}
