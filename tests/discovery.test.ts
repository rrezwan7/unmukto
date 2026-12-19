import { recentIds, shareUrl, tourChoices, tourIds } from "../src/lib/saved-tours";
import test from "node:test";
import assert from "node:assert/strict";
import { matchingTrips, readFilters, upcoming, tourName, type Trip } from "../src/lib/discovery";

const first: Trip = {
  id: 1,
  tourId: 1,
  title: "Cox’s Bazar",
  slug: "coxs-bazar",
  stops: ["Inani Beach"],
  date: "2026-12-31",
  days: 2,
  cover: null,
  seats: 0,
  status: "full",
  fare: 4000,
  deposit: 500,
};
const trips: Trip[] = [
  first,
  { ...first, id: 2, date: "2027-01-01", days: 4, seats: 3, status: "open", fare: 5000 },
  {
    ...first,
    id: 3,
    tourId: 2,
    title: "Lake",
    slug: "lake",
    date: "2027-01-04",
    stops: [],
    fare: 0,
    status: "closed",
    days: 1,
  },
  { ...first, id: 4, tourId: 3, title: "Hills", slug: "hills", stops: [], fare: null, status: "closed" },
  {
    ...first,
    id: 5,
    tourId: 4,
    title: "Forest",
    slug: "forest",
    stops: [],
    fare: 5001,
    status: "open",
    seats: 8,
    days: 5,
  },
];
const search = (params: Record<string, string>) => matchingTrips(trips, readFilters(params)).map((t) => t.id);

test("search accepts Bengali, apostrophes, slugs and itinerary destinations", () => {
  for (const q of ["কক্সবাজার", "Cox's Bazar", "COXS-BAZAR", "inani"])
    assert.deepEqual(search({ q }), [1, 2]);
  assert.equal(tourName("Demo · Cox’s Bazar", false), "ডেমো · কক্সবাজার");
  assert.equal(tourName("Edited name", false), "Edited name");
});
test("all filters must match the same departure, including at the year boundary", () => {
  assert.deepEqual(search({ q: "Inani", month: "2027-01", duration: "4", budget: "mid" }), [2]);
  assert.deepEqual(search({ month: "2027-01", duration: "2" }), []);
  assert.deepEqual(search({ duration: "4", budget: "high" }), [5]);
  assert.deepEqual(search({ budget: "low" }), [1, 3]);
});
test("sort by price includes free trips first, keeps unavailable prices last and does not mutate source", () => {
  assert.deepEqual(search({ sort: "fare" }), [3, 1, 2, 5, 4]);
  assert.deepEqual(search({ sort: "bogus", budget: "invalid" }), [1, 4, 5, 2, 3]);
  assert.equal(trips[0].id, 1);
});
test("homepage prefers open trips and keeps each card on a single departure", () => {
  const cards = upcoming(matchingTrips(trips, readFilters({})));
  assert.deepEqual(
    cards.map((t) => t.id),
    [5, 2, 4],
  );
  assert.equal(cards[1].fare, 5000);
  assert.equal(cards[1].seats, 3);
});

test("saved tours choose the earliest open date with its current fare and fall back to unavailable", () => {
  const later: Trip = { ...trips[1], id: 7, date: "2027-01-07", fare: 999 };
  const options = tourChoices([later, first, trips[1], trips[2]]);
  assert.equal(options.get(first.tourId), trips[1]);
  assert.equal(options.get(first.tourId)?.fare, 5000);
  assert.equal(tourChoices([first]).get(first.tourId)?.status, "full");
  assert.equal(options.size, 2);
});

test("local tour IDs exclude invalid and duplicate entries", () => {
  assert.deepEqual(tourIds([2, 3, -1, "4", 3, 1.4, 0, 2147483648, null, 8]), [2, 3, 8]);
  assert.deepEqual(tourIds({}), []);
});

test("history shows at most four distinct previous tours, excluding the current visit", () => {
  assert.deepEqual(recentIds([1, 2, 3, 4, 5], 2).slice(1), [1, 3, 4, 5]);
  assert.deepEqual(recentIds([1, 2, 3, 4, 5], 6).slice(1), [1, 2, 3, 4]);
});

test("shared links carry only the selected departure and no checkout data", () => {
  const link = "https://example.org/tours/lake?reserve=1&party=1,2,3,0&departure=1#book";
  assert.equal(shareUrl(link, 9), "https://example.org/tours/lake?departure=9");
  assert.equal(shareUrl(link), "https://example.org/tours/lake");
});
