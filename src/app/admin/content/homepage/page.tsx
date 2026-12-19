import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/prisma/db";
import { getPublicTours } from "@/lib/catalog";
import { website } from "@/lib/website-server";
import { storageMode } from "@/lib/photo-storage";
import { areas, defaults, readBlock } from "@/lib/homepage";
import { HomeEditor } from "./editor";
export default async function Page() {
  await requireAdminPage();
  const [site, trips, rows, tourNames] = await Promise.all([
    website(),
    getPublicTours(),
    db.orm.public.WebsiteContent.all(),
    db.orm.public.Tour.select("title").all(),
  ]);
  const initial = areas.map((area) => {
    const row = rows.find((r) => r.section === area);
    return {
      value: readBlock(area, row?.draft ?? row?.published ?? "") ?? defaults[area],
      revision: row?.revision ?? 0,
      draft: !!row?.draft,
      live: !!row?.published,
    };
  });
  const tours = Array.from(
    new Map(trips.filter((t) => t.status === "open").map((t) => [t.tourId, t.title])),
    ([id, title]) => ({ id, title }),
  );
  return (
    <HomeEditor
      initial={initial}
      tours={tours}
      tourNames={[...new Set(tourNames.map((t) => t.title))].sort()}
      faq={site.faq.map((q) => ({ id: q.id, question: q.question }))}
      upload={storageMode() !== "links"}
      now={new Date().getTime()}
    />
  );
}
