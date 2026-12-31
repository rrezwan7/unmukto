export const roles = {
  manager: ["Manager", "Tours, website, customers, bookings, payments and reports."],
  booking: ["Booking Officer", "Reservations, customer follow-ups, seating, rooms and passenger check-in."],
  coordinator: [
    "Tour Coordinator",
    "Assigned trips only, including instructions, passenger lists, seating, rooms, check-in and expense submissions.",
  ],
  accountant: ["Accountant", "Booking balances, payment review, refunds and financial reports."],
  owner: ["Owner", "Full access, including team permissions, booking settings and payment settings."],
} as const;
export type StaffRole = keyof typeof roles;
export type Role = StaffRole;
export type Operator = { role: Role; actor: string; name: string; departures: number[] };
export function isRole(role: unknown): role is StaffRole {
  return typeof role === "string" && Object.hasOwn(roles, role);
}
export const roleName = (role: Role) => roles[role][0];

export function ownerGrantError(email: string, confirmation: unknown) {
  if (!/^[^@\s]+@gmail\.com$/.test(email)) return "Use a Gmail address for Owner access.";
  if (typeof confirmation !== "string" || confirmation.trim().toLowerCase() !== email)
    return "Retype the same Gmail address to confirm full Owner access.";
  return null;
}
export type Permission =
  "staff" | "owner" | "manage" | "customers" | "bookings" | "finance" | "assign" | "trip";
export function allows(user: Operator, permission: Permission, departureId?: number) {
  const role = user.role;
  if (role === "owner") return true;
  if (permission === "owner") return false;
  if (role === "manager" || permission === "staff") return true;
  if (role === "coordinator")
    return (
      (permission === "assign" || permission === "trip") &&
      !!departureId &&
      user.departures.includes(departureId)
    );
  if (role === "booking") return ["bookings", "customers", "assign"].includes(permission);
  return role === "accountant" && (permission === "bookings" || permission === "finance");
}
export function staffIdentity(
  provider: string,
  accountId: string,
  profile?: { sub?: string | null; email?: string | null; email_verified?: boolean | null },
) {
  const email = profile?.email?.trim().toLowerCase();
  if (
    provider !== "google" ||
    !accountId ||
    accountId !== profile?.sub ||
    profile.email_verified !== true ||
    !email ||
    email.length > 254
  )
    return null;
  return { email, subject: accountId };
}
export const categories = [
  "Sign-in",
  "Team",
  "Tours",
  "Bookings",
  "Assignments",
  "Attendance",
  "Trip review",
  "Waitlist",
  "Payments",
  "Expenses",
  "Customers",
  "Website",
  "Settings",
] as const;
export type Category = (typeof categories)[number];
export function staffSessionMatches(
  member: { active: boolean; demo: boolean; revision: number; subject: string | null; role: string },
  revision: unknown,
  subject: unknown,
) {
  return (
    member.active &&
    !member.demo &&
    isRole(member.role) &&
    !!subject &&
    member.subject === subject &&
    member.revision === revision
  );
}
