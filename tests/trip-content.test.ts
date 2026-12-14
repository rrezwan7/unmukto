import { test } from "node:test";
import assert from "node:assert/strict";
import { lines, parseGuide, pickupFor } from "../src/lib/trip-content";

function guide(input: Record<string, string>) {
  const form = new FormData();
  for (const [name, value] of Object.entries(input)) form.set(name, value);
  return parseGuide(form);
}

test("blank sections clear cleanly, optional multilingual highlights and FAQs survive", () => {
  const result = guide({ inclusions: " বাস  \r\n\n Hotel ", pickup: " ", faq: "কী নেব? | পানি" });
  assert.ok(result.fields);
  assert.equal(result.fields.pickup, null);
  assert.equal(result.fields.gallery, null);
  assert.deepEqual(lines(result.fields.inclusions), ["বাস", "Hotel"]);
  assert.equal(guide({ faq: "missing answer |  " }).fields, undefined);
  assert.ok(guide({ notes: "a".repeat(6001) }).error);
});
test("accepts gallery links and rejects unsafe paths, traversal and oversized lists", () => {
  assert.ok(guide({ gallery: "https://photos.example/path.jpg\n/images/logo.png" }).fields);
  for (const gallery of [
    "http://example.test/p.png",
    "//example.test",
    "javascript:void(0)",
    "https://me:password@host.test/x",
    "/images/../admin",
    "/images/%2e%2e/api",
    "/images/photo.jpg\n".repeat(9),
  ])
    assert.ok(guide({ gallery }).error, gallery);
});
test("pickup overrides are independent, and times must be local 24 hour clocks", () => {
  const normal = { pickup: "Dhaka", reportingTime: "05:45" };
  assert.deepEqual(pickupFor(normal, { pickup: "Sylhet", reportingTime: null }), {
    pickup: "Sylhet",
    reportingTime: "05:45",
  });
  assert.deepEqual(pickupFor(normal, { pickup: null, reportingTime: "06:30" }), {
    pickup: "Dhaka",
    reportingTime: "06:30",
  });
  for (const reportingTime of ["25:61", "24:00", "9 am"]) assert.ok(guide({ reportingTime }).error);
  assert.ok(guide(normal).fields);
});
