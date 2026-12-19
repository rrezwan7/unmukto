import { z } from "zod";
import { upcoming, type Trip } from "./discovery";
import type { Question } from "./website";

export const areas = ["banner", "featured", "notice", "sections"] as const;
export type Area = (typeof areas)[number];
export const areaNames = {
  banner: "Main banner",
  featured: "Featured tours",
  notice: "Announcement",
  sections: "Homepage sections",
};
export const icons = ["Map", "Wallet", "TicketCheck", "Bus", "Camera", "Compass", "Heart", "Users"] as const;
export const positions = ["center", "left", "right", "top", "bottom"] as const;
const text = (n: number) =>
  z
    .string()
    .max(n)
    .refine((s) => !s.includes("\0"));
const pair = (n: number) => z.object({ bn: text(n), en: text(n) });
const id = z.number().int().min(0).max(2147483647);
const date = text(16).refine((s) => {
  if (!s) return true;
  const d = Date.parse(s + "Z");
  return Number.isFinite(d) && new Date(d).toISOString().slice(0, 16) === s;
});
const timing = { enabled: z.boolean(), start: date, end: date };
const target = { label: pair(36), tourId: id };
const image = z.object({ url: text(1000), position: z.enum(positions) });
const banner = z.object({
  ...timing,
  ...target,
  headline: pair(66),
  description: pair(145),
  place: pair(55),
  desktop: image,
  mobile: image,
  overlay: z.number().int().min(0).max(80),
});
const schema = z.discriminatedUnion("area", [
  z.object({ area: z.literal("banner"), items: z.array(banner).min(1).max(6) }),
  z.object({ area: z.literal("notice"), ...timing, ...target, message: pair(150) }),
  z.object({ area: z.literal("featured"), manual: z.boolean(), ids: z.array(id.positive()).max(3) }),
  z.object({
    area: z.literal("sections"),
    heading: pair(60),
    subtitle: pair(150),
    benefits: z.array(z.object({ title: pair(45), body: pair(120), icon: z.enum(icons) })).length(3),
    faqIds: z.array(text(60)).max(3),
  }),
]);
export type Block = z.infer<typeof schema>;
export type Home = { [K in Area]: Extract<Block, { area: K }> };
export type Banner = Home["banner"]["items"][number];
export const defaults: Home = {
  banner: {
    area: "banner",
    items: [
      {
        enabled: true,
        start: "",
        end: "",
        headline: { bn: "এবার কোথায় যাবেন?", en: "Where to next?" },
        description: {
          bn: "পাহাড়, সমুদ্র কিংবা চা বাগান। আপনার পছন্দের ট্যুর বেছে নিন।",
          en: "Find your next trip to the hills, the sea or the tea gardens.",
        },
        place: { bn: "সাজেক ভ্যালি, রাঙামাটি", en: "Sajek Valley, Rangamati" },
        label: { bn: "", en: "" },
        tourId: 0,
        desktop: { url: "", position: "center" },
        mobile: { url: "", position: "center" },
        overlay: 0,
      },
    ],
  },
  notice: {
    area: "notice",
    enabled: false,
    start: "",
    end: "",
    message: { bn: "", en: "" },
    label: { bn: "ট্যুর দেখুন", en: "View tours" },
    tourId: 0,
  },
  featured: { area: "featured", manual: false, ids: [] },
  sections: {
    area: "sections",
    heading: { bn: "আসন্ন ট্যুর", en: "Upcoming tours" },
    subtitle: { bn: "", en: "" },
    faqIds: [],
    benefits: [
      {
        icon: "Map",
        title: { bn: "গোছানো ভ্রমণসূচি", en: "Planned itineraries" },
        body: { bn: "প্রতিদিন কোথায় যাবেন, আগেই দেখে নিন।", en: "See each day’s stops before booking." },
      },
      {
        icon: "Wallet",
        title: { bn: "সহজ বুকিং", en: "Flexible deposits" },
        body: {
          bn: "অগ্রিম দিয়ে বুক করুন, বাকি টাকা পরে দিন।",
          en: "Reserve with a deposit and pay the rest later.",
        },
      },
      {
        icon: "TicketCheck",
        title: { bn: "ডিজিটাল ভাউচার", en: "Digital vouchers" },
        body: {
          bn: "বুকিং নিশ্চিত হলে ভাউচার ডাউনলোড করুন।",
          en: "Download a voucher once your trip is confirmed.",
        },
      },
    ],
  },
};

export function readBlock(area: Area, raw: string) {
  try {
    const result = schema.safeParse(JSON.parse(raw));
    return result.success && result.data.area === area ? result.data : null;
  } catch {
    return null;
  }
}

type Pair = { en: string; bn: string };
const complete = (p: Pair) => Boolean(p.bn.trim() && p.en.trim());
const optional = (p: Pair) => complete(p) || (!p.bn.trim() && !p.en.trim());
type Window = { enabled: boolean; start: string; end: string };
export function inWindow(item: Window, now: number) {
  return (
    item.enabled &&
    (!item.start || Date.parse(item.start + "+06:00") <= now) &&
    (!item.end || now < Date.parse(item.end + "+06:00"))
  );
}
export function activeBanner(items: Banner[], now: number) {
  return items.slice(1).find((item) => inWindow(item, now)) ?? items[0];
}
export function problem(block: Block) {
  const missing = "Complete both Bangla and English for each visible field.";
  if (block.area === "banner") {
    const promos = block.items.slice(1).filter((b) => b.enabled);
    for (const b of [block.items[0], ...promos]) {
      if (
        !complete(b.headline) ||
        !complete(b.description) ||
        !optional(b.place) ||
        !optional(b.label) ||
        (b.tourId && !complete(b.label))
      )
        return missing;
    }
    for (const b of promos) {
      if (!b.start || !b.end || b.start >= b.end)
        return "Give each enabled promotion a start and a later end time.";
      if (promos.some((other) => other !== b && b.start < other.end && other.start < b.end))
        return "Promotional banners cannot overlap. Adjust the dates or disable one.";
    }
  }
  if (block.area === "notice" && block.enabled) {
    if (!complete(block.message) || !complete(block.label)) return missing;
    if (block.start && block.end && block.start >= block.end)
      return "The announcement must end after it starts.";
  }
  if (block.area === "featured" && new Set(block.ids).size !== block.ids.length)
    return "Choose distinct tours.";
  if (block.area === "sections") {
    if (
      !complete(block.heading) ||
      !optional(block.subtitle) ||
      block.benefits.some((b) => !complete(b.title) || !complete(b.body))
    )
      return missing;
    if (new Set(block.faqIds).size !== block.faqIds.length) return "Choose distinct questions.";
  }
  return null;
}
export function featured(trips: Trip[], settings: Home["featured"]) {
  if (!settings.manual) return upcoming(trips);
  const selected = settings.ids.flatMap((id) =>
    upcoming(trips.filter((t) => t.tourId === id && t.status === "open")),
  );
  return [...selected, ...upcoming(trips.filter((t) => !selected.some((s) => s.tourId === t.tourId)))].slice(
    0,
    3,
  );
}
export function targetUrl(trips: Trip[], tourId: number) {
  const [trip] = upcoming(trips.filter((t) => t.tourId === tourId && t.status === "open"));
  return trip ? "/tours/" + encodeURIComponent(trip.slug) + "?departure=" + trip.id : "/tours";
}
export function homeQuestions(items: Question[], ids: string[]) {
  const selected = ids.flatMap((id) => items.filter((q) => !q.hidden && q.id === id));
  return [...selected, ...items.filter((q) => !q.hidden && !selected.includes(q))].slice(0, 3);
}

export function homeSettings(rows: { section: string; published: string | null }[], override?: Block) {
  const settings = { ...defaults };
  for (const area of areas) {
    const raw = rows.find((row) => row.section === area)?.published;
    const block = raw && readBlock(area, raw);
    if (block && !problem(block)) Object.assign(settings, { [area]: block });
  }
  if (override) Object.assign(settings, { [override.area]: override });
  return settings;
}
