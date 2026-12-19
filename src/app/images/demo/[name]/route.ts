import { localPhotos, photoDirectory } from "@/lib/photo-storage";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
export async function GET(_: Request, { params }: RouteContext<"/images/demo/[name]">) {
  const { name } = await params;
  if (localPhotos && /^\d+-[0-9a-f-]{36}\.webp$/.test(name)) {
    const data = await readFile(join(photoDirectory, name)).catch(() => null);
    if (data)
      return new Response(new Uint8Array(data), {
        headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=86400" },
      });
  }
  return new Response(null, { status: 404 });
}
