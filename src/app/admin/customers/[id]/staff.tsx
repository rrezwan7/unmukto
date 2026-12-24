import {staffNames} from "@/lib/staff";
import { logActivity } from "@/lib/staff";
import { Planner } from "../reminders";
import { revalidatePath } from "next/cache";
import { LockKeyhole } from "lucide-react";
import { ActionForm, type ActionMessage } from "@/components/action-form";
import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/prisma/db";
import type { Customer, Source } from "@/lib/customer-directory";
import { sourceOf, loadCustomers } from "@/lib/customer-directory-server";
import { adminDate } from "../../booking-navigation";
import { box } from "../shared";

async function save(
  source: Source,
  id: string,
  revision: number,
  kind: "labels" | "note",
  _: ActionMessage,
  form: FormData,
): Promise<ActionMessage> {
  "use server";
  const admin = await requireAdminPage("customers");
  const author = admin.actor;
  if (!author || sourceOf(source) !== source || !id || !(await loadCustomers(source, id)).length)
    return { error: "Customer unavailable." };
  const body = String(form.get("body") ?? "").trim();
  if (kind === "note" && (!body || body.length > 1500))
    return { error: "Write a note of up to 1,500 characters." };
  const key = source + ":" + id;
  const saved = await db.transaction(async (tx) => {
    const { CustomerFile, CustomerNote } = tx.orm.public;
    await tx.query(
      db.raw.sql`INSERT INTO "CustomerFile" ("key") VALUES (${key}) ON CONFLICT DO NOTHING RETURNING revision`
        .returnsRow({ revision: "pg/int4@1" })
        .build(),
    );
    if (kind === "note") {
      await CustomerNote.create({ fileKey: key, author, body });
    } else {
      const [current] = await tx.query(
        db.raw.sql`SELECT revision FROM "CustomerFile" WHERE "key"=${key} FOR UPDATE`
          .returnsRow({ revision: "pg/int4@1" })
          .build(),
      );
      if (current?.revision !== revision) return false;
      await CustomerFile.where({ key }).update({
        vip: form.has("vip"),
        followUp: form.has("followUp"),
        revision: revision + 1,
      });
    }
    return true;
  });
  if (!saved) return { error: "Labels changed in another tab. Refresh before saving." };
  await logActivity(admin,"Customers",(kind==="note"?"Added private note":"Updated labels")+" · "+source+":"+id);
  revalidatePath("/admin/customers", "layout");
  return { message: kind === "note" ? "Note added." : "Labels saved." };
}

export async function Staff({ customer: c, source }: { customer: Customer; source: Source }) {
  const authorName=await staffNames();
  const reminders = await db.orm.public.CustomerReminder.where({
    fileKey: source + ":" + c.key,
    completedAt: null,
  })
    .orderBy((r) => r.dueAt.asc())
    .all();
  const notes = await db.orm.public.CustomerNote.where({ fileKey: source + ":" + c.key })
    .orderBy((n) => n.id.desc())
    .all();
  return (
    <aside className={box + " h-fit space-y-5 p-4 text-sm"}>
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <LockKeyhole size={16} />
        Staff only
      </h2>
      <ActionForm
        key={c.revision}
        submit="Save labels"
        action={save.bind(null, source, c.key, c.revision, "labels")}
      >
        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2">
            <input type="checkbox" className="size-4 accent-emerald-800" defaultChecked={c.vip} name="vip" />
            VIP
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              className="size-4 accent-emerald-800"
              defaultChecked={c.followUp}
              name="followUp"
            />
            Follow-up needed
          </label>
        </div>
      </ActionForm>
      <Planner source={source} customer={c.key} rows={reminders} />
      <div className="space-y-3 border-t pt-4">
        <ActionForm
          key={notes[0]?.id ?? 0}
          submit="Add note"
          action={save.bind(null, source, c.key, 0, "note")}
        >
          <label className="block font-semibold">
            Private notes
            <textarea
              className="mt-2 block w-full rounded-lg border p-3 font-normal"
              name="body"
              maxLength={1500}
              rows={3}
              placeholder="Add a travel preference or follow-up…"
              required
            />
          </label>
        </ActionForm>
        <ol className="max-h-[32rem] space-y-3 overflow-auto">
          {notes.map((n) => (
            <li className="rounded-xl bg-[#f4f7f3] p-3" key={n.id}>
              <p className="wrap-anywhere whitespace-pre-wrap">{n.body}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                {adminDate.format(new Date(n.createdAt))} ·{" "}
                {authorName(n.author)}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </aside>
  );
}
