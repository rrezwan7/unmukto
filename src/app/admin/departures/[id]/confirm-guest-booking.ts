"use server";

import {logActivity} from "@/lib/staff";
import { revalidatePath } from "next/cache";
import { requireAdminPage } from "@/lib/admin-auth";
import { bookingIdIsValid } from "@/lib/departure-booking-quote";
import { confirmGuestBookingManually, type ManualConfirmation } from "@/lib/manual-booking-confirmation";

export async function confirmGuestBooking(
  departureId: number,
  bookingId: number,
  _previous: ManualConfirmation | null,
  form: FormData,
): Promise<ManualConfirmation> {
  const session = await requireAdminPage("customers");
  if (!session.actor || !bookingIdIsValid(departureId) || !bookingIdIsValid(bookingId)) {
    return { error: "Unable to verify the booking or admin account." };
  }

  const result = await confirmGuestBookingManually({ departureId, bookingId, adminGithubId: session.actor, freeOnly:session.role==="booking", form });
  if ("confirmed" in result) {
    await logActivity(session,"Bookings","Confirmed booking #"+bookingId);
    revalidatePath(`/admin/departures/${departureId}`);
    revalidatePath(`/admin/bookings/${bookingId}`);
    revalidatePath("/admin/bookings");
    revalidatePath("/admin");
  }
  return result;
}
