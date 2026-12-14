import "server-only";

// The owner identified this pre-demo booking as a test. Match the immutable
// reference fingerprint on any database, never a reusable numeric primary key.
export const legacyTest = "d16fa539cd026e092b805f92e8327931377717be6f13b9a11b1a8cfdf33049a0";

// Shared SQL parameters for financial reports and dashboard totals.
export const demo = {
  sandbox: process.env.UNMUKTO_DEMO === "true",
  tour: "demo-%",
  booking: "^(UM-DEMO-|DEV-SEAT-TEST-)",
  reservation: "demo-%",
};
