import QRCode from "qrcode";
import { voucherCode } from "./boarding";
import { pdfText } from "./pdf-text";
import path from "node:path";
import PDFDocument from "pdfkit";

export type Voucher = {
  english: boolean;
  completed: boolean;
  reference: string;
  title: string;
  departure: string;
  returnDate: string | null;
  total: string;
  savings?: string;
  instructions?: string[];
  mapUrl?: string | null;
  paid: string;
  due: string;
  travellers: { name: string; seat: string; stays: string[] }[];
  days: { number: string; title: string; stops: string[] }[];
};

const green = "#183F33";
const muted = "#476154";
const gold = "#DFA858";
const left = 42;
const width = 511;
const segmenter = new Intl.Segmenter("bn", { granularity: "grapheme" });

export async function voucherPdf(data: Voucher) {
  const en = data.english;
  const doc = new PDFDocument({ autoFirstPage: false, size: "A4", margin: 0, info: {
    Title: "Unmukto · " + data.reference, Author: "Unmukto",
  } });
  const run = pdfText(doc);
  const chunks: Buffer[] = [];
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", chunk => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  let y = 0;
  let page = 0;

  function newPage() {
    doc.addPage();
    page++;
    doc.rect(0, 0, doc.page.width, 76).fill(green);
    doc.rect(0, 76, doc.page.width, 3).fill(gold);
    doc.save().circle(left + 25, 38, 25).clip()
      .image(path.join(process.cwd(), "public/images/logo.png"), left, 13, { width: 50, height: 50 })
      .restore();
    run("UNMUKTO.", left + 62, 23, 20, true, "#ffffff");
    run(en ? "BOOKING VOUCHER" : "বুকিং ভাউচার", 380, 16, 11, true, "#F0D099");
    run(data.reference, 380, 36, 12, true, "#ffffff");
    doc.moveTo(left, 792).lineTo(553, 792).strokeColor("#D6DED5").stroke();
    run(en ? "Check My bookings for the latest status and assignments." : "হালনাগাদ তথ্য ও বরাদ্দের জন্য আমার বুকিং দেখুন।", left, 803, 10, false, muted);
    run(String(page), 536, 803, 10, true, green);
    y = 100;
  }
  function space(height: number) {
    if (y + height > 780) newPage();
  }
  function line(text: string, size = 11, bold = false, color = green, indent = 0) {
    const measure = (s: string) => run(s, 0, 0, size, bold, color, false);
    const limit = width - indent;
    let current = "";
    function flush() {
      if (!current) return;
      space(size + 8);
      run(current, left + indent, y, size, bold, color);
      y += size + 8;
      current = "";
    }
    for (const word of text.trim().split(/\s+/u)) {
      const candidate = current ? current + " " + word : word;
      if (measure(candidate) <= limit) {
        current = candidate;
        continue;
      }
      flush();
      if (measure(word) <= limit) current = word;
      else for (const { segment } of segmenter.segment(word)) {
        if (measure(current + segment) > limit) flush();
        current += segment;
      }
    }
    flush();
  }
  function section(title: string) {
    space(90);
    y += 14;
    doc.rect(left, y, 4, 16).fill(gold);
    line(title, 13, true, green, 12);
    y += 6;
  }

  newPage();
  if (!data.completed) {
    const qr = await QRCode.toBuffer(voucherCode(data.reference), {width:360, margin:4});
    doc.image(qr, left + width - 86, y - 8, {width:86});
    run(en ? "Passenger check-in" : "যাত্রী চেক-ইন", left, y + 14, 13, true, green);
    run(en ? "Show this code when boarding." : "ওঠার সময় এই কোডটি দেখান।", left, y + 39, 11, false, muted);
    y += 92;
  }
  line(data.completed ? (en ? "COMPLETED" : "সম্পন্ন") : (en ? "CONFIRMED" : "নিশ্চিত"), 11, true, "#267252");
  line(data.title, 20, true);
  line((en ? "Departure" : "যাত্রা") + " · " + data.departure, 12);
  if (data.returnDate) line((en ? "Return" : "ফেরা") + " · " + data.returnDate, 12);
  if (data.instructions?.length || data.mapUrl) {
    section(en ? "Travel instructions" : "যাত্রার নির্দেশনা");
    for (const item of data.instructions ?? []) line(item);
    if (data.mapUrl) {
      space(22);
      doc.link(left,y,width,19,data.mapUrl);
      line(en ? "Open Google Maps" : "গুগল ম্যাপ খুলুন",11,true,"#167353");
    }
  }
  line(en ? "All times are Bangladesh local time." : "সব সময় বাংলাদেশ সময় অনুযায়ী।", 10, false, muted);
  if (data.savings) line(data.savings, 11, true, green);
  space(85);
  y += 9;
  doc.roundedRect(left, y, width, 64, 9).fill("#EDF3EB");
  const amounts = [[en ? "Total fare" : "মোট ভাড়া", data.total], [en ? "Verified" : "যাচাই করা", data.paid], [en ? "Balance due" : "বাকি", data.due]];
  amounts.forEach(([label, value], i) => {
    const x = left + 15 + 168 * i;
    run(label, x, y + 10, 10, false, muted);
    run(value, x, y + 29, 15, true, green);
  });
  y += 72;
  section(en ? "Travellers & assignments" : "যাত্রী ও বরাদ্দ");
  for (const traveller of data.travellers) {
    space(48);
    line(traveller.name + (en ? "   ·   Seat " : "   ·   আসন ") + traveller.seat, 12, true);
    for (const stay of traveller.stays) line(stay, 11, false, muted, 12);
    y += 7;
  }
  if (data.days.length) section(en ? "Itinerary" : "ভ্রমণসূচি");
  for (const day of data.days) {
    space(48);
    line((en ? "Day " : "দিন ") + day.number + " · " + day.title, 12, true);
    if (day.stops.length) line(day.stops.join("  /  "), 11, false, muted, 12);
    y += 7;
  }
  doc.end();
  return finished;
}
