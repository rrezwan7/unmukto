import assert from "node:assert/strict";
import { test } from "node:test";
import { voucherPdf } from "../src/lib/voucher-pdf";

test("vouchers support mixed Bengali and English text and paginate large groups", async () => {
  const pdf = await voucherPdf({
    english: false, completed: false, reference: "UM-TEST", title: "সাজেক Valley",
    departure: "১৫ জানুয়ারি", returnDate: null, total: "৳১,২০০", paid: "৳৫০০", due: "৳৭০০",
    travellers: Array.from({ length: 20 }, (_, i) => ({
      name: "যাত্রী " + i, seat: "Bus A · " + i, stays: ["হোটেল · ১০১", "Second hotel · 203"],
    })),
    days: [{ number: "১", title: "প্রথম দিন", stops: ["Lake", "টিলা"] }],
  });
  const content = pdf.toString("latin1");
  assert.match(content, /^%PDF/);
  assert.ok((content.match(/\/Type \/Page\b/g) ?? []).length >= 2);
  assert.match(content, /%%EOF\s*$/);
});
