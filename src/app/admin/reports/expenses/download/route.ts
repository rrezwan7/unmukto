import { checkAdminApi } from "@/lib/admin-auth";
import { expenseReport } from "@/lib/reports/expense-report";
import { reportExcel } from "@/lib/reports/excel";
import { reportPdf } from "@/lib/reports/pdf";

export async function GET(request: Request) {
  const denied = await checkAdminApi(undefined, "finance");
  if (denied) return denied;
  const params = new URL(request.url).searchParams;
  const format = params.get("format");
  if ((format !== "xlsx" && format !== "pdf") || new Set(params.keys()).size !== params.size) {
    return new Response("Invalid download options", { status: 400 });
  }
  const { report, source, view, month, items } = await expenseReport(Object.fromEntries(params));
  if (!items.length) return new Response("No matching trips", { status: 404 });
  const file = format === "pdf" ? await reportPdf(report) : await reportExcel(report);
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type":
        format === "pdf"
          ? "application/pdf"
          : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="unmukto-${source}-${view}-${month || "all"}.${format}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
