"use server";
import { logActivity } from "@/lib/staff";
import { revalidatePath } from "next/cache";
import { db } from "@/prisma/db";
import { requireAdminPage } from "@/lib/admin-auth";
import { sourceOf, loadCustomers } from "@/lib/customer-directory-server";
import { reminderTime, templates, type Kind } from "@/lib/follow-ups";
import type { Source } from "@/lib/customer-directory";
import type { ActionMessage } from "@/components/action-form";
import { adminDate } from "../booking-navigation";

type Change =
  { type: "schedule" | "sent" } | { type: "reschedule" | "complete"; id: number; revision: number };
export async function record(
  source: Source,
  key: string,
  change: Change,
  _: ActionMessage,
  form: FormData,
): Promise<ActionMessage> {
  const admin = await requireAdminPage("customers");
  const author = admin.actor;
  if (!author || !key || sourceOf(source) !== source) return { error: "Customer unavailable." };
  const [customer] = await loadCustomers(source, key);
  if (!customer) return { error: "Customer unavailable." };
  const fileKey = source + ":" + key;
  const dueAt = reminderTime(String(form.get("when")));
  const body = String(form.get("topic") ?? "").trim();
  const action = change.type;
  if ((action === "schedule" || action === "reschedule") && !dueAt)
    return { error: "Choose a future date and time in Bangladesh." };
  if (action === "schedule" && (!body || body.length > 300 || body.includes("\0")))
    return { error: "Write a reminder of up to 300 characters." };
  const kind = String(form.get("kind")) as Kind;
  const bookingId = Number(form.get("booking")) || null;
  const booking = customer.bookings.find((b) => b.id === bookingId);
  if (
    action === "sent" &&
    (!Object.hasOwn(templates, kind) ||
      !form.has("confirmed") ||
      (bookingId && !booking) ||
      (kind !== "custom" && booking?.status !== "CONFIRMED") ||
      (kind === "balance" && !booking?.outstanding))
  )
    return { error: "Check the booking and confirm you sent the message." };
  const ok = await db.transaction(async (tx) => {
    await tx.query(
      db.raw
        .sql`INSERT INTO "CustomerFile" ("key") VALUES (${fileKey}) ON CONFLICT DO NOTHING RETURNING revision`
        .returnsRow({ revision: "pg/int4@1" })
        .build(),
    );
    let summary = "";
    if (action === "sent") {
      summary =
        (source === "demo" ? "Demo · " : "") +
        templates[kind] +
        " marked as sent · " +
        (form.get("lang") === "en" ? "English" : "Bangla");
    } else if (action === "schedule" && dueAt) {
      await tx.orm.public.CustomerReminder.create({ fileKey, body, dueAt });
      summary = "Scheduled for " + adminDate.format(new Date(dueAt)) + " · " + body;
    } else if (change.type === "reschedule" || change.type === "complete") {
      const [row] = await tx.query(
        db.raw.sql`UPDATE "CustomerReminder" SET revision=revision+1,
 "completedAt"=CASE WHEN ${action === "complete"}::boolean THEN now() ELSE NULL END,
 "dueAt"=coalesce(nullif(${action === "reschedule" ? (dueAt ?? "") : ""},'')::timestamptz,"dueAt")
 WHERE id=${change.id} AND "fileKey"=${fileKey} AND revision=${change.revision} AND "completedAt" IS NULL RETURNING body`
          .returnsRow({ body: "pg/text@1" })
          .build(),
      );
      if (!row) return false;
      summary =
        (action === "complete" ? "Completed" : "Rescheduled for " + adminDate.format(new Date(dueAt!))) +
        " · " +
        row.body;
    } else return false;
    await tx.orm.public.ContactEvent.create({
      fileKey,
      author,
      summary,
      bookingId: action === "sent" ? bookingId : null,
    });
    return true;
  });
  if (!ok) return { error: "This reminder changed. Refresh to check its status." };
  await logActivity(admin,"Customers",("Follow-up · "+action)+" · "+source+":"+key);
  revalidatePath("/admin/customers", "layout");
  return { message: action === "sent" ? "Added to communication history." : "Reminder updated." };
}
