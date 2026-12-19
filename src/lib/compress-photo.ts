import { maxPhotoBytes } from "./tour-photos";
// Keep a full 12-photo request below 4 MB, including multipart fields.
export async function compress(file: File, maxSide = 1920) {
  if (!["image/png", "image/webp", "image/jpeg"].includes(file.type) || file.size > 15 * 1024 * 1024)
    throw Error("Choose JPG, PNG or WebP files up to 15 MB each.");
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw Error("Image processing unavailable.");
    for (const [size, quality] of [
      [1920, 0.88],
      [1600, 0.79],
      [1280, 0.73],
      [960, 0.64],
      [720, 0.55],
    ]) {
      const scale = Math.min(1, Math.min(size, maxSide) / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
      if (blob && blob.size <= maxPhotoBytes) return new File([blob], "photo.webp", { type: blob.type });
    }
    throw Error("Try a smaller photo.");
  } finally {
    image.close();
  }
}
