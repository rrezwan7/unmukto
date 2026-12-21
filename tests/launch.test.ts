import test from "node:test";
import assert from "node:assert/strict";
import { stageOf, visible, missingSetup, type LaunchDate } from "../src/lib/launch";

const ready: LaunchDate = {
  id: 1,
  day: "2027-01-01",
  listed: true,
  enabled: true,
  priced: true,
  paid: true,
  rooms: true,
  vehicle: true,
  overnight: false,
  lodging: false,
  holds: false,
  allotted: false,
};

test("legacy archived tours stay private and coming soon is visible", () => {
  assert.equal(stageOf({ publication: "published", isActive: false }), "archived");
  assert.equal(stageOf({ publication: "draft", isActive: false }), "draft");
  assert.equal(stageOf({ publication: "unknown", isActive: true }), "draft");
  assert.ok(visible("coming") && visible("published"));
  assert.ok(!visible("paused") && !visible("draft") && !visible("archived"));
});
test("only paid departures need payment instructions", () => {
  assert.deepEqual(missingSetup(ready, true), []);
  assert.deepEqual(missingSetup({ ...ready, paid: false }, false), []);
  assert.equal(missingSetup(ready, false)[0].anchor, "#payments");
  assert.equal(missingSetup({ ...ready, priced: false, vehicle: false, rooms: false }, true).length, 3);
});
test("overnight stays are reminders unless lodging holds require inventory", () => {
  const overnight = { ...ready, overnight: true };
  assert.equal(missingSetup(overnight, true)[0].required, false);
  const holds = { ...overnight, holds: true, lodging: true };
  assert.equal(missingSetup(holds, true)[0].required, true);
  assert.deepEqual(missingSetup({ ...holds, allotted: true }, true), []);
});
