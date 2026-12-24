import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { requireAdminPage } from "@/lib/admin-auth";
import { isDatabaseId } from "@/lib/tour-editor";
import { allows } from "@/lib/staff-policy";
import { departures, ledgers, today } from "@/lib/reports/ledgers";
import { blockers, money, totalsRows } from "@/lib/reports/profit";
import { display } from "@/lib/reports/financial";
import { pageClass, box, primary, input } from "../../../customers/shared";
import { Files, Summary } from "../../../reports/expenses/summary";
import { CostFields, PlanFields } from "./fields";
import { save } from "./actions";

const line = "flex flex-wrap items-center justify-between gap-3";
const panel = box + " p-4 text-sm sm:p-5";
const title = "cursor-pointer font-semibold";
export default async function Expenses({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ source?: string }>;
}) {
  const id = Number((await params).id);
  const user = await requireAdminPage("staff");
  if (!isDatabaseId(id)) notFound();
  const finance = allows(user, "finance");
  if (!finance && !allows(user, "trip", id)) redirect("/admin?denied=1");
  const [trip] = await departures(id);
  if (!trip) notFound();
  const source = trip.demo || (finance && (await searchParams).source === "demo") ? "demo" : "real";
  const [l] = await ledgers(source, id);
  if (!l) notFound();
  const { expenses, totals: t, book, plan } = l;
  const date = today(),
    locked = !!book?.closed,
    rev = book?.revision ?? 0;
  const action = (op: string, item = 0) => save.bind(null, id, source, rev, op, item);
  const issues = blockers(t, l.pending);
  const report = "/admin/reports/expenses?source=" + source;
  const reason = (
    <input
      className={input}
      required
      maxLength={160}
      name="reason"
      aria-label="Reason"
      placeholder="Reason required"
    />
  );
  return (
    <main className={pageClass}>
      <div className={line}>
        <div>
          <nav className="mb-2 flex gap-4 text-sm text-emerald-800">
            {user.role !== "accountant" && <Link href={"/admin/departures/" + id}>← Departure</Link>}
            {finance && <Link href={report}>Expenses & profit</Link>}
          </nav>
          <h1 className="text-2xl font-semibold">{l.title}</h1>
          <p className="text-sm text-muted-foreground">
            {l.day} · {source === "demo" ? "Demo data" : "Real data"} · {locked ? "Closed" : "Open"} · BDT
          </p>
        </div>
        {finance && <Files query={"source=" + source + "&trip=" + id + "&view=profit"} />}
      </div>
      <datalist id="categories">
        {[
          "Transport",
          "Accommodation",
          "Food",
          "Entry fees",
          "Guide",
          "Staff",
          "Marketing",
          "Miscellaneous",
        ].map((c) => (
          <option key={c}>{c}</option>
        ))}
      </datalist>
      {finance && (
        <>
          <Summary t={t} />
          {l.changed && (
            <p role="alert" className="text-amber-800">
              Booking totals changed after closing. These figures show the saved close. Ask the owner to
              reopen and reconcile.
            </p>
          )}
          <div className="grid items-start gap-3 md:grid-cols-2">
            <details className={panel}>
              <summary className={title}>Financial breakdown · {t.guests} passengers</summary>
              <dl className="my-3 divide-y">
                {totalsRows(t)
                  .slice(3)
                  .map(([key, value]) => (
                    <div key={key} className={line + " py-2"}>
                      <dt>{key}</dt>
                      <dd>{display(value)}</dd>
                    </div>
                  ))}
              </dl>
              <p className="text-xs text-muted-foreground">
                Revenue includes net confirmed and completed fares plus retained cancellation fees. Only
                verified receipts, paid refunds and vendor payments affect cash.
              </p>
            </details>
            <details className={panel}>
              <summary className={title}>
                {plan ? "Budget " + display(plan.cost) + " · Actual " + display(t.expenses) : "Plan a budget"}
              </summary>
              {plan && (
                <p className="mt-3">
                  Projected sales {display(plan.sales)} · Profit {display(plan.profit)} · {plan.margin} ·
                  Break-even passengers  {plan.breakEven}
                </p>
              )}
              {locked ? (
                l.budget?.lines.map((r, i) => (
                  <p key={i}>
                    {r.name} · {display(money(r.amount))} {r.perPerson ? "per passenger" : "fixed"}
                  </p>
                ))
              ) : (
                <ActionForm action={action("budget")} submit="Save budget">
                  <PlanFields initial={l.budget} />
                </ActionForm>
              )}
            </details>
          </div>
        </>
      )}
      {!locked && (
        <details className={panel} open={!finance}>
          <summary className="cursor-pointer list-none">
            <span className={primary}>{finance ? "+ Add expense" : "Submit an expense"}</span>
          </summary>
          {!finance && (
            <p className="mt-3">Finance will review your submission before it counts toward trip expenses.</p>
          )}
          <ActionForm
            action={action("add")}
            submit={finance ? "Save expense" : "Submit for approval"}
            resetOnSuccess
          >
            <CostFields date={date} />
          </ActionForm>
        </details>
      )}
      {finance && (
        <section className={box + " divide-y text-sm"}>
          <div className={line + " p-4"}>
            <h2 className="text-lg font-semibold">Expenses</h2>
            <span>
              {l.pending ? l.pending + " awaiting approval · " : ""}
              {display(t.owed)} due to vendors
            </span>
          </div>
          {!expenses.length && <p className="p-5 text-muted-foreground">No expenses recorded yet.</p>}
          {expenses.map((e) => {
            const owed = money(e.amount) - money(e.paid),
              pending = e.state === "pending",
              approved = e.state === "approved";
            return (
              <article key={e.id} className="space-y-3 p-4">
                <div className={line}>
                  <div className="min-w-0 break-words">
                    <h3 className="font-semibold">{e.description}</h3>
                    <p className="text-muted-foreground">
                      {[e.category, e.vendor, e.spentOn, e.author].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <div>
                    <strong>{display(money(e.amount))}</strong>
                    <p
                      className={
                        pending || (approved && owed && e.dueOn < date)
                          ? "text-amber-800"
                          : "text-muted-foreground"
                      }
                    >
                      {approved ? (owed ? display(owed) + " due " + e.dueOn : "Paid") : e.state}
                    </p>
                  </div>
                </div>
                {e.notes && <p className="break-words">{e.notes}</p>}
                <div className="flex flex-wrap items-start gap-3">
                  {e.proof && (
                    <a
                      className="py-2 underline"
                      href={"/admin/departures/" + id + "/expenses/receipt?expense=" + e.id}
                      target="_blank"
                      rel="noopener"
                    >
                      Receipt
                    </a>
                  )}
                  {!locked && (approved || pending) && (
                    <>
                      {pending && <ActionForm action={action("approve", e.id)} submit="Approve" />}
                      {approved && owed > 0 && (
                        <ActionForm action={action("settle", e.id)} submit="Mark paid" />
                      )}
                      <details>
                        <summary className="cursor-pointer py-2 text-red-700">
                          {pending ? "Reject" : "Void"}
                        </summary>
                        <ActionForm action={action(pending ? "reject" : "void", e.id)} submit="Confirm">
                          {reason}
                        </ActionForm>
                      </details>
                      {approved && (
                        <details>
                          <summary className="cursor-pointer py-2">Edit</summary>
                          <ActionForm
                            key={e.amount + "-" + e.paid}
                            action={action("edit", e.id)}
                            submit="Save changes"
                          >
                            <CostFields entry={e} date={date} />
                          </ActionForm>
                        </details>
                      )}
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}
      {locked ? (
        <div className={panel}>
          Accounts closed{finance && " by " + book?.closer + " · " + book?.closed}
          {user.role === "owner" && (
            <details>
              <summary className={title}>Reopen accounts</summary>
              <ActionForm action={action("reopen")} submit="Reopen">
                {reason}
              </ActionForm>
            </details>
          )}
        </div>
      ) : (
        finance && (
          <div className={panel}>
            <h2 className="font-semibold">Financial close</h2>
            {issues && <p className="my-2 text-amber-800">Outstanding · {issues}</p>}
            {date <= l.finish ? (
              <p>Available after {l.finish}.</p>
            ) : (
              !issues &&
              (user.role === "owner" || user.role === "accountant") && (
                <ActionForm action={action("close")} submit="Close accounts">
                  <label className="block">
                    <input required name="confirm" type="checkbox" /> I reviewed the totals. Lock this budget
                    and all expenses.
                  </label>
                </ActionForm>
              )
            )}
          </div>
        )
      )}
    </main>
  );
}
