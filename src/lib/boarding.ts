import { phoneSearchDigits } from "./booking-search";
export const states = ["Waiting", "Boarded", "Absent"] as const;
export type Attendance = (typeof states)[number];
export type Traveller = {
  id: number;
  name: string;
  reference: string;
  type: string;
  phone: string;
  contactOnly: boolean;
  bus: string;
  vehicle: number;
  seat: string;
  state: Attendance;
  revision: number;
  operator: string;
  at: string;
  completed: boolean;
};
export type Sheet = {
  title: string;
  people: Traveller[];
  revision: number;
  closed: boolean;
  tripLocked:boolean;
  operator: string;
  at: string;
  changed: boolean;
};
export function counts(people: Traveller[]) {
  const boarded = people.filter((p) => p.state === "Boarded").length;
  const absent = people.filter((p) => p.state === "Absent").length;
  return { boarded, absent, waiting: people.length - boarded - absent, total: people.length };
}
export function findPeople(people: Traveller[], text: string) {
  const q = text.trim().toLowerCase(),
    digits = phoneSearchDigits(q);
  return people.filter(
    (p) =>
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.reference.toLowerCase().includes(q) ||
      p.seat.toLowerCase() === q ||
      (!!digits && phoneSearchDigits(p.phone).includes(digits)),
  );
}
export const voucherCode = (ref: string) => "UNMUKTO:1:" + ref;
export function scannedBooking(people: Traveller[], code: string) {
  return people.find((p) => voucherCode(p.reference) === code)?.reference;
}
export function rosterKey(rows: Traveller[]) {
  return JSON.stringify(rows.map((p) => [p.id, p.revision, p.reference, p.vehicle, p.seat, p.name]));
}
export function canMark(p: Traveller, next: unknown) {
  return (
    !p.completed &&
    ((p.state === "Waiting" && (next === "Boarded" || next === "Absent")) ||
      (p.state !== "Waiting" && next === "Waiting"))
  );
}
