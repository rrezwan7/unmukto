import Link from "next/link";
import { CheckCircle2, CircleAlert, Eye } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { launchDates } from "@/lib/launch-server";
import { stageOf, stages } from "@/lib/launch";
import { publish } from "./launch-actions";

const link = "font-semibold text-emerald-800 underline underline-offset-4";
export async function LaunchPanel({
  tour,
  photos,
  itinerary,
}: {
  tour: {
    id: number;
    title: string;
    slug: string;
    isActive: boolean;
    publication: string;
    description: string | null;
    updatedAt: string;
  };
  photos: boolean;
  itinerary: boolean;
}) {
  const dates = await launchDates(tour.id);
  const stage = stageOf(tour);
  const add = "/admin/departures/new?tour=" + tour.id;
  const checks = [
    { label: "Tour description", ok: !!tour.description?.trim(), href: "#tour-details" },
    { label: "Cover and photos", ok: photos, href: "#gallery" },
    { label: "Itinerary", ok: itinerary, href: "#itinerary" },
  ];
  const ready = dates.filter((d) => d.ready).length;
  return (
    <section className="space-y-4 rounded-2xl border bg-card p-4 text-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">
          Launch checklist{" "}
          <span
            className={
              "ml-2 rounded-full px-3 py-1 text-xs " +
              (stage === "published"
                ? "bg-emerald-100 text-emerald-900"
                : stage === "coming"
                  ? "bg-amber-100 text-amber-900"
                  : "bg-muted")
            }
          >
            {stages[stage]}
          </span>
        </h2>
        <Link
          href={"/tours/" + encodeURIComponent(tour.slug) + "?preview=1"}
          target="_blank"
          className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 font-medium"
        >
          <Eye size={16} />
          Preview tour
        </Link>
      </div>
      <div className="flex flex-wrap gap-3">
        {checks.map((c) => (
          <a href={c.href} key={c.label} className="inline-flex items-center gap-1.5 hover:underline">
            {c.ok ? (
              <CheckCircle2 size={16} className="text-emerald-700" />
            ) : (
              <CircleAlert size={16} className="text-amber-700" />
            )}
            {c.label}
            {!c.ok && " · Add"}
          </a>
        ))}
      </div>
      <div className="flex flex-wrap justify-between gap-2">
        <b>
          {ready} of {dates.length} upcoming departures ready
        </b>
        {stage !== "archived" && (
          <Link className={link} href={add}>
            + Add departure
          </Link>
        )}
      </div>
      {!dates.length && (
        <p className="rounded-lg bg-muted p-3">Add a departure to set prices, rooms and transport.</p>
      )}
      {dates.map((d) => (
        <details open={!d.ready && dates.length === 1} className="rounded-xl border p-3" key={d.id}>
          <summary className="cursor-pointer font-medium">
            {d.day} · #{d.id} ·{" "}
            {d.ready
              ? d.issues.length
                ? "Ready · Review lodging"
                : "Ready"
              : !d.listed
                ? "Hidden"
                : !d.enabled
                  ? "Bookings closed"
                  : "Setup needed"}
          </summary>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {[
              ["Fares", d.priced, "#pricing"],
              ["Room options", d.rooms, "#rooms"],
              ["Vehicle and seating", d.vehicle, "#departure-vehicles"],
              ...(d.paid ? [["Payments and cancellation", d.policy, "#payments"] as const] : []),
              ...(d.overnight || d.lodging || d.holds
                ? [
                    [
                      "Stays and room allotments" + (d.holds ? "" : " (review)"),
                      d.lodging && d.allotted,
                      "#departure-hotel-stays",
                    ] as const,
                  ]
                : []),
              ["Visible and open", d.listed && d.enabled, ""],
            ].map(([name, ok, anchor]) => (
              <Link
                key={String(name)}
                href={anchor === "#payments" ? "#payments" : d.setup + anchor}
                className="flex items-center gap-2 hover:underline"
              >
                {ok ? (
                  <CheckCircle2 size={16} className="text-emerald-700" />
                ) : (
                  <CircleAlert size={16} className="text-amber-700" />
                )}
                {name}
                {!ok && <span className={link}>Fix now</span>}
              </Link>
            ))}
          </div>
        </details>
      ))}
      <div className="border-t pt-4">
        <ActionForm
          key={tour.updatedAt}
          action={publish.bind(null, tour.id, tour.updatedAt)}
          submit="Save status"
        >
          <label className="flex flex-wrap items-center gap-3 font-medium">
            Publication status
            <select name="stage" defaultValue={stage} className="rounded-lg border p-2">
              {Object.entries(stages).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <p className="text-muted-foreground">
            Published tours need an open, ready departure. Coming soon allows viewing only. Show a future
            departure to list the tour in search. Draft, paused and archived tours are private. Existing
            reservations stay unchanged.
          </p>
        </ActionForm>
      </div>
    </section>
  );
}

export async function LaunchAlerts() {
  const dates = await launchDates();
  const alerts = dates.flatMap((d) => d.issues.map((i) => ({ ...i, title: d.title, day: d.day })));
  if (!alerts.length) return null;
  return (
    <details className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
      <summary className="cursor-pointer font-semibold">
        Tour setup · {alerts.length} {alerts.length === 1 ? "item needs" : "items need"} attention
      </summary>
      <ul className="mt-2 max-h-72 divide-y divide-amber-200 overflow-auto">
        {alerts.map((a, i) => (
          <li key={i}>
            <Link className="flex flex-wrap justify-between gap-2 py-3" href={a.href}>
              <span>
                {a.title} · {a.day}
              </span>
              <span className={link}>{a.label} →</span>
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
