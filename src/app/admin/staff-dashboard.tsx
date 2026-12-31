import { ChangeAlerts } from "./change-alerts";
import { WaitAlerts } from "./waitlist";
import {ExpenseAlerts} from "./expense-alerts";
import Link from "next/link";
import { db } from "@/prisma/db";
import { roleName, type Operator } from "@/lib/staff-policy";
import { adminDate, adminLink, queueFilter } from "./booking-navigation";
import { adminBookingQueue, adminPageNumber, adminPageSize } from "@/lib/admin-bookings";
import { takaLabel } from "@/lib/dashboard-summary";
import { box, pageClass, primary } from "./customers/shared";
import { DashboardRefresh } from "./dashboard-refresh";

export default async function StaffDashboard({
  user,
  params,
}: {
  user: Operator;
  params: Record<string, string | string[] | undefined>;
}) {
  const finance = user.role === "accountant",
    officer = user.role === "booking";
  return (
    <main className={pageClass}>
      <DashboardRefresh />
      {params.denied && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm">Your role does not have access to that area.</p>
      )}
      <header>
        <p className="text-sm text-emerald-800">{roleName(user.role)}</p>
        <h1 className="text-2xl font-semibold">
          {finance ? "Payment review" : officer ? "Booking desk" : "My departures"}
        </h1>
      </header>
      {(officer || finance) && <ChangeAlerts role={user.role} />}
      {officer && <WaitAlerts />}
      {finance && <ExpenseAlerts/>}
      {finance ? (
        <Accounts
          filter={queueFilter(params.filter) === "refunds" ? "refunds" : "payments"}
          page={adminPageNumber(params.page)}
        />
      ) : (
        <>
          {officer && (
            <nav className="flex flex-wrap gap-2">
              <Link className={primary} href="/admin/bookings?status=pending">
                Pending reservations
              </Link>
              <Link className={adminLink} href="/admin/customers/follow-ups">
                Follow-ups
              </Link>
              <Link className={adminLink} href="/admin/customers/follow-ups?group=balance">
                Balances due
              </Link>
            </nav>
          )}
          <Trips user={user} />
        </>
      )}
    </main>
  );
}
async function Trips({ user }: { user: Operator }) {
  const coordinator = user.role === "coordinator";
  const rows =
    coordinator && !user.departures.length
      ? []
      : await db.orm.public.Departure.where((d) => (coordinator ? d.id.in(user.departures) : d.id.gt(0)))
          .select("id", "departureDate", "returnDate")
          .include("tour", (t) => t.select("title"))
          .orderBy((d) => d.departureDate.asc())
          .all();
  const now = new Date().getTime();
  const upcoming = rows.filter((d) => (d.returnDate ?? d.departureDate).epochMilliseconds >= now - 86400000);
  const list = (items: typeof rows) => (
    <ul className={box + " divide-y"}>
      {items.map((d) => {
        const base = "/admin/departures/" + d.id + "?tab=";
        return (
          <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p className="font-semibold">{d.tour?.title}</p>
              <p className="text-sm text-muted-foreground">
                {adminDate.format(d.departureDate.epochMilliseconds)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {coordinator&&<Link className={adminLink} href={"/admin/departures/"+d.id+"/review"}>Trip notes</Link>}
              {coordinator&&<Link className={adminLink} href={"/admin/departures/"+d.id+"/expenses"}>Submit expense</Link>}
              <Link className={adminLink} href={base+"lists&boarding=1"}>Check-in</Link>
              <Link className={adminLink} href={base + "lists"}>
                Passenger lists
              </Link>
              <Link className={primary} href={base + "assignments"}>
                Seats & rooms
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
  return (
    <>
      <h2 className="font-semibold">Current and upcoming trips</h2>
      {upcoming.length ? list(upcoming) : <p className={box + " p-5"}>No upcoming departures yet.</p>}
      {rows.length > upcoming.length && (
        <details>
          <summary className="mb-2 cursor-pointer text-sm font-semibold">Past departures</summary>
          {list(rows.filter((d) => !upcoming.includes(d)).reverse())}
        </details>
      )}
    </>
  );
}
async function Accounts({ filter, page }: { filter: "payments" | "refunds"; page: number }) {
  const { rows, totals } = await adminBookingQueue(filter, page, true);
  const url = (n: number) => "/admin?filter=" + filter + "&page=" + n;
  return (
    <>
      <nav className="flex flex-wrap gap-2">
        {(["payments", "refunds"] as const).map((k) => (
          <Link key={k} className={filter === k ? primary : adminLink} href={"/admin?filter=" + k}>
            {k === "payments" ? "Payments" : "Refunds"} · {totals?.[k] ?? 0}
          </Link>
        ))}
        <Link href="/admin/reports?tab=balances&period=all" className={adminLink}>
          Outstanding balances
        </Link>
        <Link href="/admin/reports" className={adminLink}>
          Financial reports
        </Link>
        <Link href="/admin/bookings" className={adminLink}>
          Find a booking
        </Link>
      </nav>
      <ul className={box + " divide-y"}>
        {rows.slice(0, adminPageSize).map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
            <div>
              <p className="font-semibold">
                {r.reference} · {r.customer}
              </p>
              {r.tour} · {adminDate.format(r.departure)}
            </div>
            <strong>
              {"demo" in r && r.demo ? "Demo · " : ""}
              {r.amount && takaLabel(r.amount)}
            </strong>
            <Link
              className={adminLink}
              href={"/admin/bookings/" + r.id + "?from=queue&filter=" + filter + "&page=" + page}
            >
              Review
            </Link>
          </li>
        ))}
        {!rows.length && <li className="p-5">No pending {filter} here.</li>}
      </ul>
      <nav className="flex gap-3">
        {page > 1 && <Link href={url(page - 1)}>Previous</Link>}
        {rows.length > adminPageSize && <Link href={url(page + 1)}>Next</Link>}
      </nav>
    </>
  );
}
