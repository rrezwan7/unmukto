import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-auth";
import { loadCustomers, sourceOf } from "@/lib/customer-directory-server";
import { groups, followUps } from "@/lib/follow-ups";
import { db } from "@/prisma/db";
import { adminPageNumber } from "@/lib/admin-bookings";
import { takaLabel } from "@/lib/dashboard-summary";
import { adminDate, adminLink } from "../../booking-navigation";
import { CustomerHeader } from "../header";
import { Task } from "../reminders";
import { pageClass, box, fileUrl } from "../shared";

export default async function FollowUps({ searchParams }: PageProps<"/admin/customers/follow-ups">) {
  await requireAdminPage("customers");
  const params = await searchParams,
    source = sourceOf(params.source);
  const customers = await loadCustomers(source);
  const keys = customers.map((c) => source + ":" + c.key);
  const reminders = keys.length
    ? await db.orm.public.CustomerReminder.where((r) => r.fileKey.in(keys))
        .where({ completedAt: null })
        .all()
    : [];
  const now = new Date().getTime();
  const tasks = followUps(customers, reminders, now);
  const options = Object.keys(groups) as (keyof typeof groups)[];
  const group =
    options.find((k) => params.group === k) ?? options.find((k) => tasks[k].length) ?? "scheduled";
  const list = tasks[group],
    pages = Math.max(1, Math.ceil(list.length / 15)),
    page = Math.min(pages, adminPageNumber(params.page));
  const url = (g = group, p = 1) =>
    "/admin/customers/follow-ups?source=" + source + "&group=" + g + "&page=" + p;
  const visible = list.slice((page - 1) * 15, page * 15);
  const files = visible.map(({ customer }) => source + ":" + customer.key);
  const events = files.length
    ? await db.orm.public.ContactEvent.where((e) => e.fileKey.in(files))
        .orderBy((e) => e.id.desc())
        .all()
    : [];
  return (
    <main className={pageClass}>
      <CustomerHeader source={source} tasks />
      <nav className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Follow-up filters">
        {options.map((g) => (
          <Link
            key={g}
            className={box + " p-4 " + (g === group ? "ring-2 ring-emerald-700" : "hover:border-emerald-700")}
            aria-current={group === g ? "page" : undefined}
            href={url(g)}
          >
            <span className="text-sm">{groups[g]}</span>
            <strong
              className={"block text-2xl " + (g === "overdue" && tasks[g].length ? "text-orange-800" : "")}
            >
              {tasks[g].length}
            </strong>
          </Link>
        ))}
      </nav>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{groups[group]}</h2>
        <span className="text-xs text-muted-foreground">Bangladesh time · Manual messages only</span>
      </div>
      <ul className={box + " divide-y"}>
        {visible.map(({ customer: c, booking: b, reminder: r, at }) => {
          const profile = fileUrl(c.key, source) + "&origin=" + group;
          const last = events.find((e) => e.fileKey === source + ":" + c.key && e.bookingId === b?.id);
          return (
            <li
              key={r?.id ?? b?.id}
              className="flex flex-wrap items-center justify-between gap-4 p-4 text-sm wrap-anywhere"
            >
              <div className="min-w-0 sm:w-1/4">
                <Link className="font-semibold hover:underline" href={profile}>
                  {c.name} →
                </Link>
                <p>{b?.phone || c.phone || c.email}</p>
              </div>
              <div className="min-w-0 grow basis-60">
                {r && <Task key={r.revision} r={r} source={source} customer={c.key} now={now} />}
                {b && (
                  <>
                    <p className="font-semibold">
                      {b.title}
                      {group === "balance" && " · " + takaLabel(b.outstanding) + " due"}
                    </p>
                    <p>
                      {b.reference} · {adminDate.format(at)}
                    </p>
                    {last && (
                      <p className="mt-1 text-xs text-emerald-800">
                        {last.summary} · {adminDate.format(new Date(last.createdAt))}
                      </p>
                    )}
                  </>
                )}
              </div>
              <Link
                className={adminLink}
                href={profile + "&compose=" + (b?.id ?? 0) + "&kind=" + (b ? group : "custom") + "#message"}
              >
                Draft message
              </Link>
            </li>
          );
        })}
        {!list.length && <li className="p-8 text-center text-sm">Nothing to follow up here.</li>}
      </ul>
      {pages > 1 && (
        <nav className="flex justify-center gap-4">
          {page > 1 && <Link href={url(group, page - 1)}>Previous</Link>}
          {page} / {pages}
          {page < pages && <Link href={url(group, page + 1)}>Next</Link>}
        </nav>
      )}
    </main>
  );
}
