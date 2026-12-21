export type Trip = {
  id: number;
  tourId: number;
  title: string;
  slug: string;
  cover: string | null;
  stops: string[];
  date: string;
  days: number;
  fare: number | null;
  deposit: number | null;
  seats: number;
  coming?: boolean;
  status: "open" | "full" | "closed";
};
export type Search = Record<string, string | string[] | undefined>;

export function readFilters(params: Search) {
  const read = (name: string) => {
    const value = params[name];
    return typeof value === "string" ? value.trim().slice(0, 100) : "";
  };
  const budget = read("budget"),
    duration = read("duration");
  return {
    q: read("q"),
    month: /^\d{4}-(0[1-9]|1[0-2])$/.test(read("month")) ? read("month") : "",
    budget: ["low", "mid", "high"].includes(budget) ? budget : "",
    duration: ["1", "2", "3", "4"].includes(duration) ? duration : "",
    sort: read("sort") === "fare" ? "fare" : "date",
  };
}

export function matchingTrips(trips: Trip[], f: ReturnType<typeof readFilters>) {
  const normalize = (s: string) =>
    s
      .normalize()
      .toLowerCase()
      .replace(/['’]/g, "")
      .replace(/[-\s]+/g, " ");
  const query = normalize(f.q);
  return trips
    .filter((trip) => {
      if (
        query &&
        ![trip.title, tourName(trip.title, false), trip.slug, ...trip.stops].some((s) =>
          normalize(s).includes(query),
        )
      )
        return false;
      if (f.month && !trip.date.startsWith(f.month)) return false;
      if (f.duration && Math.min(trip.days, 4) !== Number(f.duration)) return false;
      if (!f.budget) return true;
      return (
        trip.fare !== null && f.budget === (trip.fare <= 4000 ? "low" : trip.fare <= 5000 ? "mid" : "high")
      );
    })
    .sort((a, b) => {
      const byFare = f.sort === "fare" ? (a.fare ?? Infinity) - (b.fare ?? Infinity) : 0;
      return byFare || a.date.localeCompare(b.date) || a.id - b.id;
    });
}

// Prefer a bookable departure, then the earliest date for each distinct tour.
export function upcoming(trips: Trip[]) {
  const unique = new Map<number, Trip>();
  for (const trip of [...trips].sort((a, b) => Number(b.status === "open") - Number(a.status === "open"))) {
    if (!unique.has(trip.tourId)) unique.set(trip.tourId, trip);
    if (unique.size === 3) break;
  }
  return [...unique.values()];
}

// Only translate the known sample names. Keep edits and the hosted demo label intact.
const sampleNames = new Map([
  ["Sajek & Khagrachari", "সাজেক ও খাগড়াছড়ি"],
  ["Cox’s Bazar", "কক্সবাজার"],
  ["Sreemangal tea trails", "শ্রীমঙ্গলের চা বাগান"],
  ["Old Dhaka heritage walk", "পুরান ঢাকা ভ্রমণ"],
]);

export function tourName(title: string, english: boolean) {
  if (english) return title;
  const name = title.replace(/^Demo · /, "");
  const translated = sampleNames.get(name);
  return translated ? (name === title ? "" : "ডেমো · ") + translated : title;
}
