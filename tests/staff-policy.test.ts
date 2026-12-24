import assert from "node:assert/strict";
import test from "node:test";
import {
  allows,
  isRole,
  staffIdentity,
  staffSessionMatches,
  type Role,
  type Permission,
} from "../src/lib/staff-policy";

test("only owners manage access and defaults, coordinators are scoped to assigned departures", () => {
  const capabilities: Permission[] = [
    "staff",
    "owner",
    "manage",
    "customers",
    "bookings",
    "finance",
    "assign",
    "trip",
  ];
  const expected: Record<Role, Permission[]> = {
    owner: capabilities,
    manager: capabilities.filter((k) => k !== "owner"),
    booking: ["staff", "customers", "bookings", "assign"],
    accountant: ["staff", "bookings", "finance"],
    coordinator: ["staff", "assign", "trip"],
  };
  for (const role of Object.keys(expected) as Role[]) {
    const user = { role, actor: "test", name: "Test", departures: [23] };
    assert.deepEqual(
      capabilities.filter((p) => allows(user, p, 23)),
      expected[role],
    );
    if (role === "coordinator")
      for (const id of [undefined, 22])
        assert.deepEqual(
          capabilities.filter((p) => allows(user, p, id)),
          ["staff"],
        );
  }
  for (const role of ["owner", "__proto__", "invalid", ""]) assert(!isRole(role));
});
test("Google staff sign-in requires verified email and a matching provider subject", () => {
  const good = { email: "  Staff@Example.com ", email_verified: true, sub: "123" };
  assert.deepEqual(staffIdentity("google", "123", good), { email: "staff@example.com", subject: "123" });
  assert.equal(staffIdentity("google", "123", { ...good, email_verified: false }), null);
  assert.equal(staffIdentity("google", "124", good), null);
  assert.equal(staffIdentity("github", "123", good), null);
});
test("membership changes, deactivation and demo data invalidate staff sessions", () => {
  const member = { role: "manager", revision: 2, subject: "123", active: true, demo: false };
  assert(staffSessionMatches(member, 2, "123"));
  assert(!staffSessionMatches(member, 1, "123"));
  assert(!staffSessionMatches(member, 2, "124"));
  for (const override of [{ active: false }, { demo: true }, { role: "owner" }, { subject: null }])
    assert(!staffSessionMatches({ ...member, ...override }, 2, "123"));
});
