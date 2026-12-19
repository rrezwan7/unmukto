"use server";
import { getCustomerSession } from "@/customer-auth";
import { db } from "@/prisma/db";
import { tourIds } from "@/lib/saved-tours";

// The expected owner prevents an old tab from writing to a different signed-in account.
export async function updateSaved(owner: number, add: number[], remove?: number) {
  const session = await getCustomerSession();
  if (
    !session ||
    session.customerAccountId !== owner ||
    !Array.isArray(add) ||
    add.length > 200 ||
    tourIds(add).length !== add.length ||
    (remove !== undefined && (!tourIds([remove]).length || add.length))
  )
    return null;
  const customerAccountId = session.customerAccountId;
  return db.transaction(async (tx) => {
    const saved = tx.orm.public.SavedTour;
    if (remove !== undefined) await saved.where({ customerAccountId, tourId: remove }).delete();
    if (add.length) {
      // Merge oldest first. Duplicate visits, tabs and retried imports keep the original save.
      await tx.query(
        db.raw.sql`
 INSERT INTO "SavedTour" ("customerAccountId","tourId")
 SELECT ${customerAccountId}::int,t.id FROM jsonb_array_elements_text(${JSON.stringify(add)}::jsonb)
 WITH ORDINALITY AS ids(value,ord) JOIN "Tour" t ON t.id=ids.value::int
 WHERE t."isActive" AND EXISTS (SELECT 1 FROM "Departure" d WHERE d."tourId"=t.id
 AND d."customerVisible" AND d."departureDate">statement_timestamp())
 ORDER BY ids.ord DESC ON CONFLICT ("customerAccountId","tourId") DO NOTHING RETURNING id
 `
          .returnsRow({ id: "pg/int4@1" })
          .build(),
      );
    }
    const rows = await saved
      .where({ customerAccountId })
      .orderBy((r) => r.id.desc())
      .select("tourId")
      .all();
    return rows.map((row) => row.tourId);
  });
}
