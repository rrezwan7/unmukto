import Link from "next/link";
import { demo } from "@/lib/reports/source";
import type { Source } from "@/lib/customer-directory";
export function CustomerHeader({ source, tasks = false }: { source: Source; tasks?: boolean }) {
  return (
    <>
      {" "}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Customers</h1>
        {!demo.sandbox && (
          <nav aria-label="Customer data" className="flex rounded-xl border bg-white p-1">
            {(["real", "demo"] as const).map((s) => (
              <Link
                key={s}
                href={(tasks ? "/admin/customers/follow-ups?source=" : "/admin/customers?source=") + s}
                aria-current={s === source ? "page" : undefined}
                className={
                  "rounded-lg px-4 py-2 text-sm font-medium " +
                  (s === source ? "bg-emerald-900 text-white" : "")
                }
              >
                {s === "real" ? "Real" : "Demo"}
              </Link>
            ))}
          </nav>
        )}
      </header>
      {source === "demo" && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Demo only · Excluded from real customer totals.
        </p>
      )}
      <nav className="flex gap-5 border-b text-sm font-semibold">
        {["All customers", "Follow-ups"].map((label, i) => (
          <Link
            key={label}
            aria-current={tasks === !!i ? "page" : undefined}
            className={
              "pb-2 " +
              (tasks === !!i ? "border-b-2 border-emerald-800 text-emerald-800" : "text-muted-foreground")
            }
            href={"/admin/customers" + (i ? "/follow-ups" : "") + "?source=" + source}
          >
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}
