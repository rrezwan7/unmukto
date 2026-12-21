import test from "node:test";
import assert from "node:assert/strict";
import {
  followUps,
  reminderTime,
  localInput,
  draftText,
  parseBrief,
  briefLines,
} from "../src/lib/follow-ups";
import { customers, directory, matches, contactNumber, type RecordRow } from "../src/lib/customer-directory";

const now = Date.parse("2026-12-21T00:00:00Z");
const row: RecordRow = {
  key: "account-1",
  name: "Lina",
  phone: "+880 1712-345678",
  email: "lina@example.test",
  contact: "Lina Akter",
  bookingEmail: "family@example.test",
  joined: "2026-12-12",
  id: 1,
  departureId: 1,
  reference: "UM-123",
  title: "Sajek",
  departure: "2026-12-30",
  created: "2026-12-12",
  activity: "2026-12-15",
  status: "CONFIRMED",
  guests: 2,
  fare: "1200",
  original: "1500",
  discount: "300",
  offer: "TRIP",
  paid: "500.25",
  due: "699.75",
  pending: "200.50",
  refund: "0",
  refunded: false,
  lastPayment: "PENDING",
};
const build = (rows: RecordRow[]) => customers(rows, new Map(), now);

test("separate guests and accounts with identical contact information", () => {
  const people = build([
    row,
    { ...row, key: "guest-2", id: 2 },
    { ...row, key: "guest-3", id: 3 },
    { ...row, key: "account-2", id: 4 },
  ]);
  assert.equal(people.length, 4);
  assert.equal(directory(people, "guest", "recent", "", "2026-12").results.length, 2);
  assert.equal(contactNumber(row.phone), "8801712345678");
  assert.equal(contactNumber("not a number"), "");
  for (const q of ["০১৭১২৩৪৫৬৭৮", "01712-345678", "UM-12", "lina", "family@example.test"])
    assert(matches(people[0], q));
});
test("verified payments and recorded refunds remain separate and pending transfers reduce collectible dues per booking", () => {
  const [c] = build([
    row,
    { ...row, id: 2, status: "CANCELLED", refund: "300", refunded: true },
    { ...row, id: 3, status: "CANCELLED", refund: "50" },
  ]);
  assert.equal(c.paid, BigInt(150075));
  assert.equal(c.refunded, BigInt(30000));
  assert.equal(c.outstanding, BigInt(49925));
  assert.equal(c.confirmed, 1);
  assert.deepEqual(
    c.bookings.map((b) => b.tab),
    ["upcoming", "cancelled", "cancelled"],
  );
});
test("only confirmed or completed bookings count toward returning customer status", () => {
  const list = build([
    row,
    { ...row, id: 2, joined: "2026-11-10", status: "COMPLETED" },
    { ...row, id: 3, key: "guest-3", status: "EXPIRED" },
    { ...row, id: 0, key: "account-4" },
  ]);
  const { counts, results } = directory(list, "all", "paid", "", "2026-12");
  assert.deepEqual(counts, { all: 3, returning: 1, new: 2, dues: 1 });
  assert.equal(results[0].completed, 1);
  assert.equal(results[0].bookings[1].tab, "past");
  assert.equal(list[2].bookings.length, 0);
  assert.equal(list[1].outstanding, BigInt(0));
});

test("follow-up tasks only count confirmed trips within 72 hours, exclude pending funds", () => {
  const people = build([
    { ...row, departure: new Date(now + 72 * 3600000).toISOString() },
    { ...row, id: 2, status: "CANCELLED", departure: new Date(now + 1000).toISOString() },
    { ...row, id: 3, pending: "699.75", departure: new Date(now + 72 * 3600000 + 1).toISOString() },
    { ...row, id: 4, status: "PENDING", departure: new Date(now + 5000).toISOString() },
  ]);
  const task = {
    id: 1,
    body: "Call",
    revision: 0,
    fileKey: "real:account-1",
    dueAt: new Date(now).toISOString(),
  };
  const list = followUps(people, [task, { ...task, id: 2, dueAt: new Date(now + 1000).toISOString() }], now);
  assert.deepEqual(
    list.balance.map((r) => r.booking?.outstanding),
    [BigInt(49925)],
  );
  assert.deepEqual(
    list.departure.map((r) => r.booking?.id),
    [1],
  );
  assert.deepEqual(
    list.scheduled.map((r) => r.reminder?.id),
    [2],
  );
  assert.deepEqual(
    list.overdue.map((r) => r.reminder?.id),
    [1],
  );
});
test("Dhaka follow-ups reject invalid dates and past times", () => {
  assert.equal(localInput(now), "2026-12-21T06:00");
  assert.equal(reminderTime("2026-12-22T05:00", now), "2026-12-21T23:00:00.000Z");
  for (const t of ["2026-12-21T06:00", "2027-02-30T18:00", "2027-01-02T25:00", ""])
    assert.equal(reminderTime(t, now), null);
});
test("traveller instructions accept Google Maps links and avoid lookalike sites", () => {
  const form = new FormData();
  for (const url of [
    "https://maps.google.com.example.org",
    "javascript:alert(1)",
    "https://google.com/url?q=bad",
  ]) {
    form.set("mapUrl", url);
    assert(parseBrief(form).error);
  }
  form.set("mapUrl", "https://maps.app.goo.gl/example");
  form.set("phone", "01700000001");
  form.set("packing", "Jacket");
  const brief = parseBrief(form).fields!;
  assert(brief);
  assert.deepEqual(briefLines(brief, true), ["Coordinator · 01700000001", "Bring · Jacket"]);
  assert.match(briefLines(brief, false)[1], /সঙ্গে আনুন/);
});
test("drafts use booking-specific balances and pickup in both languages", () => {
  const t = {
    id: 1,
    ref: "UM-123",
    name: "Lina",
    date: "24 Dec",
    title: "Sajek",
    due: "৳500",
    phone: "",
    time: "06:30",
    pickup: "Kamalapur",
    map: "https://maps.app.goo.gl/example",
  };
  for (const en of [true, false]) {
    assert.match(draftText(t, "balance", en), /৳500/);
    assert.match(draftText(t, "departure", en), /06:30/);
    assert.match(draftText(t, "pickup", en), /Kamalapur/);
    assert.match(draftText(t, "confirmation", en), en ? /confirmed/ : /নিশ্চিত/);
    assert.equal(draftText(t, "custom", en), "");
  }
});
