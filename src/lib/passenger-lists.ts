import { phoneSearchDigits } from "./booking-search";

export type Guest = {
  id: number;
  name: string;
  type: string;
  reference: string;
  phone: string;
  contactOnly: boolean;
  needsSeat: boolean;
  vehicleId?: number;
  seat?: string;
  row?: number | null;
  column?: number | null;
  lodging: boolean;
  rooms: Record<number, string | undefined>;
};
export type Group = { id: number; label: string };
export type View = "Passengers" | "Bus seats" | "Hotel rooms";

const natural = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
const last = Number.MAX_SAFE_INTEGER;
function byName(a: Guest, b: Guest) {
  return natural.compare(a.name, b.name) || a.id - b.id;
}

export function missingRoom(guest: Guest, stays: Group[]) {
  return guest.lodging && (!stays.length || stays.some(stay => !guest.rooms[stay.id]));
}

export function passengerGroups(guests: Guest[], buses: Group[], stays: Group[],
  view: View, selected: number, search: string, missing: boolean) {
  const query = search.trim().toLowerCase();
  const digits = phoneSearchDigits(query);
  const matches = guests.filter(g => !query || g.name.toLowerCase().includes(query)
    || g.reference.toLowerCase().includes(query) || (digits && phoneSearchDigits(g.phone).includes(digits)));

  if (view === "Passengers") {
    const people = matches.filter(g => !missing || (g.needsSeat && !g.seat) || missingRoom(g, stays));
    return [{ id: 0, label: "All passengers", people: people.sort(byName) }];
  }

  if (view === "Bus seats") {
    const groups = [...buses, { id: -1, label: "Seat not assigned" }];
    return groups.filter(bus => !selected || selected === bus.id).map(bus => ({
      ...bus,
      people: matches.filter(g => g.seat ? !missing && g.vehicleId === bus.id : g.needsSeat && bus.id === -1)
        .sort((a, b) => (a.row ?? last) - (b.row ?? last) || (a.column ?? last) - (b.column ?? last)
          || natural.compare(a.seat ?? "", b.seat ?? "") || byName(a, b)),
    }));
  }

  const groups = stays.length ? stays : [{ id: -1, label: "No hotel stay scheduled" }];
  return groups.filter(stay => !selected || stay.id === selected).map(stay => ({
    ...stay,
    people: matches.filter(g => g.lodging && (!missing || !g.rooms[stay.id]))
      .sort((a, b) => {
        const first = a.rooms[stay.id], second = b.rooms[stay.id];
        return Number(!first) - Number(!second) || natural.compare(first ?? "", second ?? "") || byName(a, b);
      }),
  }));
}
