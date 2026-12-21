import type { Customer } from "./customer-directory";

export type Brief = {
  mapUrl: string | null;
  coordinator: string | null;
  phone: string | null;
  packing: string | null;
  instructions: string | null;
};
export function parseBrief(form: FormData) {
  const get = (name: string) => String(form.get(name) ?? "").trim() || null;
  const fields = {
    mapUrl: get("mapUrl"),
    coordinator: get("coordinator"),
    phone: get("phone"),
    packing: get("packing"),
    instructions: get("instructions"),
  };
  const { mapUrl, phone, coordinator } = fields;
  if (
    Object.values(fields).some((v) => v && (v.length > 1000 || v.includes("\0"))) ||
    (coordinator?.length ?? 0) > 80
  )
    return { error: "Keep the coordinator name under 80 characters and other fields within 1,000." };
  if (phone && (!/^\+?[\d ()-]{7,22}$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g, ""))))
    return { error: "Check the coordinator phone number." };
  if (mapUrl) {
    const u = URL.canParse(mapUrl) ? new URL(mapUrl) : null;
    if (
      !u ||
      u.protocol !== "https:" ||
      u.username ||
      u.password ||
      u.port ||
      !(
        ["maps.app.goo.gl", "maps.google.com"].includes(u.hostname) ||
        (["www.google.com", "google.com", "goo.gl"].includes(u.hostname) && /^\/maps(\/|$)/.test(u.pathname))
      )
    )
      return { error: "Use an HTTPS Google Maps link." };
  }
  return { fields };
}
export function briefLines(b: Partial<Brief>, en: boolean) {
  return [
    [en ? "Coordinator" : "সমন্বয়কারী", [b.coordinator, b.phone].filter(Boolean).join(" · ")],
    [en ? "Bring" : "সঙ্গে আনুন", b.packing],
    [en ? "Instructions" : "নির্দেশনা", b.instructions],
  ]
    .filter(([, v]) => v)
    .map(([k, v]) => k + " · " + v);
}
export function localInput(ms: number) {
  return new Date(ms + 6 * 3600000).toISOString().slice(0, 16);
}
export function reminderTime(value: string, now = Date.now()) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)) return null;
  const ms = Date.parse(value + ":00+06:00");
  return Number.isFinite(ms) && ms > now && localInput(ms) === value ? new Date(ms).toISOString() : null;
}
export type Reminder = { id: number; fileKey: string; dueAt: string; body: string; revision: number };
export const groups = {
  overdue: "Overdue",
  scheduled: "Scheduled",
  balance: "Balances due",
  departure: "Next 72 hours",
};
export function followUps(people: Customer[], reminders: Reminder[], now: number) {
  type Item = { customer: Customer; at: number; booking?: Customer["bookings"][number]; reminder?: Reminder };
  const result: Record<keyof typeof groups, Item[]> = {
    overdue: [],
    scheduled: [],
    balance: [],
    departure: [],
  };
  const byKey = new Map(people.map((c) => [c.key, c]));
  for (const reminder of reminders) {
    const customer = byKey.get(reminder.fileKey.split(":")[1]),
      at = Date.parse(reminder.dueAt);
    if (customer) result[at <= now ? "overdue" : "scheduled"].push({ customer, at, reminder });
  }
  for (const customer of people)
    for (const booking of customer.bookings) {
      if (booking.status !== "CONFIRMED") continue;
      const at = Date.parse(booking.departure);
      if (booking.outstanding > 0) result.balance.push({ customer, at, booking });
      if (at > now && at <= now + 72 * 3600000) result.departure.push({ customer, at, booking });
    }
  for (const rows of Object.values(result)) rows.sort((a, b) => a.at - b.at);
  return result;
}
export const templates = {
  balance: "Payment reminder",
  departure: "Departure reminder",
  pickup: "Meeting point",
  confirmation: "Booking confirmation",
  custom: "Custom message",
};
export type Kind = keyof typeof templates;
export type DraftTrip = {
  id: number;
  ref: string;
  title: string;
  date: string;
  due: string;
  pickup: string;
  time: string;
  map: string;
  phone: string;
  name: string;
};
export function draftText(t: DraftTrip, kind: Kind, en: boolean) {
  if (kind === "custom") return "";
  const intro = en ? "Hello " + t.name + "," : "প্রিয় " + t.name + ",";
  const detail = en
    ? t.title + " · " + t.date + " (Bangladesh time)"
    : t.title + " · " + t.date + " (বাংলাদেশ সময়)";
  const pickup = [
    t.pickup && (en ? "Meeting point · " : "মিলনস্থল · ") + t.pickup,
    t.time && (en ? "Report at " : "রিপোর্টিং সময় · ") + t.time,
    t.map,
  ]
    .filter(Boolean)
    .join("\n");
  const body =
    kind === "balance"
      ? en
        ? "Please pay the remaining " + t.due + " for your trip."
        : "আপনার ভ্রমণের বাকি " + t.due + " পরিশোধ করুন।"
      : kind === "confirmation"
        ? en
          ? "Your booking is confirmed."
          : "আপনার বুকিং নিশ্চিত হয়েছে।"
        : kind === "pickup"
          ? pickup
          : (en ? "Your trip is coming up." : "আপনার ভ্রমণ এগিয়ে আসছে।") + "\n" + pickup;
  return [intro, detail, t.ref, body, en ? "Thank you, Unmukto" : "ধন্যবাদ, উন্মুক্ত"]
    .join("\n")
    .replace(/\n+/g, "\n");
}
