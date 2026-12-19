import "server-only";
import { db } from "@/prisma/db";
import { areas, type Area } from "./homepage";
import { sections, type Section } from "./website";
export async function saveWebsite(section: Section | Area, value: string, revision: number, publish: boolean) {
  const lock = [...sections, ...areas].indexOf(section);
  return db.transaction(async (tx) => {
    // Serialize even the first edit when there is no row to lock yet.
    await tx.query(
      db.raw.sql`SELECT 1::int AS locked FROM pg_advisory_xact_lock(39017, ${lock}::int)`
        .returnsRow({ locked: "pg/int4@1" })
        .build(),
    );
    const row = await tx.orm.public.WebsiteContent.where({ section }).first();
    if ((row?.revision ?? 0) !== revision) return false;
    const fields = publish
      ? { revision: revision + 1, draft: null, published: value, publishedAt: new Date().toISOString() }
      : { revision: revision + 1, draft: value };
    await tx.orm.public.WebsiteContent.upsert({
      conflictOn: { section },
      create: { section, ...fields },
      update: fields,
    });
    return true;
  });
}
