import { takaMinor, takaString } from "./tour-payment-rules";
export const reasons = {
  date: ["Change departure", "যাত্রার তারিখ পরিবর্তন"],
  details: ["Correct details", "তথ্য সংশোধন"],
  party: ["Change travellers", "যাত্রী পরিবর্তন"],
  room: ["Change room", "রুম পরিবর্তন"],
  other: ["Other request", "অন্যান্য অনুরোধ"],
};
export const activeChanges = ["Requested", "Proposed", "Accepted"];
export type Person = {
  id: number;
  name: string;
  phone: string;
  type: "ADULT" | "CHILD" | "INFANT";
  replace: boolean;
};
export type Details = {
  trip: number;
  room: number;
  name: string;
  phone: string;
  email: string;
  people: Person[];
};
export type Proposal = {
  before: Details;
  after: Details;
  beforeDate: string;
  afterDate: string;
  beforeRoom: string;
  afterRoom: string;
  reason: string;
  fee: number;
  financial: boolean;
  structural: boolean;
  oldTotal: string;
  paid: string;
  due: string;
  total: string;
  refund: string;
  increase: boolean;
  release: boolean;
  version: string;
};
export type Entry = { actor: string; at: string; state: string; note: string };
export function adjustment(fare: string, discount: string, fees: number, paid: string, old: string) {
  const minor = (n: string) => {
    const value = takaMinor(n);
    if (value === null) throw Error("Invalid amount");
    return value;
  };
  const base = minor(fare) - minor(discount);
  if (base < BigInt(0) || !Number.isSafeInteger(fees) || fees < 0) throw Error("Invalid adjustment");
  const total = base + BigInt(fees) * BigInt(100),
    balance = total - minor(paid);
  return {
    total: takaString(total),
    due: balance > 0 ? takaString(balance) : "0.00",
    refund: balance < 0 ? takaString(-balance) : "0.00",
    increase: total > minor(old),
  };
}
export function validParty(people: Person[], original: Person[]) {
  const used = new Set<number>();
  return (
    people.length <= 20 &&
    people.some((p) => p.type === "ADULT") &&
    people.every((p) => {
      if (
        !p.name.trim() ||
        p.name.length > 100 ||
        !["ADULT", "CHILD", "INFANT"].includes(p.type) ||
        !validPhone(p.phone)
      )
        return false;
      if (p.id === 0) return true;
      if (used.has(p.id) || !original.some((o) => o.id === p.id)) return false;
      used.add(p.id);
      return true;
    })
  );
}
export function validPhone(value: string) {
  return !value || (/^\+?[0-9 ()-]{7,22}$/.test(value) && value.replace(/\D/g, "").length >= 7);
}
