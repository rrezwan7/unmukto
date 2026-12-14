import "server-only";
import { db } from "@/prisma/db";

export async function guideAvailable() {
  const [schema] = await db.runtime().query(
    db.raw.sql`
 SELECT to_regclass('public."TourGuide"') IS NOT NULL AND to_regclass('public."DeparturePickup"') IS NOT NULL AS ready
 `
      .returnsRow({ ready: "pg/bool@1" })
      .build(),
  );
  return schema.ready;
}
export async function publicGuide(tourId: number, ids: number[]) {
  if (!(await guideAvailable())) return { guide: null, pickups: [] };
  const [guide, pickups] = await Promise.all([
    db.orm.public.TourGuide.where({ tourId }).first(),
    ids.length ? db.orm.public.DeparturePickup.where((row) => row.departureId.in(ids)).all() : [],
  ]);
  return { guide: guide ?? null, pickups };
}
