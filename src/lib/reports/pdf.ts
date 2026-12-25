import path from "node:path";
import PDFDocument from "pdfkit";
import { pdfText } from "../pdf-text";
import { display, type ExportReport } from "./financial";

const green = "#183F33";
const segmenter = new Intl.Segmenter("bn", { granularity: "grapheme" });
const widths = {
  completion:[310,480],
  attendance:[130,128,129,79,65,104,155],
  profit:[175,88,88,88,90,90,70,101],
  monthly:[175,88,88,88,90,90,70,101],
  register:[135,74,75,118,102,76,65,65,80],
  vendors:[135,74,75,118,102,76,65,65,80],
  discounts: [275, 95, 140, 135, 145],
  tours: [175, 88, 52, 96, 95, 94, 95, 95],
  transactions: [95, 110, 110, 115, 72, 108, 92, 88],
  balances: [74, 110, 84, 100, 111, 72, 72, 84, 83],
};

export function reportPdf(report: ExportReport) {
  const doc = new PDFDocument({ autoFirstPage: false, size: "A4", layout: "landscape", margin: 0 });
  const chunks: Buffer[] = [];
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", chunk => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  const run = pdfText(doc);
  const sizes = widths[report.f.tab];
  let page = 0, y = 0;
  function wrap(text: string, width: number, bold = false) {
    const fits = (s: string) => run(s, 0, 0, 9, bold, green, false) <= width;
    const lines: string[] = [];
    let line = "";
    for (const word of text.trim().split(/\s+/u)) {
      const next = line ? line + " " + word : word;
      if (fits(next)) { line = next; continue; }
      if (line) lines.push(line);
      line = "";
      for (const { segment } of segmenter.segment(word)) {
        if (line && !fits(line + segment)) { lines.push(line); line = ""; }
        line += segment;
      }
    }
    return [...lines, line];
  }
  for (const group of report.groups) {
    function start() {
      doc.addPage();
      doc.rect(0, 0, doc.page.width, 55).fill(green);
      doc.save().circle(44, 27, 18).clip()
        .image(path.join(process.cwd(), "public/images/logo.png"), 26, 9, { width: 36, height: 36 }).restore();
      run("Unmukto  /  " + report.title, 73, 16, 16, true, "#ffffff");
      run(group.label + (report.f.tab==="attendance"?"":"  /  BDT"), 587, 10, 11, true, "#F0D099");
      run(report.generated + "  /  " + (++page), 587, 30, 9, false, "#ffffff");
      y = 66;
      for (const line of wrap(report.description, 790)) {
        run(line, 26, y, 9, false, green);
        y += 14;
      }
      y += 6;
    }
    function heading() {
      doc.rect(26, y, 790, 22).fill(green);
      let x = 31;
      report.columns.forEach((name, i) => {
        run(name, x, y + 5, 9, true, "#ffffff");
        x += sizes[i];
      });
      y += 22;
    }
    start();
    const totals = [...group.summary, ...group.pending].map(([name, value]) => name + ": " + display(value));
    const methods = group.breakdown.map(([name, value]) => name + ": " + display(value));
    for (const text of [totals.join("    /    "), ...(methods.length ? ["Collected by method: " + methods.join(" / ")] : [])]) {
      for (const line of wrap(text, 790, true)) {
        run(line, 26, y, 9, true, green);
        y += 16;
      }
    }
    y += 6;
    heading();
    if (!group.rows.length) run("No matching records", 31, y + 10, 10, false, green);
    group.rows.forEach(({ cells }, index) => {
      const lines = cells.map((value, i) => wrap(display(value), sizes[i] - 10));
      const count = Math.max(...lines.map(column => column.length));
      if (y + count * 14 + 8 > 573) { start(); heading(); }
      for (let i = 0; i < count; i++) {
        if (y + 22 > 573) { start(); heading(); }
        if (index % 2 === 0) doc.rect(26, y, 790, 14 + (i === count - 1 ? 8 : 0)).fill("#EFF4EE");
        let x = 31;
        lines.forEach((column, col) => {
          if (column[i]) run(column[i], x, y + 4, 9, false, green);
          x += sizes[col];
        });
        y += 14;
      }
      y += 8;
    });
  }
  doc.end();
  return finished;
}
