import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-auth";
import { tripStatuses } from "@/lib/trip-review";
import { PhaseBadge } from "../trip-phase";
import { adminLink } from "../booking-navigation";
import { pageClass, box, primary } from "../customers/shared";

export default async function DeparturesPage({ searchParams }: PageProps<"/admin/departures">) {
  await requireAdminPage();
  const { show } = await searchParams;
  const trips = await tripStatuses();
  const filters = [
    { key: "all", name: "All", items: trips },
    { key: "upcoming", name: "Upcoming", items: trips.filter((t) => t.phase === "Upcoming") },
    {
      key: "active",
      name: "In progress",
      items: trips.filter((t) => t.phase === "In progress" && t.confirmed),
    },
    {
      key: "review",
      name: "Awaiting completion",
      items: trips.filter((t) => t.phase === "Awaiting completion" && (t.confirmed || t.attendance)),
    },
    { key: "expenses", name: "Unresolved expenses", items: trips.filter((t) => t.expenses) },
    { key: "history", name: "History", items: trips.filter((t) => t.terminal) },
  ];
  const selected = filters.find((f) => f.key === show) ?? filters[0];
  return (
    <main className={pageClass}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Departures</h1>
        <Link className={primary} href="/admin/departures/new">
          + Create departure
        </Link>
      </header>
      <nav className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <Link
            key={f.key}
            aria-current={selected === f ? "page" : undefined}
            className={selected === f ? primary : adminLink}
            href={"/admin/departures?show=" + f.key}
          >
            {f.name} · {f.items.length}
          </Link>
        ))}
      </nav>
      <ul className={box + " divide-y text-sm"}>
        {!selected.items.length && <li className="p-5">No departures in this view.</li>}
        {selected.items.map((d) => {
          const href = "/admin/departures/" + d.id;
          return (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0 flex-1 basis-52">
                <Link href={href + "?tab=setup"} className="font-semibold hover:underline">
                  {d.title}
                </Link>
                <div className="text-muted-foreground">
                  {[d.day, d.schedule, d.visibility].filter(Boolean).join(" · ")}
                </div>
              </div>
              <PhaseBadge phase={d.phase} />
              <div className="flex gap-2">
                <Link className={adminLink} href={href + "?tab=setup"}>
                  Manage
                </Link>
                <Link
                  className={d.phase === "Awaiting completion" ? primary : adminLink}
                  href={href + "/review"}
                >
                  {d.terminal ? "Summary" : "Trip review"}
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
