import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createServer } from "node:net";
import { encode } from "next-auth/jwt";

let server: ChildProcess;
let base: string;
let serverOutput = "";
const secret = randomBytes(32).toString("hex");
const cookieName = "authjs.session-token";
const customerSecret = randomBytes(32).toString("hex");
const customerCookieName = "unmukto.customer.session";
const readWritePaths = [
  "/api/departures/1/boarding",
  "/api/tours", "/api/departures", "/api/departures/1/pricing",
  "/api/vehicles", "/api/departures/1/vehicles",
  "/api/seat-layouts", "/api/seat-layouts/1/seats",
  "/api/hotels", "/api/hotels/1/rooms",
  "/api/departures/1/hotel-stays", "/api/departures/1/hotel-stays/1/room-assignments",
];
const routes = [
  { path: "/admin/departures/1/review/download?format=pdf", method: "GET" },
  { path: "/api/departures/1/boarding/download?format=pdf", method: "GET" },
  { path: "/api/admin/homepage", method: "PUT" },
  { path: "/api/tours/1/photos", method: "PUT" },
  { path: "/admin/reports/expenses/download?format=pdf", method: "GET" },
  { path: "/admin/departures/1/expenses/receipt?expense=1", method: "GET" },
  { path: "/admin/reports/download?format=xlsx", method: "GET" },
  ...readWritePaths.flatMap((path) => [{ path, method: "GET" }, { path, method: "POST" }]),
  { path: "/api/vehicles/1", method: "PATCH" },
  { path: "/api/seat-layouts/1/seats", method: "PATCH" },
  { path: "/api/departures/1/vehicles/1", method: "DELETE" },
  { path: "/api/hotels/1", method: "PATCH" },
  { path: "/api/hotels/1/rooms/1", method: "PATCH" },
  { path: "/api/departures/1/hotel-stays/1", method: "PATCH" },
  { path: "/api/departures/1/hotel-stays/1/room-allotments", method: "PUT" },
  { path: "/api/departures/1/lodging-holds", method: "PUT" },
];

async function sessionCookie(id: string, maxAge = 3600) {
  const value = await encode({
    secret, salt: cookieName, maxAge,
    token: { name: "Test operator", adminGithubId: id },
  });
  return `${cookieName}=${value}`;
}

before(async () => {
  const listener = createServer();
  await new Promise<void>((resolve) => listener.listen(0, "127.0.0.1", resolve));
  const address = listener.address();
  assert(address && typeof address !== "string");
  const port = address.port;
  await new Promise<void>((resolve) => listener.close(() => resolve()));
  base = `http://localhost:${port}`;
  const env: NodeJS.ProcessEnv = {
    ...process.env, AUTH_SECRET: secret, AUTH_URL: base,
    AUTH_GITHUB_ID: "test-client", AUTH_GITHUB_SECRET: "test-secret",
    AUTH_TRUST_HOST: "true", ADMIN_GITHUB_IDS: "123",
    AUTH_CUSTOMER_SECRET: customerSecret, AUTH_GOOGLE_ID: "customer-client", AUTH_GOOGLE_SECRET: "customer-secret",
  };
  // Denied requests must work even without the booking database configured.
  delete env.DATABASE_URL;
  const mode = process.env.TEST_NEXT_MODE === "start" ? "start" : "dev";
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", mode, "--hostname", "127.0.0.1", "--port", String(port)], {
    env, stdio: ["ignore", "pipe", "pipe"], detached: true,
  });
  server.stdout?.on("data", (chunk) => { serverOutput = (serverOutput + chunk.toString()).slice(-6000); });
  server.stderr?.on("data", (chunk) => { serverOutput = (serverOutput + chunk.toString()).slice(-6000); });
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${base}/login`, { signal: AbortSignal.timeout(10000) });
      if (response.ok) return;
    } catch { /* Wait for the local test server to compile. */ }
    if (server.exitCode !== null) {
      throw new Error(`Test server stopped (exit ${server.exitCode}):\n${serverOutput}`);
    };
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`Test server did not become ready: ${serverOutput}`);
}, { timeout: 100000 });

after(() => {
  if (server?.pid) {
    try { process.kill(-server.pid, "SIGTERM"); } catch { /* Already stopped. */ }
  }
});

test("admin APIs deny anonymous reads and writes before database access", async () => {
  for (const { path, method } of routes) {
    const response = await fetch(`${base}${path}`, { method });
    assert.equal(response.status, 401, `${method} ${path}`);
    assert.equal(response.headers.get("cache-control"), "no-store");
  }
});

test("invalid, expired and non-admin sessions cannot access management APIs", async () => {
  for (const cookie of ["authjs.session-token=forged", await sessionCookie("123", -120), await sessionCookie("456")]) {
    for (const { path, method } of routes) {
      const response = await fetch(`${base}${path}`, { method, headers: { cookie } });
      assert([401, 403].includes(response.status), `${path}: ${response.status}`);
    }
  }
});

test("even an admin session cannot make cross-origin or originless writes", async () => {
  const cookie = await sessionCookie("123");
  for (const { path, method } of routes) {
    if (method === "GET") continue;
    for (const origin of [undefined, "https://evil.example"]) {
      const headers: Record<string, string> = { cookie };
      if (origin) headers.origin = origin;
      const response = await fetch(`${base}${path}`, { method, headers });
      assert.equal(response.status, 403, path);
    }
  }
});

test("admin pages redirect anonymous users and allow an authorized session", async () => {
  for (const path of [
    "/admin", "/admin/setup/team", "/admin/customers", "/admin/customers/account-1", "/admin/customers/follow-ups", "/admin/reports", "/admin/reports/expenses", "/admin/departures/1/expenses", "/admin/departures/1/review", "/admin/bookings", "/admin/bookings/1", "/admin/setup",
    "/admin/tours", "/admin/departures", "/admin/departures/1",
    "/admin/tours/new", "/admin/departures/new",
    "/admin/content/homepage", "/homepage-preview?area=banner&revision=1",
    "/admin/vehicles", "/admin/vehicles/1", "/admin/seat-layouts", "/admin/seat-layouts/1",
    "/admin/hotels", "/admin/hotels/1", "/admin/hotels/1/rooms/1", "/admin/booking-settings"
  ]) {
    const response = await fetch(`${base}${path}`, { redirect: "manual" });
    // Streaming server component redirects may be encoded in an HTTP 200 body.
    if (response.status === 200) assert.match(await response.text(), /NEXT_REDIRECT|http-equiv="refresh"/);
    else {
      assert.equal(response.status, 307);
      assert.equal(response.headers.get("location"), "/login");
    }
  }
  const response = await fetch(`${base}/admin/tours/new`, {
    headers: { cookie: await sessionCookie("123") }, redirect: "manual",
  });
  assert.equal(response.status, 200);
  const body = await response.text();
  assert.match(body, /Create Tour/);
  assert.doesNotMatch(body, /NEXT_REDIRECT/);
});

test("customer and admin sessions are isolated", async () => {
  const customerToken = await encode({
    secret: customerSecret, salt: customerCookieName, maxAge: 3600,
    token: { name: "Test customer", email: "customer@example.test", customerAccountId: 1 },
  });
  const customerCookie = `${customerCookieName}=${customerToken}`;
  const admin = await sessionCookie("123");

  const customerSession = await fetch(`${base}/api/customer-auth/session`, { headers: { cookie: customerCookie } });
  assert.equal(customerSession.status, 200);
  assert.equal((await customerSession.json()).customerAccountId, 1);

  const customerProviders = await fetch(`${base}/api/customer-auth/providers`);
  const customerProviderData = await customerProviders.json();
  assert.deepEqual(Object.keys(customerProviderData), ["google"]);
  assert.equal(customerProviderData.google.callbackUrl, `${base}/api/customer-auth/callback/google`);

  const adminProviders = await fetch(`${base}/api/auth/providers`);
  const providers=await adminProviders.json();
  assert.deepEqual(Object.keys(providers), ["github","google"]);
  assert.equal(providers.google.callbackUrl, `${base}/api/auth/callback/google`);

  const noCustomerSession = await fetch(`${base}/api/customer-auth/session`, { headers: { cookie: admin } });
  assert.equal(await noCustomerSession.json(), null);
  const noAdminAccess = await fetch(`${base}/api/tours`, { headers: { cookie: customerCookie } });
  assert.equal(noAdminAccess.status, 401);
});

test("private trip calendars require customer sign-in", async () => {
  const response = await fetch(base + "/account/bookings/calendar?booking=1");
  assert.equal(response.status, 401);
  assert.match(response.headers.get("cache-control") ?? "", /private, no-store/);
});
