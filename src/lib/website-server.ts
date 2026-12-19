import "server-only";
import { cache } from "react";
import { db } from "@/prisma/db";
import {
  identifyQuestions,
  parseContent,
  sections,
  type Section,
  type Content,
  type Contact,
  type TextPair,
  type Question,
} from "./website";
import { about, contact, questions } from "./website-defaults";

export const contentReady = cache(async () => {
  const [schema] = await db
    .runtime()
    .query(
      db.raw.sql`SELECT to_regclass('public."WebsiteContent"') IS NOT NULL AS ready`
        .returnsRow({ ready: "pg/bool@1" })
        .build(),
    );
  return schema.ready;
});
export const website = cache(async () => {
  const rows = (await contentReady())
    ? await db.orm.public.WebsiteContent.select("section", "published", "publishedAt").all()
    : [];
  const pages: Partial<Record<Section, { value: Content; date: string | null }>> = {};
  for (const key of sections) {
    const row = rows.find((r) => r.section === key);
    const value = row?.published && parseContent(key, row.published);
    if (value) pages[key] = { value, date: row.publishedAt };
  }
  return {
    pages,
    publishedRows: rows,
    contact: (pages.contact?.value ?? contact) as Contact,
    about: (pages.about?.value ?? about) as TextPair,
    faq: identifyQuestions((pages.faq?.value ?? questions) as Question[]).filter((q) => !q.hidden),
  };
});
