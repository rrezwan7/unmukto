import assert from "node:assert/strict";
import test from "node:test";
import {
  canMark,
  counts,
  findPeople,
  rosterKey,
  scannedBooking,
  voucherCode,
  type Traveller,
} from "../src/lib/boarding";
import QRCode from "qrcode";
import jsQR from "jsqr";
import sharp from "sharp";

const traveller: Traveller = {
  id: 1,
  name: "Afsana Rahman",
  reference: "UM-DEMO-101",
  type: "ADULT",
  phone: "+8801712345678",
  contactOnly: false,
  seat: "A1",
  bus: "Bus A",
  vehicle: 1,
  state: "Waiting",
  revision: 0,
  operator: "",
  at: "",
  completed: false,
};
const group: Traveller[] = [
  traveller,
  {
    ...traveller,
    id: 2,
    name: "নীলা",
    type: "INFANT",
    vehicle: 0,
    seat: "No seat needed",
    contactOnly: true,
    state: "Boarded",
  },
  { ...traveller, id: 3, reference: "UM-DEMO-102", name: "Arif", phone: "", seat: "B3", state: "Absent" },
];

test("boarding counts include infants and keep all statuses distinct", () => {
  assert.deepEqual(counts(group), { boarded: 1, waiting: 1, absent: 1, total: 3 });
  assert.deepEqual(counts([]), { boarded: 0, waiting: 0, absent: 0, total: 0 });
  assert.equal(findPeople(group, "০১৭১২৩৪৫৬৭৮").length, 2);
  assert.deepEqual(findPeople(group, "নীলা"), [group[1]]);
  assert.deepEqual(findPeople(group, "b3"), [group[2]]);
  assert.deepEqual(findPeople(group, "demo-102"), [group[2]]);
});
test("voucher QR decodes only to an exact booking from the selected roster", async () => {
  const code = voucherCode(traveller.reference);
  const image = await QRCode.toBuffer(code, { width: 360, margin: 4 });
  const { data, info } = await sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const decoded = jsQR(new Uint8ClampedArray(data), info.width, info.height);
  assert.equal(decoded?.data, code);
  assert.equal(scannedBooking(group, code), traveller.reference);
  assert.equal(scannedBooking([group[2]], code), undefined);
  assert.equal(scannedBooking(group, code.slice(0, -1)), undefined);
  assert.equal(scannedBooking(group, "https://example.org"), undefined);
  assert.equal(counts(group).waiting, 1);
});
test("a passenger must be reset before a different attendance decision", () => {
  assert(canMark(traveller, "Boarded"));
  assert(canMark(traveller, "Absent"));
  assert(!canMark(traveller, "Waiting"));
  assert(!canMark(traveller, "CONFIRMED"));
  assert(!canMark(group[1], "Absent"));
  assert(!canMark(group[1], "Boarded"));
  assert(canMark(group[1], "Waiting"));
  assert(canMark(group[2], "Waiting"));
  assert(!canMark({ ...traveller, completed: true }, "Boarded"));
});
test("finalization key detects roster, assignment and attendance changes", () => {
  const key = rosterKey(group);
  assert.notEqual(key, rosterKey(group.slice(1)));
  for (const change of [{ seat: "A3" }, { vehicle: 12 }, { revision: 7 }]) {
    assert.notEqual(key, rosterKey([{ ...traveller, ...change }, ...group.slice(1)]));
  }
  assert.equal(key, rosterKey(group.map((p) => ({ ...p, phone: "" }))));
});
