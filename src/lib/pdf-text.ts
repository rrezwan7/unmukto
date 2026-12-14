import path from "node:path";

export function pdfText(doc: PDFKit.PDFDocument) {
  doc.registerFont("bn", path.join(process.cwd(), "assets/fonts/NotoSansBengali-Regular.ttf"));
  doc.registerFont("bnBold", path.join(process.cwd(), "assets/fonts/NotoSansBengali-Bold.ttf"));
  // Keep Indic clusters together, including in mixed-language passenger names.
  function run(text: string, x: number, top: number, size: number, bold: boolean, color: string, draw = true) {
    const start = x;
    for (const part of text.match(/[\u0980-\u09ff\u0964\u200c\u200d]+|[^\u0980-\u09ff\u0964\u200c\u200d]+/gu) ?? []) {
      const bn = /[\u0980-\u09ff\u0964]/u.test(part);
      doc.font(bn ? (bold ? "bnBold" : "bn") : (bold ? "Helvetica-Bold" : "Helvetica")).fontSize(size);
      if (draw) doc.fillColor(color).text(part, x, top + (bn ? 0 : size * 0.16), { lineBreak: false });
      x += doc.widthOfString(part);
    }
    return x - start;
  }

  return run;
}
