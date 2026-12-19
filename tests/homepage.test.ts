import test from "node:test";
import assert from "node:assert/strict";
import type { Trip } from "../src/lib/discovery";
import {
  activeBanner,
  defaults,
  emptyStory,
  pictures,
  featured,
  homeQuestions,
  homeSettings,
  inWindow,
  problem,
  readBlock,
  targetUrl,
} from "../src/lib/homepage";
import { identifyQuestions } from "../src/lib/website";
import { questions } from "../src/lib/website-defaults";

const fallback = defaults.banner.items[0];
const offer = { ...fallback, start: "2026-12-22T00:00", end: "2026-12-23T00:00" };
const start = Date.parse("2026-12-21T18:00Z");
test("promotions and notices use Bangladesh time and revert at the exact end", () => {
  const items = [fallback, offer];
  assert.equal(activeBanner(items, start - 1), fallback);
  assert.equal(activeBanner(items, start), offer);
  assert.equal(activeBanner(items, start + 86400000), fallback);
  assert.equal(inWindow({ ...offer, enabled: false }, start), false);
  assert.equal(inWindow({ ...defaults.notice, enabled: true }, start), true);
});
test("publication rejects overlapping offers, incomplete translations and backwards schedules", () => {
  const second = { ...offer, start: offer.end, end: "2026-12-24T00:00" };
  const check = (item: typeof offer) => problem({ area: "banner", items: [fallback, offer, item] });
  assert.equal(check(second), null);
  assert.match(check({ ...offer })!, /overlap/);
  assert.equal(check({ ...offer, enabled: false }), null);
  assert.ok(check({ ...second, end: second.start }));
  assert.ok(problem({ ...defaults.notice, enabled: true, message: { bn: "", en: "New" } }));
  assert.ok(problem({ area: "banner", items: [{ ...fallback, tourId: 2 }] }));
});
test("invalid settings fall back independently and preview overrides only one section", () => {
  for (const key of Object.keys(defaults) as (keyof typeof defaults)[])
    assert.deepEqual(readBlock(key, JSON.stringify(defaults[key])), defaults[key]);
  const notice = { ...defaults.notice, enabled: true, start: "2026-02-30T12:00" };
  assert.equal(readBlock("notice", JSON.stringify(notice)), null);
  const rows = [
    { section: "banner", published: "{" },
    { section: "notice", published: null, draft: JSON.stringify(notice) },
  ];
  assert.deepEqual(homeSettings(rows), defaults);
  assert.deepEqual(homeSettings(rows, notice), { ...defaults, notice });
  assert.deepEqual(homeSettings(rows), defaults);
});
test("featured tours keep the chosen order, current open departure and live fare, filling gaps once", () => {
  const trips = [1, 2, 3, 4, 5].map((id): Trip => ({
    id,
    tourId: id === 5 ? 2 : id,
    title: "Test",
    slug: "trip",
    stops: [],
    cover: null,
    date: "2027-01-01",
    days: 1,
    fare: 500 * id,
    deposit: 500,
    seats: 4,
    status: id === 2 || id === 3 ? "full" : "open",
  }));
  const settings = { ...defaults.featured, manual: true, ids: [4, 3, 2] };
  assert.deepEqual(
    featured(trips, settings).map((t) => t.id),
    [4, 5, 1],
  );
  assert.equal(featured(trips, settings)[1].fare, 2500);
  assert.equal(targetUrl(trips, 3), "/tours");
  assert.equal(targetUrl(trips, 2), "/tours/trip?departure=5");
  assert.ok(problem({ ...settings, ids: [1, 1] }));
});
test("FAQ selection follows stable IDs after reordering and skips hidden or missing items", () => {
  const [a, b, c, d] = identifyQuestions(questions);
  assert.deepEqual(homeQuestions([b, { ...c, hidden: true }, a, d], [d.id, c.id, "removed"]), [d, b, a]);
});

test("testimonials are opt-in and visible quotes need a traveller and both languages", () => {
  const sample = {
    ...emptyStory,
    name: "Example",
    quote: { en: "Trip", bn: "ভ্রমণ" },
    photo: { url: "upload-test" },
    month: "2026-01",
  };
  const section = {
    ...defaults.testimonials,
    enabled: true,
    items: [sample, { ...emptyStory, enabled: false }],
  };
  assert.equal(defaults.testimonials.enabled, false);
  assert.equal(problem(section), null);
  assert.deepEqual(pictures(section), [sample.photo, emptyStory.photo]);
  assert.ok(problem({ ...section, items: [] }));
  assert.ok(problem({ ...section, items: [{ ...sample, name: " " }] }));
  assert.ok(problem({ ...section, items: [{ ...sample, quote: { en: "Trip", bn: "" } }] }));
  for (const items of [[{ ...sample, month: "2026-13" }], Array(13).fill(sample)]) {
    assert.equal(readBlock("testimonials", JSON.stringify({ ...section, items })), null);
  }
  assert.deepEqual(
    homeSettings([{ section: "testimonials", published: JSON.stringify(section) }]).testimonials,
    section,
  );
});
test("figures are hidden by default and only accept positive totals with an optional plus", () => {
  assert.equal(defaults.figures.enabled, false);
  assert.ok(problem({ ...defaults.figures, enabled: true }));
  const block = { ...defaults.figures, enabled: true, values: ["120+", "3", "", ""] };
  assert.deepEqual(readBlock("figures", JSON.stringify(block)), block);
  for (const bad of ["0", "-1", "1.5", "100++", "1,000", "500 people"])
    assert.equal(readBlock("figures", JSON.stringify({ ...block, values: [bad, "", "", ""] })), null);
});
