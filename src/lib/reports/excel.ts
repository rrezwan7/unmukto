import write from "write-excel-file/node";
import type { Cell, ExportReport } from "./financial";

function cell(value: Cell) {
  if (typeof value === "bigint") {
    // Excel stores only 15 significant digits. Preserve larger amounts as text.
    if (value.toString().replace("-", "").length > 15) {
      return { value: value.toString().replace(/(..)$/, ".$1"), type: String };
    }
    return { value: Number(value) / 100, type: Number, format: "#,##0.00" };
  }
  // Explicit text also preserves leading zeroes and formula-like references.
  return typeof value === "number" ? { value, type: Number } : { value, type: String, wrap: true };
}

export function reportExcel(report: ExportReport) {
  const heading = (value: string) => ({
    value, type: String, fontWeight: "bold" as const, textColor: "#FFFFFF", backgroundColor: "#183F33",
  });
  return write(report.groups.map(group => ({
    sheet: group.label,
    columns: report.columns.map(name => ({ width: ["Measure", "Result", "Tour", "Customer", "Booking", "Reference", "Offer"].includes(name) ? 32 : 22 })),
    data: [
      [{ ...heading("Unmukto · " + report.title + " · " + group.label + (report.f.tab==="attendance"?"":" (BDT)")), span: report.columns.length }],
      [{ value: report.description, span: report.columns.length, wrap: true }],
      [{ value: report.generated, span: report.columns.length }],
      ...[...group.summary, ...group.pending].map(([name, amount]) => [name, cell(amount)]),
      ...(group.breakdown.length ? [[heading("Method"), heading("Collected (BDT)")],
        ...group.breakdown.map(([name, amount]) => [name, cell(amount)])] : []),
      [],
      report.columns.map(heading),
      ...group.rows.map(row => row.cells.map(cell)),
    ],
  }))).toBuffer();
}
