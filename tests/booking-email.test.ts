import assert from "node:assert/strict";
import { test } from "node:test";
import { bookingEmail, deliverNotice } from "../src/lib/booking-email";

const trip = { reference: "UM-123", tour: "সাজেক <b>Hill</b> & Lake", departure: "18 Dec 2026", paid: "500.00", due: "700.00" };
const config = { origin: "https://unmukto.example", key: "fake", from: "info@example.test" };

test("email distinguishes payment review from confirmation and escapes tour content", () => {
  const pending = bookingEmail({ kind: "submitted", paymentId: 2, amount: "500" }, trip, config.origin);
  assert.match(pending.subject, /under review/);
  assert.doesNotMatch(pending.text, /Booking confirmed/);
  assert.match(pending.html, /সাজেক &lt;b&gt;Hill&lt;\/b&gt; &amp; Lake/);
  const confirmed = bookingEmail({ kind: "confirmed" }, trip, config.origin);
  assert.match(confirmed.text, /৳700.00/);
  assert.match(confirmed.text, /account\/bookings\?checkout=UM-123/);
  assert.match(confirmed.text, /বুকিং নিশ্চিত হয়েছে/);
});

test("cancellation and refund notices distinguish pending and paid amounts", () => {
  const cancellation = bookingEmail({ kind: "cancelled", amount: "300.00" }, trip, config.origin);
  const refund = bookingEmail({ kind: "refunded", amount: "300.00" }, trip, config.origin);
  assert.match(cancellation.text, /৳300.00/);
  assert.doesNotMatch(cancellation.text, /completed refund/);
  assert.match(refund.text, /completed refund/);
  assert.match(refund.html, /tab=history#UM-123/);
});

test("a delivery retry uses one stable key and the same recipient and body", async () => {
  const requests: RequestInit[] = [];
  const sent = await deliverNotice({ kind: "submitted", paymentId: 9, amount: "700" }, trip, "customer@example.test", config,
    async (_url, init) => {
      requests.push(init!);
      return new Response(null, { status: requests.length === 1 ? 503 : 200 });
    });
  assert.equal(sent, true);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].body, requests[1].body);
  assert.deepEqual(requests[0].headers, requests[1].headers);
  assert.equal(new Headers(requests[0].headers).get("Idempotency-Key"), "UM-123-submitted-9");
  const payload = JSON.parse(String(requests[0].body));
  assert.deepEqual(payload.to, ["customer@example.test"]);
  const [logo] = payload.attachments;
  assert.equal(logo.filename, "logo.png");
  assert.ok(payload.html.includes(`src="cid:${logo.content_id}"`));
  assert.ok(logo.content.startsWith("iVBORw0KGgo"));
});
