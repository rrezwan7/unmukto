import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { v2 as cloudinary } from "cloudinary";
import { type TourPhoto, maxPhotoBytes } from "./tour-photos";

export const photoDirectory = join(homedir(), ".local/share/unmukto-demo/photos");
export const localPhotos = process.env.UNMUKTO_DEMO === "true" && !process.env.VERCEL;
export function storageMode() {
  if (localPhotos) return "demo";
  return process.env.CLOUDINARY_URL?.startsWith("cloudinary://") ? "cloud" : "links";
}
export async function validatePhoto(file: File) {
  if (!file.size || file.size > maxPhotoBytes) throw Error("Invalid size");
  const input = sharp(Buffer.from(await file.arrayBuffer()), {
    limitInputPixels: 4000000,
    failOn: "warning",
  });
  const info = await input.metadata();
  if (!["webp", "jpeg", "png"].includes(info.format) || (info.pages ?? 1) > 1) throw Error("Invalid type");
  return input
    .rotate()
    .resize({ width: 1920, height: 1920, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 87 })
    .toBuffer();
}
export async function storePhoto(id: number, bytes: Buffer, alt: string): Promise<TourPhoto> {
  const name = id + "-" + randomUUID();
  if (localPhotos) {
    await mkdir(photoDirectory, { recursive: true });
    await writeFile(join(photoDirectory, name + ".webp"), bytes, { flag: "wx" });
    return { url: "/images/demo/" + name + ".webp", asset: name, alt };
  }
  if (storageMode() !== "cloud") throw Error("Storage unavailable");
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { public_id: "unmukto/tours/" + name, overwrite: false, resource_type: "image", timeout: 25000 },
      (err, result) => {
        if (err || !result) reject(err ?? Error("Upload failed"));
        else resolve({ url: result.secure_url, asset: name, alt });
      },
    );
    stream.on("error", reject);
    stream.end(bytes);
  });
}

// Only assets created for this tour qualify. A pasted link never grants deletion rights.
export async function removePhoto(id: number, { asset, url }: TourPhoto) {
  if (!asset || !asset.startsWith(id + "-") || !/^\d+-[0-9a-f-]{36}$/.test(asset)) return;
  if (localPhotos && url === "/images/demo/" + asset + ".webp")
    await unlink(join(photoDirectory, asset + ".webp"));
  else if (
    storageMode() === "cloud" &&
    url.endsWith("/unmukto/tours/" + asset + ".webp") &&
    url.startsWith("https://res.cloudinary.com/" + cloudinary.config().cloud_name + "/")
  )
    await cloudinary.uploader.destroy("unmukto/tours/" + asset, { invalidate: true });
}
