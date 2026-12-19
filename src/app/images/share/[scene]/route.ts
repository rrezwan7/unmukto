import sharp from "sharp";
import path from "node:path";

// The existing homepage artwork has a panorama over three destination photos.
const crops = {
  hills: { left: 0, top: 0, width: 1536, height: 540 },
  coast: { left: 516, top: 650, width: 504, height: 300 },
  tea: { left: 1028, top: 650, width: 504, height: 300 },
};
export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(crops).map((scene) => ({ scene }));
}
export async function GET(_: Request, { params }: RouteContext<"/images/share/[scene]">) {
  const { scene } = await params;
  if (!Object.hasOwn(crops, scene)) return new Response(null, { status: 404 });
  const data = await sharp(path.join(process.cwd(), "public/images/bangladesh.jpg"))
    .extract(crops[scene as keyof typeof crops])
    .resize(1200, 630)
    .jpeg({ quality: 88 })
    .toBuffer();
  return new Response(new Uint8Array(data), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400" },
  });
}
