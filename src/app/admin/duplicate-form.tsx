import { ActionForm } from "@/components/action-form";
import { Input } from "@/components/ui/input";
import { duplicate } from "./launch-actions";
export function DuplicateForm({
  tourId,
  departureId,
  dates = [],
  title,
  slug,
}: {
  tourId: number;
  departureId?: number;
  dates?: { id: number; day: string }[];
  title?: string;
  slug?: string;
}) {
  const label = departureId ? "Duplicate departure" : "Duplicate tour";
  return (
    <details className="rounded-xl border bg-card p-4 text-sm print:hidden">
      <summary className="cursor-pointer font-semibold">{label}</summary>
      <p className="my-3 text-muted-foreground">
        {departureId
          ? "Copy fares, room options and pickup details to a hidden departure."
          : "Create a private draft with the saved itinerary, photos, guide, payment settings and group discounts."}{" "}
        Assign vehicles and lodging separately. Bookings and payments stay with the original.
      </p>
      <ActionForm
        action={duplicate.bind(null, tourId, departureId ?? null)}
        submit={departureId ? "Create hidden departure" : "Create draft"}
      >
        {!departureId && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              New title
              <Input required name="title" defaultValue={title + " (copy)"} maxLength={180} />
            </label>
            <label>
              New tour URL slug
              <Input required name="slug" defaultValue={slug + "-copy"} maxLength={120} />
            </label>
            {dates.length > 0 && (
              <label className="grid gap-1 sm:col-span-2">
                Copy fares and rooms from
                <select name="source" className="rounded-lg border p-2">
                  {dates.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.day} · #{d.id}
                    </option>
                  ))}
                  <option value="0">Tour only, no departure</option>
                </select>
              </label>
            )}
          </div>
        )}
        {(departureId || dates.length > 0) && (
          <>
            <p>Choose new dates for the copied departure (Bangladesh time).</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label>
                Departure date
                <Input type="date" name="departureDate" required={!!departureId} />
              </label>
              <label>
                Time
                <Input type="time" name="departureTime" />
              </label>
              <label>
                Return date
                <Input type="date" name="returnDate" />
              </label>
              <label>
                Return time
                <Input type="time" name="returnTime" />
              </label>
            </div>
          </>
        )}
      </ActionForm>
    </details>
  );
}
