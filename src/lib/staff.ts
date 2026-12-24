import "server-only";
import { cache } from "react";
import { db } from "@/prisma/db";
import { isRole, type Category, type Operator } from "./staff-policy";
export const sandbox = process.env.UNMUKTO_DEMO === "true";
export const owners = () => [
  ...new Set(
    (process.env.ADMIN_GITHUB_IDS ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => /^[1-9]\d*$/.test(s)),
  ),
];
export function owner(id: string, name?: string | null): Operator {
  return { actor: id, name: name || "GitHub #" + id, role: "owner", departures: [] };
}
export function eventData(user: Operator, category: Category, summary: string) {
  return { actor: user.actor, name: user.name, category, summary, demo: sandbox };
}
export async function logActivity(user: Operator, category: Category, summary: string) {
  try {
    await db.orm.public.StaffEvent.create(eventData(user, category, summary));
  } catch {
    console.error("Unable to record staff activity", category);
  }
}
export async function staffLogin(email: string, subject: string) {
  if (sandbox) return null;
  return db.transaction(async (tx) => {
    const [row] = await tx.query(
      db.raw.sql`UPDATE "StaffMember" SET "subject"=${subject},"lastLogin"=now()
 WHERE "email"=${email} AND active AND NOT demo AND (subject IS NULL OR subject=${subject})
 RETURNING id,name,role,revision`
        .returnsRow({ id: "pg/int4@1", name: "pg/text@1", role: "pg/text@1", revision: "pg/int4@1" })
        .build(),
    );
    if (!row || !isRole(row.role)) return null;
    await tx.orm.public.StaffEvent.create(
      eventData(
        { actor: "staff:" + row.id, name: row.name, role: row.role, departures: [] },
        "Sign-in",
        "Signed in with Google",
      ),
    );
    return row.revision;
  });
}
export const staffNames = cache(async () => {
  const members = await db.orm.public.StaffMember.where({ demo: sandbox }).select("id", "name").all();
  const map = new Map(members.map((m) => ["staff:" + m.id, m.name]));
  for (const id of owners()) {
    const last = await db.orm.public.StaffEvent.where({ actor: id, category: "Sign-in", demo: sandbox })
      .orderBy((e) => e.id.desc())
      .first();
    if (last) map.set(id, last.name);
  }
  return (actor: string) =>
    actor === "demo"
      ? "Demo staff"
      : (map.get(actor) ?? (actor.startsWith("staff:") ? "Former staff" : "GitHub #" + actor));
});
