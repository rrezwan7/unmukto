import { logActivity } from "@/lib/staff";
import { revalidatePath } from "next/cache";
import { requireAdminPage } from "@/lib/admin-auth";
import { bookingSettingsId, guestBookingIsEnabled } from "@/lib/booking-settings";
import { db } from "@/prisma/db";
import { ActionForm, type ActionMessage } from "@/components/action-form";

async function saveSettings(_: ActionMessage, form: FormData) {
  "use server";
  const actor = await requireAdminPage("owner");

  const guestBookingEnabled = form.get("guestBookingEnabled") === "on";
  try {
    await db.orm.public.BookingSettings.upsert({
      conflictOn: { id: bookingSettingsId },
      create: { id: bookingSettingsId, guestBookingEnabled },
      update: { guestBookingEnabled },
    });
    await logActivity(actor, "Settings", "Updated booking settings");
    revalidatePath("/admin/booking-settings");
    return { message: "Settings saved" };
  } catch {
    return { error: "Unable to save settings. Try again." };
  }
}

export default async function BookingSettingsPage() {
  await requireAdminPage("owner");
  const enabled = await guestBookingIsEnabled();

  return (
    <main className="mx-auto max-w-6xl space-y-5 px-6 py-8">
      <h1 className="text-2xl font-semibold">Booking settings</h1>
      <div className="max-w-lg rounded-lg border bg-card p-5">
        <ActionForm action={saveSettings} submit="Save settings">
          <label className="flex items-center gap-3 font-medium">
            <input name="guestBookingEnabled" type="checkbox" defaultChecked={enabled} className="size-4" />
            Allow guest booking
          </label>
          <p className="text-sm text-muted-foreground">
            When enabled, travelers can submit a reservation without an account. Pending reservations hold
            transport seats for up to 15 minutes.
          </p>
          <p className="text-sm text-muted-foreground" role="status">
            Guest booking is {enabled ? "enabled" : "disabled"}.
          </p>
        </ActionForm>
      </div>
    </main>
  );
}
