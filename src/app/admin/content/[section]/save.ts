"use server";
import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/prisma/db";
import { parseContent, sections, type Section } from "@/lib/website";
import { revalidatePath } from "next/cache";

export async function saveContent(section: Section, raw: string, revision: number, publish: boolean) {
  await requireAdminPage();
  if (
    !sections.includes(section) ||
    typeof raw !== "string" ||
    typeof publish !== "boolean" ||
    !Number.isSafeInteger(revision)
  )
    return { error: "Invalid edit." };
  const valid = parseContent(section, raw, !publish);
  if (!valid)
    return {
      error:
        section === "contact"
          ? "Use international numbers starting with + and a valid email address."
          : "Check both languages and the length of each field. Complete both translations before publishing.",
    };
  const value = JSON.stringify(valid);
  const saved = await db.transaction(async (tx) => {
    // Serialize even the first edit when there is no row to lock yet.
    await tx.query(
      db.raw.sql`SELECT 1::int AS locked FROM pg_advisory_xact_lock(39017, ${sections.indexOf(section)}::int)`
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
  if (!saved) return { error: "Someone saved this page since you opened it. Copy your changes and reload." };
  revalidatePath("/admin/content", "layout");
  if (publish) revalidatePath("/", "layout");
  return { revision: revision + 1 };
}
