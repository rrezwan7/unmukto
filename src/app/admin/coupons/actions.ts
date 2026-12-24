"use server";
import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/prisma/db";
import { codeSchema, couponSchema, groupSchema } from "@/lib/discounts";
import { lockCoupon } from "@/lib/offers-server";
import {logActivity} from "@/lib/staff";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const revision = z.number().int().nonnegative();
const edit = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("coupon"),
    code: codeSchema,
    settings: couponSchema,
    revision,
    archive: z.boolean(),
  }),
  z.object({
    type: z.literal("group"),
    tourId: z.number().int().positive().max(2147483647),
    settings: groupSchema,
    revision,
  }),
]);

export async function saveOffer(input: z.input<typeof edit>) {
  const actor=await requireAdminPage();
  const parsed = edit.safeParse(input);
  if (!parsed.success) return parsed.error.issues[0].message;
  const item = parsed.data;
  const conflict = "Already saved or changed in another tab. Refresh and try again.";
  const error = await db.transaction(async (tx) => {
    const { Coupon, GroupOffer, Tour } = tx.orm.public;
    const data = { settings: JSON.stringify(item.settings), revision: item.revision + 1 };
    if (item.type === "group") {
      const tourId = item.tourId;
      const tours = await tx.query(
        db.raw.sql`SELECT id FROM "Tour" WHERE id=${tourId}::int FOR UPDATE`
          .returnsRow({ id: "pg/int4@1" })
          .build(),
      );
      if (!tours.length) return "Tour no longer available.";
      const current = await GroupOffer.where({ tourId }).first();
      if ((current?.revision ?? 0) !== item.revision) return conflict;
      if (current) await GroupOffer.where({ tourId }).update(data);
      else await GroupOffer.create({ tourId, ...data });
    } else {
      const code = item.code;
      if (!item.revision)
        await tx.query(
          db.raw.sql`SELECT 1::int AS locked FROM pg_advisory_xact_lock(39019,0)`
            .returnsRow({ locked: "pg/int4@1" })
            .build(),
        );
      await lockCoupon(tx, code);
      const current = await Coupon.where({ code }).first();
      if (current?.archived || (current?.revision ?? 0) !== item.revision || (!current && item.archive))
        return conflict;
      if (item.settings.tours.length) {
        const tours = await Tour.where((t) => t.id.in(item.settings.tours))
          .select("id")
          .all();
        if (tours.length !== item.settings.tours.length) return "Check the selected tours.";
      }
      if (current) await Coupon.where({ code }).update({ ...data, archived: item.archive });
      else await Coupon.create({ code, ...data });
    }
  });
  if (!error) await logActivity(actor,"Tours","Updated a discount or coupon");
  if (!error) revalidatePath("/", "layout");
  return error ?? "";
}
