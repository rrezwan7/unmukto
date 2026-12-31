import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { db } from "@/prisma/db";
import { owners, sandbox } from "@/lib/staff";
import { categories, isRole, roleName } from "@/lib/staff-policy";
import { requireAdminPage } from "@/lib/admin-auth";
import { adminPageNumber } from "@/lib/admin-bookings";
import { adminDate, adminLink } from "../../booking-navigation";
import { box, input, pageClass, primary } from "../../customers/shared";
import { Editor } from "./editor";

const path = "/admin/setup/team";
export default async function Team({ searchParams }: PageProps<"/admin/setup/team">) {
  const user = await requireAdminPage("owner");
  const params = await searchParams,
    activity = params.tab === "activity";
  const members = await db.orm.public.StaffMember.where({ demo: sandbox })
    .orderBy((m) => m.name.asc())
    .include("assignments", (a) => a.select("departureId"))
    .all();
  const protectedOwners = await Promise.all(
    owners().map(async (actor) => {
      const event = await db.orm.public.StaffEvent.where({ demo: sandbox, actor, category: "Sign-in" })
        .orderBy((e) => e.id.desc())
        .first();
      return {
        actor,
        name: actor === user.actor ? user.name : (event?.name ?? "GitHub #" + actor),
        lastLogin: event?.createdAt,
      };
    }),
  );
  const actors = [...protectedOwners, ...members.map((m) => ({ actor: "staff:" + m.id, name: m.name }))];
  const trips = activity
    ? []
    : (
        await db.orm.public.Departure.select("id", "departureDate")
          .include("tour", (t) => t.select("title"))
          .orderBy((d) => d.departureDate.desc())
          .all()
      ).map((d) => ({
        id: d.id,
        label: (d.tour?.title ?? "Trip") + " · " + adminDate.format(d.departureDate.epochMilliseconds),
      }));
  return (
    <main className={pageClass}>
      <Link href="/admin/setup" className="text-sm font-medium">
        ← Setup
      </Link>
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Team & Permissions</h1>
        <p className="text-sm text-muted-foreground">Manage who can sign in and what they can do.</p>
      </header>
      {sandbox && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Local demo · Staff profiles here cannot sign in. Changes stay in the demo.
        </p>
      )}
      <nav className="flex gap-5 border-b text-sm font-semibold">
        {["Team", "Activity"].map((name, i) => (
          <Link
            key={name}
            className={
              "pb-2 " + (activity === !!i ? "border-b-2 border-emerald-800" : "text-muted-foreground")
            }
            href={path + (i ? "?tab=activity" : "")}
          >
            {name}
          </Link>
        ))}
      </nav>
      {activity ? (
        <Activity params={params} actors={actors} />
      ) : (
        <>
          <details key={members.length} className={box + " p-4"}>
            <summary className="cursor-pointer font-semibold text-emerald-800">+ Add staff</summary>
            <Editor trips={trips} />
          </details>
          <ul className={box + " divide-y text-sm"}>
            {protectedOwners.map((o) => (
              <li className="flex flex-wrap items-center gap-3 p-5" key={o.actor}>
                <ShieldCheck size={22} />
                <div className="grow">
                  <strong>{o.name}</strong> {o.actor === user.actor && "· You"}
                  <p className="text-muted-foreground">
                    Owner · GitHub #{o.actor}
                    {o.lastLogin && " · Last sign-in " + adminDate.format(new Date(o.lastLogin))}
                  </p>
                </div>
                <span className="rounded-full bg-emerald-50 px-3 py-1 font-medium">Protected</span>
              </li>
            ))}
            {members.map(
              (m) =>
                isRole(m.role) && (
                  <li key={m.id + "-" + m.revision} className="p-5">
                    <div className="grid items-center gap-2 sm:grid-cols-[2fr_1fr_1.4fr_auto]">
                      <div className="min-w-0 wrap-anywhere">
                        <strong className="text-base">{m.name}</strong> {user.actor === "staff:" + m.id && "· You"}
                        <p className="text-muted-foreground">{m.email}</p>
                      </div>
                      <span>
                        {roleName(m.role)}
                        {m.role === "coordinator" && (
                          <small className="block">{m.assignments.length} assigned</small>
                        )}
                      </span>
                      <span className="text-muted-foreground">
                        {m.lastLogin
                          ? "Last sign-in " + adminDate.format(new Date(m.lastLogin))
                          : "No sign-in yet"}
                      </span>
                      <span
                        className={
                          "w-fit rounded-full px-3 py-1 text-xs font-semibold " +
                          (m.active ? "bg-emerald-50 text-emerald-800" : "bg-stone-100 text-stone-600")
                        }
                      >
                        {m.active ? "Active" : "Inactive"}
                      </span>
                    </div>
                    <details className="mt-2">
                      <summary className="cursor-pointer font-medium text-emerald-800">Edit access</summary>
                      <Editor
                        trips={trips}
                        member={{
                          id: m.id,
                          revision: m.revision,
                          name: m.name,
                          email: m.email,
                          linked: !!m.subject,
                          role: m.role,
                          active: m.active,
                          ids: m.assignments.map((a) => a.departureId),
                        }}
                      />
                    </details>
                  </li>
                ),
            )}
          </ul>
        </>
      )}
    </main>
  );
}
async function Activity({
  params,
  actors,
}: {
  params: Record<string, string | string[] | undefined>;
  actors: { actor: string; name: string }[];
}) {
  const actor = typeof params.actor === "string" ? params.actor.slice(0, 50) : "",
    category = categories.find((k) => k === params.category) ?? "";
  const date = typeof params.date === "string" && /^\d{4}-\d\d-\d\d$/.test(params.date) ? params.date : "";
  const page = adminPageNumber(params.page);
  const rows = await db.runtime().query(
    db.raw.sql`SELECT name,category,summary,"createdAt"::text AS at FROM "StaffEvent"
 WHERE demo=${sandbox} AND (${actor}::text='' OR actor=${actor}) AND (${category}::text='' OR category=${category})
 AND (${date}::text='' OR to_char("createdAt" AT TIME ZONE 'Asia/Dhaka','YYYY-MM-DD')=${date})
 ORDER BY "createdAt" DESC,id DESC LIMIT 26 OFFSET ${(page - 1) * 25}`
      .returnsRow({ name: "pg/text@1", category: "pg/text@1", summary: "pg/text@1", at: "pg/text@1" })
      .build(),
  );
  const href = (n: number) =>
    path + "?" + new URLSearchParams({ tab: "activity", actor, category, date, page: String(n) });
  return (
    <>
      <form className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="tab" value="activity" />
        <select aria-label="Staff member" name="actor" className={input} defaultValue={actor}>
          <option value="">All staff</option>
          {actors.map((a) => (
            <option key={a.actor} value={a.actor}>
              {a.name}
            </option>
          ))}
        </select>
        <select aria-label="Activity type" name="category" className={input} defaultValue={category}>
          <option value="">All activity</option>
          {categories.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <input
          aria-label="Date in Bangladesh"
          type="date"
          name="date"
          className={input}
          defaultValue={date}
        />
        <button className={primary}>Filter</button>
        <Link href={path + "?tab=activity"} className={adminLink}>
          Clear
        </Link>
      </form>
      <ol className={box + " divide-y text-sm"}>
        {rows.slice(0, 25).map((e, i) => (
          <li key={i} className="grid gap-2 p-4 sm:grid-cols-[1fr_2fr_1fr]">
            <strong>{e.name}</strong>
            <div className="wrap-anywhere">
              <span className="mr-2 rounded bg-emerald-50 px-2 py-1 text-xs">{e.category}</span>
              {e.summary}
            </div>
            <time className="text-muted-foreground">{adminDate.format(new Date(e.at))}</time>
          </li>
        ))}
        {!rows.length && <li className="p-5">No activity matches these filters.</li>}
      </ol>
      <nav className="flex items-center gap-3 text-sm">
        Bangladesh time
        {page > 1 && (
          <Link className={adminLink} href={href(page - 1)}>
            Previous
          </Link>
        )}
        {rows.length > 25 && (
          <Link className={adminLink} href={href(page + 1)}>
            Next
          </Link>
        )}
      </nav>
    </>
  );
}
