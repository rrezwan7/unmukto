import Link from "next/link";
import { db } from "@/prisma/db";
import { queue, requests } from "@/lib/waitlist-server";
import { channels } from "@/lib/waitlist";
import { recordContact } from "@/app/waitlist-actions";
import { ActionForm } from "@/components/action-form";
import { box, input } from "./customers/shared";
import { adminLink } from "./booking-navigation";
import { requireAdminPage } from "@/lib/admin-auth";
import { money, zero } from "@/lib/reports/profit";
import { display } from "@/lib/reports/financial";
import { sources, type Filters } from "@/lib/reports/filters";

function date(value: string) {
  return new Date(value).toLocaleString("en-GB", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    timeStyle: "short",
  });
}
export async function WaitAlerts() {
  const rows = (await queue()).filter((r) => r.ready && r.state === "Waiting");
  if (!rows.length) return null;
  return (
    <nav aria-label="Waitlist openings" className="grid gap-2">
      {Array.from(
        Map.groupBy(rows, (r) => r.trip),
        ([id, group]) => (
          <Link
            className={box + " flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"}
            key={id}
            href={"/admin/departures/" + id + "?tab=waitlist"}
          >
            <span>
              <strong>{group[0].title}</strong> · {group[0].date} · {group[0].available} seats open ·{" "}
              {group.length} waiting {group[0].demo && "· Demo"}
            </span>
            <strong className="text-emerald-800">Review waitlist →</strong>
          </Link>
        ),
      )}
    </nav>
  );
}

export async function WaitList({ id }: { id: number }) {
  await requireAdminPage("customers");
  const rows = await queue(id);
  const events = await db
    .runtime()
    .query(
      db.raw
        .sql`SELECT e."requestId" AS key,e.author,e.channel,e.note,e."createdAt"::text AS at FROM "WaitContact" e JOIN "WaitRequest" w ON w.id=e."requestId" WHERE w."departureId"=${id}::int ORDER BY e.id DESC`
        .returnsRow({
          key: "pg/int4@1",
          author: "pg/text@1",
          channel: "pg/text@1",
          note: "pg/text@1",
          at: "pg/text@1",
        })
        .build(),
    );
  const history = Map.groupBy(events, (e) => e.key);
  return (
    <section className={box + " divide-y text-sm"}>
      <header className="p-4">
        <h2 className="text-lg font-semibold">
          Waitlist · {rows.filter((r) => r.ready).length} groups fit now
        </h2>
        <p className="mt-1 text-muted-foreground">
          {rows.length
            ? "Oldest requests that fit appear first. Contact customers manually. Seats and rooms are checked at booking."
            : "No requests for this departure."}
        </p>
      </header>
      {rows.map((r) => {
        const active = r.state === "Waiting" || r.state === "Contacted";
        const log = history.get(r.id) ?? [];
        return (
          <article key={r.id} className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 wrap-anywhere">
                <div className="flex flex-wrap items-center gap-2">
                  <strong>{r.name}</strong>
                  <span className="rounded-full bg-muted px-2 py-1 text-xs font-semibold">{r.state}</span>
                  {r.demo && <small>Demo</small>}
                </div>
                <p className="my-1">
                  {r.seats} {r.seats === 1 ? "seat" : "seats"} · {date(r.joined)}
                </p>
                {active && (
                  <p className="text-emerald-800">
                    {r.ready
                      ? r.available + " seats available"
                      : r.available
                        ? "Not enough seats for this group"
                        : "No seats open"}
                  </p>
                )}
                {active && (
                  <p className="text-muted-foreground">
                    {r.phone} {r.email && " · " + r.email}
                  </p>
                )}
              </div>
              {active && (
                <div className="flex flex-wrap gap-2">
                  <a href={"tel:+88" + r.phone} className={adminLink}>
                    Call
                  </a>
                  <a
                    href={"https://wa.me/88" + r.phone}
                    target="_blank"
                    rel="noreferrer"
                    className={adminLink}
                  >
                    WhatsApp ↗
                  </a>
                </div>
              )}
              {!!r.booking && (
                <Link className={adminLink} href={"/admin/bookings/" + r.booking}>
                  View booking →
                </Link>
              )}
            </div>
            {(active || log.length > 0) && (
              <details>
                <summary className="cursor-pointer font-medium">
                  {active ? "Log contact · " : ""}History ({log.length})
                </summary>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {active && (
                    <ActionForm
                      action={recordContact.bind(null, id, r.id, r.joined)}
                      submit="Save contact"
                      resetOnSuccess
                    >
                      <select
                        name="channel"
                        aria-label="Contact method"
                        className={input + " w-full"}
                        required
                        defaultValue=""
                      >
                        <option disabled value="">
                          Select outcome
                        </option>
                        {channels.map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                      <textarea
                        name="note"
                        aria-label="Internal note"
                        placeholder="Internal note (optional)"
                        maxLength={500}
                        className={input + " w-full py-2"}
                      />
                    </ActionForm>
                  )}
                  <ul>
                    {log.map((e, i) => (
                      <li key={i} className="mb-2 wrap-anywhere">
                        <strong>{e.channel}</strong> · {date(e.at)} · {e.author}
                        <p>{e.note}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              </details>
            )}
          </article>
        );
      })}
    </section>
  );
}
export async function WaitReport({ f }: { f: Filters }) {
  const rows = (await requests()).filter(
    (r) =>
      (!f.tour || String(r.tour) === f.tour) &&
      (!f.trip || String(r.trip) === f.trip) &&
      (f.period === "all" || (r.day >= f.from && r.day <= f.to)),
  );
  return (
    <details className={box + " p-4 text-sm"}>
      <summary className="cursor-pointer font-semibold">Waitlist & conversions</summary>
      <p className="my-3">
        By request date and tour. Revenue counts the first confirmed or completed booking after joining, at
        its booked fare. Withdrawals count as requests.
      </p>
      {(["real", "demo"] as const)
        .filter((s) => f.source === "all" || s === f.source)
        .map((source) => {
          const group = rows.filter((r) => r.demo === (source === "demo"));
          const converted = group.filter((r) => r.booking);
          const top = Array.from(Map.groupBy(group, (r) => r.tour).values())
            .sort((a, b) => b.length - a.length)
            .slice(0, 5);
          return (
            <section className="my-3 space-y-2" key={source}>
              <strong>{sources[source]}</strong>
              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {Object.entries({
                  Requests: group.length,
                  Contacted: group.filter((r) => r.contacted).length,
                  Booked: converted.length,
                  Revenue: display(converted.reduce((sum, r) => sum + money(r.fare), zero)),
                }).map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-muted p-3">
                    <dt>{k}</dt>
                    <dd className="text-lg font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
              {top.length > 0 && (
                <p>Most requested · {top.map((g) => g[0].title + " (" + g.length + ")").join(" · ")}</p>
              )}
            </section>
          );
        })}
    </details>
  );
}
