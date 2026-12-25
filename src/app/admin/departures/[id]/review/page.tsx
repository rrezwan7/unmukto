import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Circle, ArrowUpRight } from "lucide-react";
import { db } from "@/prisma/db";
import { isDatabaseId } from "@/lib/tour-editor";
import { requireAdminPage } from "@/lib/admin-auth";
import { noteTopics } from "@/lib/trip-completion";
import { tripReview, tripStatuses, type Review } from "@/lib/trip-review";
import { display } from "@/lib/reports/financial";
import { ledgerUrl } from "@/lib/reports/ledgers";
import { ActionForm } from "@/components/action-form";
import { DownloadFile } from "../../../admin-tools";
import { pageClass, box, input } from "../../../customers/shared";
import { PhaseBadge } from "../../../trip-phase";
import { Summary } from "../../../reports/expenses/summary";
import { addNote, decide } from "./actions";

const panel = box + " space-y-3 p-4 sm:p-5";
const heading = "text-base font-semibold";
function Check({
  label,
  detail,
  href,
  done,
}: {
  label: string;
  detail: string;
  href: string;
  done: boolean;
}) {
  const Icon = done ? CheckCircle2 : Circle;
  return (
    <Link href={href} className="flex items-center gap-3 py-3 hover:underline">
      <Icon
        size={18}
        aria-hidden
        className={done ? "shrink-0 text-emerald-700" : "shrink-0 text-amber-800"}
      />
      <span className="min-w-0 grow">{label}</span>
      <span
        className={
          "max-w-[52%] text-right " + (done ? "text-muted-foreground" : "font-medium text-amber-800")
        }
      >
        {detail}
      </span>
      <ArrowUpRight aria-hidden size={15} />
    </Link>
  );
}
function Decisions({ review: r, owner }: { review: Review; owner: boolean }) {
  const { trip: t, blocked, eligible, version } = r;
  const kind = t.terminal ? "Reopened" : t.canCancel ? "Cancelled" : "Completed";
  const label =
    kind === "Completed" ? "Complete trip" : kind === "Cancelled" ? "Cancel departure" : "Reopen trip";
  if (t.terminal && (!owner || !t.revision)) return null;
  if (kind === "Completed" && blocked) return <p className="rounded-xl bg-muted p-4">{blocked}</p>;
  return (
    <details className={panel}>
      <summary
        className={
          "cursor-pointer font-semibold " + (kind === "Cancelled" ? "text-red-700" : "text-emerald-800")
        }
      >
        {label}
      </summary>
      <ActionForm action={decide.bind(null, t.id, kind, version)} submit={"Confirm · " + label}>
        <p>
          {kind === "Completed"
            ? eligible.length +
              " of " +
              t.confirmed +
              " confirmed bookings will be marked completed. A booking needs a verified full payment and at least one boarded passenger. Other balances and no-shows stay on record."
            : kind === "Cancelled"
              ? "This hides the departure and stops reservations. Booking and refund records are preserved."
              : "Only bookings changed at completion will return to confirmed. The trip stays hidden with reservations closed."}
        </p>
        <p className="text-muted-foreground">Financial accounts and payments stay unchanged.</p>
        {kind !== "Completed" && (
          <label className="block">
            Reason
            <input name="reason" required maxLength={300} className={input + " mt-1 block w-full"} />
          </label>
        )}
        <label className="flex items-start gap-2 py-2">
          <input type="checkbox" required name="confirm" className="mt-0.5 size-4 shrink-0" />
          {kind === "Completed"
            ? "I reviewed attendance, balances, refunds and costs. Lock attendance and complete this trip."
            : "I confirm this change."}
        </label>
      </ActionForm>
    </details>
  );
}

function ReviewPanel({ review: r, owner }: { review: Review; owner: boolean }) {
  const { trip, sheet, stats } = r;
  const base = "/admin/departures/" + trip.id;
  const bookings = base + "?tab=bookings";
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <section className={panel}>
          <h2 className={heading}>Attendance</h2>
          <dl className="grid grid-cols-3 gap-2">
            {Object.entries({
              Passengers: stats.total || r.accounts.reduce((n, a) => n + a.passengers, 0),
              Boarded: stats.boarded,
              Absent: stats.absent,
            }).map(([label, n]) => (
              <div key={label} className="rounded-xl bg-muted p-2 sm:p-3">
                <dt className="text-xs">{label}</dt>
                <dd className="text-xl font-semibold">{n}</dd>
              </div>
            ))}
          </dl>
          <Check
            label="Passenger list"
            href={base + "?tab=lists&boarding=1"}
            done={sheet.closed && !sheet.changed}
            detail={
              sheet.changed
                ? "Review changes"
                : sheet.closed
                  ? "Finalized"
                  : stats.waiting
                    ? stats.waiting + " waiting"
                    : stats.total
                      ? "Finalize attendance"
                      : "No attendance recorded"
            }
          />
          {!!stats.absent && (
            <details>
              <summary className="cursor-pointer font-medium">View absent passengers</summary>
              {sheet.people
                .filter((p) => p.state === "Absent")
                .map((p) => (
                  <p className="mt-2" key={p.id}>
                    {p.name} · {p.reference}
                  </p>
                ))}
            </details>
          )}
        </section>
        <section className={panel}>
          <h2 className={heading}>Trip summary</h2>
          <p>
            {trip.completed} completed bookings · {trip.confirmed} confirmed
          </p>
          {trip.revision > 0 && (
            <p>
              {trip.decision} by {trip.author} · {trip.at} Dhaka time
            </p>
          )}
          {trip.reason && <p className="wrap-anywhere">{trip.reason}</p>}
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-2 text-muted-foreground">Download</span>
            {["pdf", "xlsx"].map((f) => (
              <DownloadFile key={f} href={base + "/review/download?format=" + f}>
                {f === "pdf" ? "PDF" : "Excel"}
              </DownloadFile>
            ))}
          </div>
        </section>
      </div>
      {r.accounts.map(({ ledger: l }) => {
        const t = l.totals,
          expenses = ledgerUrl(l);
        const open = !!(l.pending || t.owed);
        return (
          <section key={l.source} className="space-y-3">
            <h2 className={heading}>{l.source === "demo" ? "Demo" : "Real"} finances · BDT</h2>
            <Summary t={t} />
            <div className={panel}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className={heading}>Review checklist</h3>
                <span className="text-xs text-muted-foreground">
                  {l.book?.closed ? "Accounts closed" : "Accounts open · profit may change"}
                </span>
              </div>
              <div className="divide-y">
                <Check
                  label="Customer balances"
                  href={bookings + "&guestStatus=balances"}
                  done={!t.receivable}
                  detail={t.receivable ? display(t.receivable) + " due" : "Settled"}
                />
                <Check
                  label="Payments"
                  href={bookings}
                  done={!t.review}
                  detail={t.review ? display(t.review) + " under review" : "No pending reviews"}
                />
                <Check
                  label="Refunds"
                  href={bookings + "&guestStatus=cancelled"}
                  done={!t.refundDue}
                  detail={t.refundDue ? display(t.refundDue) + " due" : "No refunds due"}
                />
                <Check
                  label="Expenses and vendors"
                  href={expenses}
                  done={!open && !!t.expenses}
                  detail={
                    open
                      ? [l.pending ? l.pending + " pending" : "", t.owed ? display(t.owed) + " due" : ""]
                          .filter(Boolean)
                          .join(" · ")
                      : t.expenses
                        ? "Settled"
                        : "No costs recorded"
                  }
                />
                <Check
                  label="Operating profit"
                  href={expenses}
                  done={!l.changed}
                  detail={l.changed ? "Review closed totals" : display(t.profit)}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Profit uses net fares and cancellation fees less approved costs. Review open balances
                separately. You can record costs and vendor payments after completing the trip.
              </p>
            </div>
          </section>
        );
      })}
      <Decisions review={r} owner={owner} />
    </>
  );
}
export default async function ReviewPage({ params }: PageProps<"/admin/departures/[id]/review">) {
  const id = Number((await params).id);
  if (!isDatabaseId(id)) notFound();
  const user = await requireAdminPage("trip", id);
  const review = user.role === "coordinator" ? null : await tripReview(id);
  const trip = review?.trip ?? (await tripStatuses(id))[0];
  if (!trip) notFound();
  const notes = await db.orm.public.TripLog.where({ departureId: id })
    .select("id", "kind", "detail", "author", "createdAt")
    .orderBy((e) => e.id.desc())
    .all();
  return (
    <main className={pageClass + " text-sm"}>
      <Link href={"/admin/departures/" + id} className="text-emerald-800">
        ← Departure
      </Link>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">{trip.title}</h1>
          <p className="text-muted-foreground">
            {trip.day} · {review ? "Trip review" : "Trip notes"}
          </p>
        </div>
        <PhaseBadge phase={trip.phase} />
      </header>
      {review && <ReviewPanel review={review} owner={user.role === "owner"} />}
      <section className={panel}>
        <h2 className={heading}>Private trip notes</h2>
        <p className="text-muted-foreground">
          Visible to owners, managers and coordinators assigned to this trip.
        </p>
        <ActionForm action={addNote.bind(null, id)} submit="Add note" resetOnSuccess>
          <select aria-label="Note topic" className={input} name="topic">
            {noteTopics.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <textarea
            aria-label="Trip note"
            required
            name="detail"
            placeholder="What should the team remember for the next trip?"
            maxLength={1200}
            rows={3}
            className="block w-full rounded-xl border p-3"
          />
        </ActionForm>
        {notes
          .filter((n) => noteTopics.some((t) => t === n.kind))
          .map((n) => (
            <article key={n.id} className="space-y-1 border-t pt-3">
              <strong>{n.kind}</strong>
              <p className="whitespace-pre-wrap wrap-anywhere">{n.detail}</p>
              <small className="text-muted-foreground">
                {n.author} · {new Date(n.createdAt).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}
              </small>
            </article>
          ))}
      </section>
    </main>
  );
}
