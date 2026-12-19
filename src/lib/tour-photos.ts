import { tourCoverSource } from "./tour-cover";

export const maxPhotos = 12;
export const maxPhotoBytes = 320000;
export type TourPhoto = { url: string; alt: string; asset?: string };

export function photoLink(value: string) {
  if (!value || value.length > 1500 || /[\s\p{Cc}]/u.test(value)) return null;
  const url = tourCoverSource(value);
  if (!url) return null;
  if (url.startsWith("/") && !new URL(url, "https://example.org").pathname.startsWith("/images/"))
    return null;
  return url;
}

// Older galleries contain one URL per line. Keep the cover first in both formats.
export function readPhotos(cover: string | null, gallery?: string | null) {
  const items = new Map<string, TourPhoto>();
  const first = tourCoverSource(cover);
  if (first) items.set(first, { url: first, alt: "" });
  if (gallery?.startsWith("[")) {
    try {
      const parsed: TourPhoto[] = JSON.parse(gallery);
      for (const p of parsed) {
        const url = tourCoverSource(p.url);
        if (url) items.set(url, { url, alt: p.alt || "", asset: p.asset });
      }
    } catch {
      /* Keep the cover if metadata is unreadable. */
    }
  } else
    for (const link of gallery?.split("\n") ?? []) {
      const url = tourCoverSource(link.trim());
      if (url) items.set(url, { url, alt: "" });
    }
  return Array.from(items.values());
}

export function delivery(url: string, width: number) {
  return url.replace(
    /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(?=v\d+\/unmukto\/tours\/)/,
    "$1f_auto,q_auto,c_limit,w_" + width + "/",
  );
}
