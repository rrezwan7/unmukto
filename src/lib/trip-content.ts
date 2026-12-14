import { tourCoverSource } from "./tour-cover";

export const lines = (value?: string | null) =>
  (value ?? "")
    .split(/\r?\n/)
    .map((v) => v.trim())
    .filter(Boolean);

export function parseGuide(form: FormData) {
  const field = (key: string) => String(form.get(key) ?? "").trim() || null;
  const fields = {
    pickup: field("pickup"),
    reportingTime: field("reportingTime"),
    gallery: field("gallery"),
    inclusions: field("inclusions"),
    exclusions: field("exclusions"),
    notes: field("notes"),
    accommodation: field("accommodation"),
    faq: field("faq"),
  };
  if (Object.values(fields).some((v) => v && (v.length > 6000 || v.includes("\0"))))
    return { error: "Keep each section under 6,000 characters and remove invalid characters." };
  if (
    (fields.pickup?.length ?? 0) > 500 ||
    (fields.reportingTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(fields.reportingTime))
  )
    return { error: "Check the pickup location and reporting time." };
  const photos = lines(fields.gallery);
  if (
    photos.length > 8 ||
    photos.some(
      (url) =>
        !tourCoverSource(url) ||
        url.length > 1500 ||
        /\s/.test(url) ||
        (url.startsWith("/") &&
          (!url.startsWith("/images/") ||
            new URL(url, "https://unmukto.invalid").pathname.indexOf("/images/") !== 0)),
    )
  ) {
    return { error: "Use up to eight HTTPS image links or /images/ paths, one per line." };
  }
  if (
    lines(fields.faq).some((s) => {
      const [q, ...a] = s.split("|");
      return !q.trim() || !a.join("|").trim();
    })
  )
    return { error: "Each FAQ line needs a question and answer separated by |." };
  return { fields };
}
export type Guide = NonNullable<ReturnType<typeof parseGuide>["fields"]>;
export type Pickup = Pick<Guide, "pickup" | "reportingTime">;
export function pickupFor(guide: Pickup | null, override?: Pickup) {
  return {
    pickup: override?.pickup ?? guide?.pickup,
    reportingTime: override?.reportingTime ?? guide?.reportingTime,
  };
}
