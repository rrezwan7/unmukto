import { revalidatePath } from "next/cache";
import { db } from "@/prisma/db";
import { checkAdminApi } from "@/lib/admin-auth";
import { lockTour, isDatabaseId, isRecord } from "@/lib/tour-editor";
import { readPhotos, photoLink, type TourPhoto, maxPhotos } from "@/lib/tour-photos";
import { removePhoto, storageMode, storePhoto, validatePhoto } from "@/lib/photo-storage";

const fail = (error: string, status = 400) => Response.json({ error }, { status });
const conflict = () => fail("Photos changed in another tab. Reload before saving.", 409);
async function cleanup(id: number, photos: TourPhoto[]) {
  const owned = photos.filter((p) => p.asset);
  if (!owned.length) return;
  try {
    const referenced = await db.runtime().query(
      db.raw.sql`
 SELECT "coverImage" AS value FROM "Tour" WHERE "coverImage" IS NOT NULL
 UNION ALL SELECT gallery AS value FROM "TourGuide" WHERE gallery IS NOT NULL
 `
        .returnsRow({ value: "pg/text@1" })
        .build(),
    );
    const removed = await Promise.allSettled(
      owned.filter((p) => !referenced.some((r) => r.value.includes(p.asset!))).map((p) => removePhoto(id, p)),
    );
    if (removed.some((r) => r.status === "rejected")) console.warn("Tour photo cleanup incomplete", id);
  } catch {
    console.warn("Unable to check unused photos", id);
  }
}

export async function PUT(request: Request, { params }: RouteContext<"/api/tours/[id]/photos">) {
  const denied = await checkAdminApi(request);
  if (denied) return denied;
  const id = Number((await params).id);
  if (!isDatabaseId(id)) return fail("Invalid tour.");
  if (Number(request.headers.get("content-length")) > 4100000) return fail("Gallery too large.", 413);
  const form = await request.formData().catch(() => null);
  if (!form) return fail("Invalid gallery.");
  const tour = await db.orm.public.Tour.where({ id }).first();
  if (!tour) return fail("Tour not found.", 404);
  const guide = await db.orm.public.TourGuide.where({ tourId: id }).first();
  const old = readPhotos(tour.coverImage, guide?.gallery);
  if (form.get("previous") !== JSON.stringify(old)) return conflict();
  let input: unknown;
  try {
    input = JSON.parse(String(form.get("photos")));
  } catch {
    return fail("Invalid photos.");
  }
  if (!Array.isArray(input) || input.length > maxPhotos) return fail("Choose up to 12 photos.");
  const photos: TourPhoto[] = [];
  const files = new Map<number, Buffer>();
  for (const [i, item] of input.entries()) {
    if (
      !isRecord(item) ||
      typeof item.alt !== "string" ||
      item.alt.length > 180 ||
      item.alt.includes("\0") ||
      typeof item.url !== "string"
    )
      return fail("Check the photo descriptions.");
    const alt = item.alt.trim();
    if (!item.url) {
      const file = form.get("image" + i);
      if (!(file instanceof File)) return fail("Missing photo.");
      if (storageMode() === "links") return fail("Configure Cloudinary before uploading files.", 503);
      try {
        files.set(i, await validatePhoto(file));
      } catch {
        return fail("Check photo " + (i + 1) + ". Use a valid JPG, PNG or WebP file.");
      }
      photos.push({ url: "", alt });
    } else {
      const original = old.find((p) => p.url === item.url);
      const url = original?.url ?? photoLink(item.url);
      if (!url || photos.some((p) => p.url === url))
        return fail("Use a unique HTTPS link or /images/ path for each photo.");
      photos.push({ url, alt, asset: original?.asset });
    }
  }
  const added: TourPhoto[] = [];
  try {
    // Finish all storage operations before locking the tour.
    const uploads = await Promise.allSettled(
      Array.from(files, async ([i, bytes]) => {
        photos[i] = await storePhoto(id, bytes, photos[i].alt);
        added.push(photos[i]);
      }),
    );
    if (uploads.some((x) => x.status === "rejected")) {
      await cleanup(id, added);
      return fail("Upload failed. Check storage settings and retry.", 502);
    }
    const saved = await db.transaction(async (tx) => {
      if (!(await lockTour(tx, id))) return null;
      const current = await tx.orm.public.Tour.where({ id }).first();
      const latest = await tx.orm.public.TourGuide.where({ tourId: id }).first();
      if (
        !current ||
        current.coverImage !== tour.coverImage ||
        (latest?.gallery ?? null) !== (guide?.gallery ?? null)
      )
        return null;
      const gallery = photos.length ? JSON.stringify(photos) : null;
      await tx.orm.public.TourGuide.upsert({
        conflictOn: { tourId: id },
        create: { tourId: id, gallery },
        update: { gallery },
      });
      return tx.orm.public.Tour.where({ id }).update({ coverImage: photos[0]?.url ?? null });
    });
    if (!saved) {
      await cleanup(id, added);
      return conflict();
    }
    await cleanup(
      id,
      old.filter((p) => !photos.some((next) => next.url === p.url)),
    );
    revalidatePath("/");
    revalidatePath("/tours");
    revalidatePath("/tours/[slug]", "page");
    revalidatePath("/admin/tours/" + id);
    return Response.json({
      photos: readPhotos(saved.coverImage, JSON.stringify(photos)),
      updatedAt: saved.updatedAt,
    });
  } catch {
    await cleanup(id, added);
    return fail("Could not save photos. Reload and try again.", 500);
  }
}
