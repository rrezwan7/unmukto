import { checkAdminApi } from "@/lib/admin-auth";
import { tripReview } from "@/lib/trip-review";
import { isDatabaseId } from "@/lib/tour-editor";
import { reportExcel } from "@/lib/reports/excel";
import { reportPdf } from "@/lib/reports/pdf";
import type { ExportReport, Cell } from "@/lib/reports/financial";
import { margin } from "@/lib/reports/profit";
import { sources } from "@/lib/reports/filters";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await checkAdminApi(undefined, "manage");
  if (denied) return denied;
  const id = Number((await params).id);
  const format = new URL(request.url).searchParams.get("format");
  if (!isDatabaseId(id) || !(format === "pdf" || format === "xlsx"))
    return new Response(null, { status: 400 });
  const review = await tripReview(id);
  if (!review) return new Response(null, { status: 404 });
  const { trip, sheet } = review;
  const report: ExportReport = {
    title: "Trip summary",
    f: { tab: "completion" },
    generated: new Date().toLocaleString("en-GB", { timeZone: "Asia/Dhaka" }) + " · Dhaka",
    description: [
      trip.title,
      trip.day,
      "Departure #" + id,
      trip.phase,
      sheet.changed ? "Attendance changed" : sheet.closed ? "Attendance final" : "Attendance not finalized",
    ].join(" / "),
    columns: ["Measure", "Result"],
    groups: review.accounts.map(({ ledger: l, attendance: a, absent, passengers }) => {
      const t = l.totals;
      const rows: Cell[][] = [
        ["Total passengers", passengers],
        ["Boarded", a.boarded],
        ["Absent", a.absent],
        ["Unmarked", passengers - a.boarded - a.absent],
        ["Revenue", t.revenue],
        ["Expenses", t.expenses],
        ["Operating profit", t.profit],
        ["Profit margin", margin(t.profit, t.revenue)],
        ["Customer balance", t.receivable],
        ["Payments under review", t.review],
        ["Refunds due", t.refundDue],
        ["Refunds paid", t.refunded],
        ["Vendor balances", t.owed],
        ["Expenses awaiting approval", l.pending],
        [
          "Accounts",
          l.changed ? "Closed · reconciliation needed" : l.book?.closed ? "Closed" : "Open · provisional",
        ],
        ...absent.map((p) => ["Absent passenger", p.name + " · " + p.reference]),
      ];
      return {
        source: l.source,
        label: sources[l.source],
        summary: [],
        pending: [],
        breakdown: [],
        rows: rows.map((cells) => ({ cells })),
      };
    }),
  };
  const file = format === "pdf" ? await reportPdf(report) : await reportExcel(report);
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type":
        format === "pdf"
          ? "application/pdf"
          : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="trip-summary-' + id + "." + format + '"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
