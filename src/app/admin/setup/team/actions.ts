"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/prisma/db";
import { requireAdminPage } from "@/lib/admin-auth";
import { eventData, sandbox } from "@/lib/staff";
import { isRole, ownerGrantError, roleName } from "@/lib/staff-policy";
import type { ActionMessage } from "@/components/action-form";

export async function saveMember(
  id: number,
  revision: number,
  _: ActionMessage,
  form: FormData,
): Promise<ActionMessage> {
  const owner = await requireAdminPage("owner");
  const name = String(form.get("name") ?? "").trim(),
    email = String(form.get("email") ?? "")
      .trim()
      .toLowerCase(),
    role = form.get("role"),
    active = form.has("active");
  if (!name || name.length > 80 || /[\x00-\x1F]/.test(name) || !isRole(role))
    return { error: "Check the name and role." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254)
    return { error: "Enter a valid Google email address." };
  if (role === "owner" && active) {
    const error = ownerGrantError(email, form.get("confirmOwnerEmail"));
    if (error) return { error };
  }
  const ids = role === "coordinator" ? [...new Set(form.getAll("departures").map(Number))] : [];
  if (ids.some((n) => !Number.isInteger(n) || n < 1 || n > 2147483647))
    return { error: "Check the selected departures." };
  try {
    const error = await db.transaction(async (tx) => {
      const { StaffMember, StaffDeparture, StaffEvent, Departure } = tx.orm.public;
      if (id) {
        const [locked] = await tx.query(
          db.raw.sql`SELECT revision FROM "StaffMember" WHERE id=${id} AND demo=${sandbox} FOR UPDATE`
            .returnsRow({ revision: "pg/int4@1" })
            .build(),
        );
        if (locked?.revision !== revision) return "Staff details changed. Refresh before saving.";
      }
      const existing = id ? await StaffMember.where({ id }).first() : null;
      if (existing?.subject && existing.email !== email)
        return "This Google account is linked. Deactivate it and add a new member instead.";
      const other = await StaffMember.where({ email }).first();
      if (other && other.id !== id) return "That email is already on the team.";
      if (
        ids.length &&
        (
          await Departure.where((d) => d.id.in(ids))
            .select("id")
            .all()
        ).length !== ids.length
      )
        return "A departure is no longer available.";
      const values = { name, email, role, active };
      const memberId = id || (await StaffMember.create({ ...values, demo: sandbox })).id;
      if (id) {
        await StaffMember.where({ id }).update({ ...values, revision: revision + 1 });
        const old = await StaffDeparture.where({ memberId }).all();
        for (const r of old)
          if (!ids.includes(r.departureId)) await StaffDeparture.where({ id: r.id }).delete();
        for (const departureId of ids)
          if (!old.some((r) => r.departureId === departureId))
            await StaffDeparture.create({ memberId, departureId });
      } else for (const departureId of ids) await StaffDeparture.create({ memberId, departureId });
      const verb = !existing
        ? "Added"
        : existing.active !== active
          ? active
            ? "Reactivated"
            : "Deactivated"
          : "Updated";
      const details =
        role === "coordinator" ? " · " + (ids.length ? "Departures " + ids.join(", ") : "No departures") : "";
      await StaffEvent.create(eventData(owner, "Team", verb + " " + name + " · " + roleName(role) + details));
      return null;
    });
    if (error) return { error };
  } catch {
    return { error: "Could not save this team member. Check the email and departure selections." };
  }
  revalidatePath("/admin/setup/team");
  return { message: "Staff details saved." };
}
