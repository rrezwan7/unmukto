import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/prisma/db";
import { sections, titles } from "@/lib/website";
import { contentReady } from "@/lib/website-server";
export default async function Content() {
  await requireAdminPage();
  const ready = await contentReady();
  const rows = ready ? await db.orm.public.WebsiteContent.all() : [];
  return (
    <main className="max-w-3xl mx-auto px-4 py-8">
      <Link href="/admin/setup" className="text-sm underline">
        ← Setup
      </Link>
      <h1 className="mt-5 font-bold text-2xl">Website content</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Edit Bangla and English together. Saved drafts stay private until you publish.
      </p>
      {!ready ? (
        <p className="my-6">The website content migration is required to edit these pages.</p>
      ) : (
        <>
          <Link
            href="/admin/content/homepage"
            className="flex items-center justify-between p-5 rounded-xl bg-emerald-50 text-emerald-950 mt-6 hover:bg-emerald-100"
          >
            <span>
              <strong>Homepage</strong>
              <span className="block text-sm mt-1">
                Banners, tours, announcements, testimonials and figures
              </span>
            </span>
            <ChevronRight />
          </Link>
          {[sections.slice(0, 3), sections.slice(3)].map((keys, i) => (
            <section className="mt-7" key={i}>
              <h2 className="font-semibold mb-3">{i ? "Policies" : "Public pages"}</h2>
              <div className="divide-y border rounded-xl overflow-hidden">
                {keys.map((key) => {
                  const row = rows.find((r) => r.section === key);
                  return (
                    <Link
                      key={key}
                      href={"/admin/content/" + key}
                      className="flex items-center justify-between gap-3 p-4 hover:bg-emerald-50/60"
                    >
                      <span className="font-medium">
                        {titles[key][1]}
                        {key === "contact" && " & social links"}
                      </span>
                      <span className="ml-auto text-xs text-right text-muted-foreground">
                        {row?.draft ? "Draft saved · " : ""}
                        {row?.publishedAt
                          ? "Published " +
                            new Date(row.publishedAt).toLocaleDateString("en-GB", {
                              dateStyle: "medium",
                              timeZone: "Asia/Dhaka",
                            })
                          : i
                            ? "Unpublished"
                            : "Default live"}
                      </span>
                      <ChevronRight size={17} className="shrink-0" />
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
        </>
      )}
    </main>
  );
}
