import { phoneSearchDigits } from "./booking-search";
import { takaMinor } from "./tour-payment-rules";

export const filters = {
  all: "All customers",
  new: "New this month",
  returning: "Returning",
  dues: "With dues",
  vip: "VIP",
  follow: "Follow-up",
  guest: "Guests",
};
export const orders = { recent: "Recent activity", bookings: "Most bookings", paid: "Highest total paid" };
export const tabs = { upcoming: "Upcoming", past: "Past trips", cancelled: "Cancelled" };
export type Source = "real" | "demo";
export type RecordRow = {
  key: string;
  name: string;
  phone: string;
  email: string;
  joined: string;
  contact: string;
  bookingEmail: string;
  id: number;
  departureId: number;
  reference: string;
  title: string;
  departure: string;
  created: string;
  activity: string;
  status: string;
  guests: number;
  fare: string;
  original: string;
  discount: string;
  offer: string;
  paid: string;
  due: string;
  pending: string;
  refund: string;
  refunded: boolean;
  lastPayment: string;
};
export function contactNumber(raw: string) {
  const digits = phoneSearchDigits(raw);
  return /^01[3-9]\d{8}$/.test(digits) ? "88" + digits : "";
}
export function amount(raw: string) {
  const n = takaMinor(raw);
  if (n === null) throw Error("Invalid customer balance");
  return n;
}
const zero = BigInt(0);
export function classifyBooking(row: RecordRow, now: number) {
  const cancelled = ["CANCELLED", "REFUNDED", "EXPIRED"].includes(row.status);
  const past = row.status === "COMPLETED" || Date.parse(row.departure) <= now;
  const tab: keyof typeof tabs = cancelled ? "cancelled" : past ? "past" : "upcoming";
  const verified = amount(row.paid),
    refund = amount(row.refund),
    pending = amount(row.pending);
  const due = row.status === "CONFIRMED" ? amount(row.due) : zero;
  return {
    ...row,
    tab,
    verified,
    returned: row.refunded ? refund : zero,
    outstanding: due > pending ? due - pending : zero,
  };
}
type Flags = { vip: boolean; followUp: boolean; revision: number };
function profile(r: RecordRow, flags?: Flags) {
  return {
    key: r.key,
    name: r.name || r.contact || r.email || "Guest",
    email: r.email || r.bookingEmail,
    phone: r.phone,
    guest: r.key.startsWith("guest-"),
    joined: r.joined,
    activity: r.activity,
    vip: flags?.vip ?? false,
    followUp: flags?.followUp ?? false,
    revision: flags?.revision ?? 0,
    bookings: [] as ReturnType<typeof classifyBooking>[],
    confirmed: 0,
    completed: 0,
    paid: zero,
    refunded: zero,
    outstanding: zero,
  };
}
export type Customer = ReturnType<typeof profile>;
export function customers(rows: RecordRow[], flags: Map<string, Flags>, now = Date.now()) {
  const map = new Map<string, Customer>();
  // Rows arrive in descending creation order. Keep the latest contact details within this source.
  for (const r of rows) {
    const c = map.get(r.key) ?? profile(r, flags.get(r.key));
    map.set(r.key, c);
    c.phone ||= r.phone;
    c.email ||= r.bookingEmail;
    if (r.activity > c.activity) c.activity = r.activity;
    if (r.joined < c.joined) c.joined = r.joined;
    if (!r.id) continue;
    const b = classifyBooking(r, now);
    c.bookings.push(b);
    if (b.status === "COMPLETED") c.completed++;
    if (b.status === "CONFIRMED" || b.status === "COMPLETED") c.confirmed++;
    c.paid += b.verified;
    c.refunded += b.returned;
    c.outstanding += b.outstanding;
  }
  return [...map.values()];
}
export function matches(c: Customer, q: string) {
  const term = q.trim().toLowerCase(),
    digits = phoneSearchDigits(term);
  const text = (value: string) => value.toLowerCase().includes(term);
  const phone = (value: string) => !!digits && phoneSearchDigits(value).includes(digits);
  return (
    !term ||
    text(c.name) ||
    text(c.email) ||
    phone(c.phone) ||
    c.bookings.some((b) => text(b.reference) || text(b.contact) || text(b.bookingEmail) || phone(b.phone))
  );
}
export function directory(
  list: Customer[],
  filter: keyof typeof filters,
  sort: keyof typeof orders,
  q: string,
  month: string,
) {
  const checks = {
    all: () => true,
    new: (c: Customer) => c.joined.startsWith(month),
    returning: (c: Customer) => c.confirmed >= 2,
    dues: (c: Customer) => c.outstanding > zero,
    vip: (c: Customer) => c.vip,
    follow: (c: Customer) => c.followUp,
    guest: (c: Customer) => c.guest,
  };
  const counts = {
    all: list.length,
    new: list.filter(checks.new).length,
    returning: list.filter(checks.returning).length,
    dues: list.filter(checks.dues).length,
  };
  const results = list
    .filter((c) => checks[filter](c) && matches(c, q))
    .sort((a, b) => {
      if (sort === "paid" && a.paid !== b.paid) return a.paid > b.paid ? -1 : 1;
      if (sort === "bookings" && a.bookings.length !== b.bookings.length)
        return b.bookings.length - a.bookings.length;
      return b.activity.localeCompare(a.activity) || a.key.localeCompare(b.key);
    });
  return { counts, results };
}
