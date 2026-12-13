import { readFile } from "node:fs/promises";
import path from "node:path";

const logoId = "unmukto-logo";

export type BookingNotice =
  | { kind: "held" | "confirmed" | "released" }
  | { kind: "submitted" | "verified" | "rejected" | "returned"; paymentId: number; amount: string }
  | { kind: "cancelled" | "refunded"; amount: string };

const messages = {
  held: ["Reservation held temporarily", "সাময়িকভাবে সংরক্ষিত", "Your booking still needs confirmation. Check the hold deadline in My bookings.", "বুকিং এখনও নিশ্চিত হয়নি। আমার বুকিং পাতায় সংরক্ষণের মেয়াদ দেখুন।"],
  submitted: ["Payment under review", "পেমেন্ট যাচাই চলছে", "We received your payment details. Please do not send the same payment again.", "পেমেন্টের তথ্য পেয়েছি। একই টাকা আবার পাঠাবেন না।"],
  confirmed: ["Booking confirmed", "বুকিং নিশ্চিত হয়েছে", "Your voucher is available in My bookings. Please settle any balance before departure.", "আমার বুকিং থেকে ভাউচার ডাউনলোড করুন। বাকি টাকা যাত্রার আগে পরিশোধ করুন।"],
  verified: ["Balance payment verified", "বাকি টাকা যাচাই হয়েছে", "You can download your updated voucher in My bookings.", "আমার বুকিং থেকে হালনাগাদ ভাউচার ডাউনলোড করুন।"],
  rejected: ["Payment details need attention", "পেমেন্টের তথ্য যাচাই করা যায়নি", "Check the transaction details or contact the team before sending more money.", "আবার টাকা পাঠানোর আগে তথ্য যাচাই করুন বা আমাদের সাথে যোগাযোগ করুন।"],
  returned: ["Transfer returned", "পেমেন্ট ফেরত দেওয়া হয়েছে", "Our team recorded the return of this transfer.", "এই পেমেন্ট ফেরতের তথ্য নথিভুক্ত হয়েছে।"],
  cancelled: ["Booking cancelled", "বুকিং বাতিল হয়েছে", "The refund amount is shown below. Track any refund in My bookings.", "ফেরতের পরিমাণ নিচে দেখুন। ফেরতের অবস্থা আমার বুকিং পাতায় দেখা যাবে।"],
  refunded: ["Refund recorded", "টাকা ফেরত দেওয়া হয়েছে", "Our team recorded the completed refund.", "টাকা ফেরত দেওয়ার তথ্য নথিভুক্ত হয়েছে।"],
  released: ["Reservation released", "সংরক্ষণ ছেড়ে দেওয়া হয়েছে", "The unpaid hold was released. Please do not send money.", "অপরিশোধিত বুকিংয়ের সংরক্ষণ শেষ হয়েছে। টাকা পাঠাবেন না।"],
} as const;

function escapeHtml(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

type Summary = { reference: string; tour: string; departure: string; paid: string; due: string };

export function bookingEmail(event: BookingNotice, booking: Summary, origin: string, includeLogo = false) {
  const [title, bn, body, bnBody] = messages[event.kind];
  const link = new URL("/account/bookings", origin);
  if (event.kind === "cancelled" || event.kind === "released" || event.kind === "refunded") {
    link.searchParams.set("tab", "history");
    link.hash = booking.reference;
  } else {
    link.searchParams.set("checkout", booking.reference);
  }
  const details = [booking.tour, booking.reference, "Departure / যাত্রা · " + booking.departure];
  if ("amount" in event) {
    const refund = event.kind === "cancelled" || event.kind === "refunded" || event.kind === "returned";
    details.push((refund ? "Refund / ফেরত" : "Payment / পেমেন্ট") + " · ৳" + event.amount);
  }
  if (event.kind === "confirmed" || event.kind === "verified") {
    details.push("Verified / যাচাই করা · ৳" + booking.paid, "Balance / বাকি · ৳" + booking.due);
  }
  return {
    subject: `Unmukto · ${title} · ${booking.reference}`,
    text: [title, bn, ...details, body, bnBody, link.href].join("\n"),
    html: `<div style="max-width:540px;margin:auto;padding:24px;background:#f7f7ee;color:#193d32;font:16px/1.6 sans-serif">
      ${includeLogo ? `<img src="cid:${logoId}" alt="" width="60" height="60" style="vertical-align:middle;border-radius:50%;margin-right:10px">` : ""}
      <b style="letter-spacing:2px">UNMUKTO.</b>
      <h2>${title}<br><span lang="bn">${bn}</span></h2>
      <div style="background:white;padding:16px;border-radius:12px">${details.map(escapeHtml).join("<br>")}</div>
      <p>${body}</p><p lang="bn">${bnBody}</p>
      <a style="display:inline-block;padding:12px 16px;border-radius:8px;background:#254f3e;color:white" href="${escapeHtml(link.href)}">My bookings · আমার বুকিং</a></div>`,
  };
}

export async function deliverNotice(
  event: BookingNotice, booking: Summary, email: string,
  config: { origin: string; key: string; from: string }, send = fetch,
) {
  const id = [booking.reference, event.kind, "paymentId" in event ? event.paymentId : 0].join("-");
  const logo = await readFile(path.join(process.cwd(), "public/images/logo.png"), "base64").catch(() => null);
  const message = bookingEmail(event, booking, config.origin, Boolean(logo));
  const body = JSON.stringify({
    from: config.from, to: [email], ...message,
    attachments: logo ? [{ filename: "logo.png", content_id: logoId, content: logo }] : undefined,
  });
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await send("https://api.resend.com/emails", {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(5000),
        headers: { Authorization: "Bearer " + config.key, "Content-Type": "application/json", "Idempotency-Key": id },
        body,
      });
      if (response.ok) return true;
      if (response.status < 500 && response.status !== 429) return false;
    } catch {
      // A timeout may follow acceptance. Retry with the identical payload and key.
    }
    if (!attempt) await new Promise(resolve => setTimeout(resolve, 1000));
  }
  return false;
}
