import Link from "next/link";
import { tripStatuses } from "@/lib/trip-review";
import type { Phase } from "@/lib/trip-completion";
import { adminLink } from "./booking-navigation";

export function PhaseBadge({ phase }: { phase: Phase }) {
  const colors: Record<Phase, string> = {
    Upcoming: "bg-emerald-50 text-emerald-800",
    "In progress": "bg-blue-50 text-blue-800",
    "Awaiting completion": "bg-amber-50 text-amber-900",
    Completed: "bg-emerald-100 text-emerald-900",
    Cancelled: "bg-muted text-muted-foreground",
  };
  return (
    <span
      className={
        "inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold " + colors[phase]
      }
    >
      {phase}
    </span>
  );
}
export async function TripAlerts() {
  const rows = await tripStatuses();
  const tasks = [
    {
      label: "Awaiting completion",
      filter: "review",
      items: rows.filter((r) => r.phase === "Awaiting completion" && (r.confirmed || r.attendance)),
    },
    {
      label: "In progress",
      filter: "active",
      items: rows.filter((r) => r.phase === "In progress" && r.confirmed),
    },
    { label: "Unresolved expenses", filter: "expenses", items: rows.filter((r) => r.expenses) },
  ].filter((t) => t.items.length);
  if (!tasks.length) return null;
  return (
    <nav aria-label="Departure actions" className="flex flex-wrap gap-2">
      {tasks.map((t) => (
        <Link
          key={t.filter}
          className={adminLink + " gap-2 bg-card"}
          href={
            t.items.length === 1
              ? "/admin/departures/" + t.items[0].id + "/review"
              : "/admin/departures?show=" + t.filter
          }
        >
          <strong className="text-emerald-800">{t.items.length}</strong>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
