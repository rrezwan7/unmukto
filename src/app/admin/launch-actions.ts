"use server";
import { redirect } from "next/navigation";
import {logActivity} from "@/lib/staff";
import { revalidatePath } from "next/cache";
import { Temporal } from "temporal-polyfill";
import { db } from "@/prisma/db";
import { requireAdminPage } from "@/lib/admin-auth";
import { lockDeparture } from "@/lib/reservation-inventory";
import { lockTour, isDatabaseId } from "@/lib/tour-editor";
import { stageOf, stages, visible, type Stage } from "@/lib/launch";
import { launchDates } from "@/lib/launch-server";
import { parseDepartureSchedule } from "@/lib/departure-schedule";
import type { ActionMessage } from "@/components/action-form";

export async function publish(id: number, version: string, _: ActionMessage, form: FormData) {
  const actor=await requireAdminPage();
  const stage = String(form.get("stage")) as Stage;
  if (!Object.hasOwn(stages, stage)) return { error: "Choose a status." };
  const error = await db.transaction(async (tx) => {
    await lockTour(tx, id);
    const tour = await tx.orm.public.Tour.where({ id }).first();
    if (!tour || tour.updatedAt !== version) return "Tour changed. Refresh before changing its status.";
    if (stage === "published") {
      const dates = await launchDates(id, tx);
      if (!dates.some((d) => d.ready))
        return "Prepare at least one visible, open departure and complete its required setup first.";
      if (dates.some((d) => d.listed && d.enabled && !d.ready))
        return "Finish setup or close bookings on the incomplete departures first.";
    }
    await tx.orm.public.Tour.where({ id }).update({ publication: stage, isActive: visible(stage) });
  });
  if (error) return { error };
  await logActivity(actor,"Tours","Changed tour #"+id+" to "+stage);
  revalidatePath("/", "layout");
  return { message: "Status updated." };
}

export async function duplicate(
  tourId: number,
  departureOnly: number | null,
  _: ActionMessage,
  form: FormData,
): Promise<ActionMessage> {
  const actor=await requireAdminPage();
  const sourceId = departureOnly ?? Number(form.get("source"));
  const title = String(form.get("title") ?? "").trim();
  const slug = String(form.get("slug") ?? "")
    .trim()
    .toLowerCase();
  if (
    !departureOnly &&
    (!title || title.length > 180 || !/^([a-z0-9]+-)*[a-z0-9]+$/.test(slug) || slug.length > 120)
  )
    return { error: "Enter a title and a unique URL using lowercase letters, numbers and hyphens." };
  if (sourceId !== 0 && !isDatabaseId(sourceId)) return { error: "Select a valid departure." };
  const parsed = parseDepartureSchedule(Object.fromEntries(form));
  if (
    sourceId &&
    (parsed.error ||
      !parsed.schedule ||
      Temporal.Instant.compare(parsed.schedule.departureDate, Temporal.Now.instant()) <= 0)
  )
    return { error: parsed.error || "Choose a future departure date and time." };
  let target: string;
  try {
    const result = await db.transaction(async (tx) => {
      const o = tx.orm.public;
      if (sourceId && !(await lockDeparture(tx, sourceId))) return null;
      if (!(await lockTour(tx, tourId))) return null;
      const tour = await o.Tour.where({ id: tourId }).first();
      if (!tour) return null;
      if (departureOnly && stageOf(tour) === "archived")
        return { error: "Restore the archived tour before adding departures." };
      const source = sourceId ? await o.Departure.where({ id: sourceId, tourId }).first() : null;
      if (sourceId && !source) return null;
      let id = tourId;
      if (!departureOnly) {
        if (tour.slug.startsWith("demo-") !== slug.startsWith("demo-"))
          return { error: "Keep the demo- prefix for demo tours only." };
        if (await o.Tour.where({ slug }).first()) return { error: "That tour URL is already taken." };
        const copy = await o.Tour.create({
          title,
          slug,
          description: tour.description,
          coverImage: tour.coverImage,
          publication: "draft",
          isActive: false,
          usePaymentDefaults: tour.usePaymentDefaults,
        });
        id = copy.id;
        const guide = await o.TourGuide.where({ tourId }).first();
        if (guide) await o.TourGuide.create({ ...guide, tourId: id });
        const policy = await o.TourPaymentPolicy.where({ tourId }).first();
        if (policy) await o.TourPaymentPolicy.create({ ...policy, tourId: id });
        const offer = await o.GroupOffer.where({ tourId }).first();
        if (offer) await o.GroupOffer.create({ tourId: id, settings: offer.settings, revision: 1 });
        const days = await o.Itinerary.where({ tourId })
          .include("destinations", (s) => s.orderBy((d) => d.displayOrder.asc()))
          .all();
        for (const day of days) {
          const next = await o.Itinerary.create({
            tourId: id,
            title: day.title,
            description: day.description,
            dayNumber: day.dayNumber,
          });
          for (const { name, description, displayOrder, arrivalTime, departureTime } of day.destinations)
            await o.Destination.create({
              itineraryId: next.id,
              name,
              description,
              displayOrder,
              arrivalTime,
              departureTime,
            });
        }
      }
      if (source && parsed.schedule) {
        if (
          departureOnly &&
          (await o.Departure.where({ tourId, departureDate: parsed.schedule.departureDate }).first())
        )
          return { error: "This tour already departs at that time." };
        const copy = await o.Departure.create({
          tourId: id,
          ...parsed.schedule,
          customerVisible: false,
          bookingOpen: false,
        });
        const departureId = copy.id;
        const price = await o.DeparturePricing.where({ departureId: sourceId }).first();
        if (price)
          await o.DeparturePricing.create({
            departureId,
            adultFare: price.adultFare,
            childFare: price.childFare,
            childFeeEnabled: price.childFeeEnabled,
          });
        const rooms = await o.DepartureRoomOption.where({ departureId: sourceId }).all();
        for (const {
          roomType,
          surcharge,
          maxAdults,
          maxChildren,
          maxOccupants,
          description,
          isAvailable,
          displayOrder,
        } of rooms)
          await o.DepartureRoomOption.create({
            departureId,
            roomType,
            surcharge,
            maxAdults,
            maxChildren,
            maxOccupants,
            description,
            isAvailable,
            displayOrder,
          });
        const pickup = await o.DeparturePickup.where({ departureId: sourceId }).first();
        if (pickup) await o.DeparturePickup.create({ ...pickup, departureId });
        if (departureOnly) return { path: "/admin/departures/" + departureId + "?tab=setup" };
      }
      return { path: "/admin/tours/" + id };
    });
    if (!result?.path) return { error: result?.error ?? "The source changed. Refresh and try again." };
    target = result.path;
  } catch {
    return { error: "Could not create a copy. Check the URL and schedule and try again." };
  }
  await logActivity(actor,"Tours","Duplicated from tour #"+tourId);
  revalidatePath("/admin", "layout");
  redirect(target);
}
