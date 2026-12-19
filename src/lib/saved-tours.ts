import type { Trip } from "./discovery";

export function tourIds(raw: unknown) {
  return Array.isArray(raw)
    ? [...new Set(raw.filter((id): id is number => Number.isInteger(id) && id > 0 && id <= 2147483647))]
    : [];
}
export function recentIds(previous: number[], current: number) {
  return [current, ...previous.filter((id) => id !== current)].slice(0, 5);
}
// Catalog rows are per departure. A saved tour points to its earliest open date.
export function tourChoices(trips: Trip[]) {
  const choices = new Map<number, Trip>();
  for (const trip of [...trips].sort((a, b) => Date.parse(a.date) - Date.parse(b.date))) {
    const existing = choices.get(trip.tourId);
    if (!existing || (existing.status !== "open" && trip.status === "open")) choices.set(trip.tourId, trip);
  }
  return choices;
}
export function shareUrl(address: string, departure?: number) {
  const url = new URL(address);
  url.search = "";
  url.hash = "";
  if (departure) url.searchParams.set("departure", String(departure));
  return url.href;
}
