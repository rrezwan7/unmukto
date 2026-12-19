import { revalidatePath } from "next/cache";
import { db } from "@/prisma/db";
import { saveWebsite } from "@/lib/content-write";
import { checkAdminApi } from "@/lib/admin-auth";
import { areas, problem, readBlock, type Block } from "@/lib/homepage";
import { removePhoto, storageMode, storePhoto, validatePhoto } from "@/lib/photo-storage";

const fail = (error: string, status = 400) => Response.json({ error }, { status });
const conflict = () => fail("This section has changed. Reload before saving again.", 409);
const pictures = (block: Block | null) =>
  block?.area === "banner" ? block.items.flatMap((b) => [b.desktop, b.mobile]) : [];
// Tour IDs are positive. Reserve 0 for managed homepage images.
async function cleanup(urls: string[]) {
  if (!urls.length) return;
  try {
    const refs = await db.runtime().query(
      db.raw.sql`
 SELECT "coverImage" AS value FROM "Tour" WHERE "coverImage" IS NOT NULL
 UNION ALL SELECT gallery FROM "TourGuide" WHERE gallery IS NOT NULL
 UNION ALL SELECT coalesce(draft,'') || coalesce(published,'') FROM "WebsiteContent" WHERE section='banner'
 `
        .returnsRow({ value: "pg/text@1" })
        .build(),
    );
    const results = await Promise.allSettled(
      urls.map(async (url) => {
        const asset = url.match(/\/(0-[\da-f-]{36})\.webp$/)?.[1];
        if (asset && !refs.some((r) => r.value.includes(asset)))
          await removePhoto(0, { url, asset, alt: "" });
      }),
    );
    if (results.some((r) => r.status === "rejected")) console.warn("Banner cleanup incomplete");
  } catch {
    console.warn("Unable to check unused banner images");
  }
}

export async function PUT(request: Request) {
  const denied = await checkAdminApi(request);
  if (denied) return denied;
  if (Number(request.headers.get("content-length")) > 4100000) return fail("Images too large.", 413);
  const form = await request.formData().catch(() => null);
  if (!form) return fail("Invalid request.");
  const area = areas.find((a) => a === form.get("area"));
  const revision = Number(form.get("revision"));
  const publish = form.get("publish") === "true";
  const value = form.get("value");
  if (
    !form.has("revision") ||
    !area ||
    typeof value !== "string" ||
    value.length > 60000 ||
    !Number.isSafeInteger(revision)
  )
    return fail("Invalid section.");
  const block = readBlock(area, value);
  if (!block) return fail("Check the field lengths, image settings and dates.");
  const error = problem(block);
  if (publish && error) return fail(error);
  const row = await db.orm.public.WebsiteContent.where({ section: area }).first();
  if ((row?.revision ?? 0) !== revision) return conflict();
  const previous = new Set(
    [row?.draft, row?.published].flatMap((raw) =>
      raw
        ? pictures(readBlock(area, raw))
            .map((p) => p.url)
            .filter(Boolean)
        : [],
    ),
  );
  const pending = new Map<string, Buffer>();
  for (const { url } of pictures(block)) {
    if (!url || previous.has(url) || pending.has(url)) continue;
    if (!/^upload-[a-f0-9-]{36}$/.test(url)) return fail("Choose your banner images again.");
    const file = form.get(url);
    if (!(file instanceof File)) return fail("Missing banner photo.");
    if (storageMode() === "links") return fail("Cloudinary is not configured.", 503);
    try {
      pending.set(url, await validatePhoto(file));
    } catch {
      return fail("Choose a valid JPG, PNG or WebP photo.");
    }
  }
  const uploaded = new Map<string, string>();
  try {
    const jobs = await Promise.allSettled(
      Array.from(pending, async ([key, data]) => {
        const photo = await storePhoto(0, data, "");
        uploaded.set(key, photo.url);
      }),
    );
    if (jobs.some((r) => r.status === "rejected")) {
      await cleanup([...uploaded.values()]);
      return fail("Upload failed. Please retry.", 502);
    }
    for (const image of pictures(block)) image.url = uploaded.get(image.url) ?? image.url;
    if (!(await saveWebsite(area, JSON.stringify(block), revision, publish))) {
      await cleanup([...uploaded.values()]);
      return conflict();
    }
    await cleanup([...previous].filter((url) => !pictures(block).some((p) => p.url === url)));
  } catch {
    await cleanup([...uploaded.values()]);
    return fail("Save failed. Please retry.", 500);
  }
  if (publish) revalidatePath("/");
  revalidatePath("/admin/content/homepage");
  return Response.json({ value: block, revision: revision + 1 });
}
