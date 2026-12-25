import { display } from "@/lib/reports/financial";
import { margin, type Totals } from "@/lib/reports/profit";
import { box } from "../../customers/shared";
import { DownloadFile } from "../../admin-tools";
export function Summary({ t }: { t: Pick<Totals, "profit" | "expenses" | "revenue"> }) {
  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {Object.entries({
        Revenue: t.revenue,
        Expenses: t.expenses,
        "Operating profit": t.profit,
        Margin: margin(t.profit, t.revenue),
      }).map(([name, value]) => (
        <div className={box + " min-w-0 p-4"} key={name}>
          <dt className="text-sm text-muted-foreground">{name}</dt>
          <dd
            className={
              "mt-1 break-words text-xl font-semibold tabular-nums " +
              (["Margin", "Operating profit"].includes(name)
                ? t.profit < 0
                  ? "text-red-700"
                  : "text-emerald-800"
                : "")
            }
          >
            {display(value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}
export function Files({ query }: { query: string }) {
  return (
    <div className={box + " flex divide-x print:hidden"}>
      {["xlsx", "pdf"].map((format) => (
        <DownloadFile key={format} href={"/admin/reports/expenses/download?" + query + "&format=" + format}>
          {format === "pdf" ? "PDF" : "Excel"}
        </DownloadFile>
      ))}
    </div>
  );
}
