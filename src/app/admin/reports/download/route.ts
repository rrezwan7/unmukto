import { checkAdminApi } from "@/lib/admin-auth";
import { filters } from "@/lib/reports/filters";
import { loadReport } from "@/lib/reports/data";
import { reportExcel } from "@/lib/reports/excel";
import { reportPdf } from "@/lib/reports/pdf";

export async function GET(request: Request) {
  const denied = await checkAdminApi(undefined,"finance");
  if (denied) return denied;
  const params = new URL(request.url).searchParams;
  const format = params.get("format");
  if ((format !== "xlsx" && format !== "pdf") || new Set(params.keys()).size !== params.size) {
    return new Response("Invalid download options", { status: 400 });
  }
  const f = filters(Object.fromEntries(params));
  const report = await loadReport(f);
  if (report.error) return new Response(report.error, { status: 400 });
  const file = format === "pdf" ? await reportPdf(report) : await reportExcel(report);
  return new Response(new Uint8Array(file), { headers: {
    "Content-Type": format === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="unmukto-${f.source}-${f.tab}-${f.period}.${format}"`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  } });
}
