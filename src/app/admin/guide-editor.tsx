import { parseBrief } from "@/lib/follow-ups";
import {logActivity} from "@/lib/staff";
import { revalidatePath } from "next/cache";
import { ActionForm, type ActionMessage } from "@/components/action-form";
import { db } from "@/prisma/db";
import { requireAdminPage } from "@/lib/admin-auth";
import { guideAvailable } from "@/lib/trip-content-server";
import { parseGuide, type Guide } from "@/lib/trip-content";
import { lockTour } from "@/lib/tour-editor";
import { lockDeparture } from "@/lib/reservation-inventory";

async function save(
  id: number,
  departure: boolean,
  _previous: ActionMessage,
  form: FormData,
): Promise<ActionMessage> {
  "use server";
  const user=await requireAdminPage(departure?"trip":"manage",id);
  const { fields, error } = parseGuide(form);
  if (!fields) return { error };
  const brief = parseBrief(form);
  if (departure && !brief.fields) return { error: brief.error };
  const saved = await db.transaction(async (tx) => {
    if (departure) {
      if (!(await lockDeparture(tx, id))) return false;
      if (brief.fields)
        await tx.orm.public.DepartureBrief.upsert({
          conflictOn: { departureId: id },
          create: { departureId: id, ...brief.fields },
          update: brief.fields,
        });
      const override = { pickup: fields.pickup, reportingTime: fields.reportingTime };
      await tx.orm.public.DeparturePickup.upsert({
        conflictOn: { departureId: id },
        create: { departureId: id, ...override },
        update: override,
      });
    } else {
      if (!(await lockTour(tx, id))) return false;
      const details: Partial<Guide> = { ...fields };
      delete details.gallery;
      await tx.orm.public.TourGuide.upsert({
        conflictOn: { tourId: id },
        create: { tourId: id, ...details },
        update: details,
      });
    }
    return true;
  });
  if (!saved) return { error: "This record is no longer available." };
  await logActivity(user,"Tours",(departure?"Updated departure instructions #":"Edited tour information #")+id);
  revalidatePath(departure ? `/admin/departures/${id}` : `/admin/tours/${id}`);
  revalidatePath("/tours/[slug]", "page");
  return { message: departure ? "Departure information saved." : "Tour information saved." };
}

export async function GuideEditor({ id, departure = false }: { id: number; departure?: boolean }) {
  if (!(await guideAvailable())) return null;
  const info: Partial<Guide> =
    (departure
      ? await db.orm.public.DeparturePickup.where({ departureId: id }).first()
      : await db.orm.public.TourGuide.where({ tourId: id }).first()) ?? {};
  const brief = departure ? await db.orm.public.DepartureBrief.where({ departureId: id }).first() : null;
  const field = (name: keyof Guide, label: string, hint?: string) => (
    <label className="block text-sm font-medium">
      {label}
      {hint && <span className="block text-muted-foreground font-normal">{hint}</span>}
      {name === "reportingTime" ? (
        <input
          type="time"
          className="mt-1 block rounded-lg border p-2"
          name={name}
          defaultValue={info[name] ?? ""}
        />
      ) : (
        <textarea
          name={name}
          className="mt-1 block w-full rounded-lg border p-3 font-normal"
          maxLength={name === "pickup" ? 500 : 6000}
          rows={name === "pickup" ? 2 : 4}
          defaultValue={info[name] ?? ""}
        />
      )}
    </label>
  );
  const pickup = (
    <>
      {field("pickup", "Pickup location and instructions")}
      {field("reportingTime", "Reporting time (Bangladesh)")}
    </>
  );
  const section = (label: string, children: React.ReactNode) => (
    <details className="rounded-xl border p-3">
      <summary className="cursor-pointer font-medium">{label}</summary>
      <div className="mt-3 space-y-3">{children}</div>
    </details>
  );
  return (
    <section className="rounded-xl border bg-white p-5 space-y-3">
      <h2 className="font-semibold text-lg">
        {departure ? "Departure information" : "Public tour information"}
      </h2>
      <p className="text-sm text-muted-foreground">
        {departure
          ? "Leave pickup or time blank to use the tour default."
          : "Optional. Blank sections stay hidden. Content appears as written in both languages."}
      </p>
      <ActionForm
        action={save.bind(null, id, departure)}
        submit={departure ? "Save departure information" : "Save tour information"}
      >
        {departure ? (
          <>
            {pickup}
            {section(
              "Traveller instructions",
              <>
                <p className="text-sm text-muted-foreground">
                  Shown on My Trips and vouchers for confirmed travellers. Enter details as they should appear
                  in both languages.
                </p>
                {(
                  [
                    ["mapUrl", "Google Maps link"],
                    ["coordinator", "Coordinator name"],
                    ["phone", "Coordinator phone"],
                    ["packing", "What to bring"],
                    ["instructions", "Special instructions"],
                  ] as const
                ).map(([name, label]) => (
                  <label key={name} className="block text-sm font-medium">
                    {label}
                    <textarea
                      rows={name === "packing" || name === "instructions" ? 3 : 1}
                      name={name}
                      className="mt-1 block w-full rounded-lg border p-2 font-normal"
                      maxLength={name === "coordinator" ? 80 : 1000}
                      defaultValue={brief?.[name] ?? ""}
                    />
                  </label>
                ))}
              </>,
            )}
          </>
        ) : (
          <>
            {section(
              "Package details",
              <>
                {field("inclusions", "Included", "One item per line")}
                {field("exclusions", "Not included", "One item per line")}
                {field("accommodation", "Accommodation")}
              </>,
            )}
            {section("Travel information", pickup)}
            {section(
              "Additional information",
              <>
                {field("notes", "Important notes and packing list")}
                {field(
                  "faq",
                  "Frequently asked questions",
                  "One per line, e.g. What should I bring? | Walking shoes",
                )}
              </>,
            )}
          </>
        )}
      </ActionForm>
    </section>
  );
}
