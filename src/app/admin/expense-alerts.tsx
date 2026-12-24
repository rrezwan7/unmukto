import { db } from "@/prisma/db";
import { today, dataSource } from "@/lib/reports/ledgers";
import Link from "next/link";

export async function ExpenseAlerts() {
  const source = dataSource(null);
  const [counts] = await db.runtime().query(
    db.raw.sql`
 SELECT count(*) FILTER(WHERE state='pending')::int AS approvals,
 count(*) FILTER(WHERE state='approved' AND amount>paid AND "dueOn"<${today()})::int AS overdue
 FROM "TripExpense" e JOIN "TripLedger" l ON e."ledgerId"=l.id WHERE l.demo=${source === "demo"}::boolean AND l."closedAt" IS NULL
 `
      .returnsRow({ approvals: "pg/int4@1", overdue: "pg/int4@1" })
      .build(),
  );
  if (!counts.approvals && !counts.overdue) return null;
  return (
    <Link
      className="block rounded-xl bg-amber-50 p-3 text-sm text-amber-900"
      href={"/admin/reports/expenses?source=" + source + "&view=" + (counts.approvals ? "profit" : "vendors")}
    >
      {source === "demo" ? "Demo · " : ""}Expenses ·{" "}
      {[
        counts.approvals ? counts.approvals + " awaiting approval" : "",
        counts.overdue ? counts.overdue + " overdue vendor payments" : "",
      ]
        .filter(Boolean)
        .join(" · ")}{" "}
      →
    </Link>
  );
}
