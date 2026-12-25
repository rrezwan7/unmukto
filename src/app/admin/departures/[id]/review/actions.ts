"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/prisma/db";
import { requireAdminPage } from "@/lib/admin-auth";
import { isDatabaseId } from "@/lib/tour-editor";
import { lockDeparture } from "@/lib/reservation-inventory";
import { eventData } from "@/lib/staff";
import { noteTopics } from "@/lib/trip-completion";
import { tripReview } from "@/lib/trip-review";
import type { ActionMessage } from "@/components/action-form";

export async function addNote(id: number, _: ActionMessage, f: FormData): Promise<ActionMessage> {
  const user = await requireAdminPage("trip", id);
  const kind = String(f.get("topic")),
    detail = String(f.get("detail") ?? "").trim();
  if (!isDatabaseId(id) || !noteTopics.some((t) => t === kind) || !detail || detail.length > 1200)
    return { error: "Choose a topic and write a note of up to 1,200 characters." };
  await db.transaction(async (tx) => {
    await tx.orm.public.TripLog.create({ departureId: id, author: user.name, kind, detail });
    await tx.orm.public.StaffEvent.create(
      eventData(user, "Trip review", "Departure #" + id + " · Added private note · " + kind),
    );
  });
  revalidatePath("/admin/departures/" + id + "/review");
  return { message: "Private note added" };
}

export async function decide(
  id: number,
  kind: "Completed" | "Cancelled" | "Reopened",
  version: string,
  _: ActionMessage,
  f: FormData,
): Promise<ActionMessage> {
  const user = await requireAdminPage(kind === "Reopened" ? "owner" : "manage");
  const detail = String(f.get("reason") ?? "").trim();
  if (
    !isDatabaseId(id) ||
    !["Completed", "Cancelled", "Reopened"].includes(kind) ||
    f.get("confirm") !== "on"
  )
    return { error: "Please confirm the change first." };
  if (kind !== "Completed" && (!detail || detail.length > 300))
    return { error: "Give a reason in 300 characters or fewer." };
  const result = await db.transaction(async (tx) => {
    if (!(await lockDeparture(tx, id))) return { error: "Departure unavailable." };
    const review = await tripReview(id, tx);
    if (!review || review.version !== version)
      return { error: "The trip changed. Refresh to review the latest totals." };
    const { trip, eligible, blocked } = review;
    if (kind === "Completed" && blocked) return { error: blocked };
    if (kind === "Cancelled" && !trip.canCancel)
      return { error: "Resolve active reservations, attendance and pending payments before cancelling." };
    if (kind === "Reopened" && (!trip.terminal || !trip.revision))
      return { error: "This trip cannot be reopened." };
    const ids: number[] = kind === "Completed" ? eligible : kind === "Reopened" ? JSON.parse(trip.ids) : [];
    if (ids.length) {
      const from = kind === "Completed" ? "CONFIRMED" : "COMPLETED",
        to = kind === "Completed" ? "COMPLETED" : "CONFIRMED";
      const changed = await tx.query(
        db.raw.sql`
 UPDATE "Booking" SET status=${to},"updatedAt"=clock_timestamp()
 WHERE "departureId"=${id}::int AND status=${from}
 AND id IN (SELECT jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb)::int) RETURNING id
 `
          .returnsRow({ id: "pg/int4@1" })
          .build(),
      );
      if (changed.length !== ids.length) throw Error("Booking status conflict");
    }
    // Reopening operations never republishes a departure or reopens financial accounts.
    await tx.orm.public.Departure.where({ id }).update({ bookingOpen: false, customerVisible: false });
    await tx.orm.public.TripLog.create({
      departureId: id,
      kind,
      author: user.name,
      detail,
      changedBookings: JSON.stringify(ids),
    });
    await tx.orm.public.StaffEvent.create(
      eventData(
        user,
        "Trip review",
        "Departure #" + id + " · " + kind + " · " + ids.length + " bookings updated",
      ),
    );
    return { message: "Departure " + kind.toLowerCase() };
  });
  if (!result.error) revalidatePath("/", "layout");
  return result;
}
