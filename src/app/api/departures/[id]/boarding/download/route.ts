import { checkAdminApi } from "@/lib/admin-auth";
import { loadBoarding } from "@/lib/boarding-server";
import { counts } from "@/lib/boarding";
import { isDatabaseId } from "@/lib/tour-editor";
import { reportExcel } from "@/lib/reports/excel";
import { reportPdf } from "@/lib/reports/pdf";
import type { ExportReport } from "@/lib/reports/financial";
import { demo } from "@/lib/reports/source";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const denied = await checkAdminApi(undefined, "assign", id);
  if (denied) return denied;
  const format = new URL(request.url).searchParams.get("format");
  if (!isDatabaseId(id) || !(format === "xlsx" || format === "pdf"))
    return new Response(null, { status: 400 });
  const sheet = await loadBoarding(id);
  if (!sheet) return new Response(null, { status: 404 });
  const { boarded, waiting, absent, total } = counts(sheet.people);
  const report: ExportReport = {
    f: { tab: "attendance" },
    title: "Passenger attendance",
    generated: new Date().toLocaleString("en-GB", { timeZone: "Asia/Dhaka" }) + " · Dhaka",
    description: [
      sheet.title,
      "Departure #" + id,
      total + " passengers",
      boarded + " boarded",
      waiting + " waiting",
      absent + " absent",
      sheet.closed ? "Finalized by " + sheet.operator + " · " + sheet.at : "",
      sheet.changed ? "Roster changed after close" : "",
    ]
      .filter(Boolean)
      .join("  /  "),
    columns: ["Passenger", "Booking", "Vehicle", "Seat", "Status", "Dhaka time", "Recorded by"],
    groups: [
      {
        source: demo.sandbox ? "demo" : "real",
        label: (demo.sandbox ? "Demo · " : "") + (sheet.closed ? "Final" : "In progress"),
        summary: [],
        pending: [],
        breakdown: [],
        rows: sheet.people.map((p) => ({
          cells: [p.name, p.reference, p.bus || "—", p.seat, p.state, p.at || "—", p.operator || "—"],
        })),
      },
    ],
  };
  const file = format === "pdf" ? await reportPdf(report) : await reportExcel(report);
  return new Response(new Uint8Array(file), {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type":
        format === "pdf"
          ? "application/pdf"
          : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="attendance-' + id + "." + format + '"',
      "X-Content-Type-Options": "nosniff",
    },
  });
}
