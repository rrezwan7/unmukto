import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/prisma/db";
import { couponSchema, groupSchema, dhakaDay } from "@/lib/discounts";
import { usage } from "@/lib/offers-server";
import { Manager } from "./manager";

export default async function Page({ searchParams }: PageProps<"/admin/coupons">) {
  await requireAdminPage();
  const [tours, coupons, groups, counts] = await Promise.all([
    db.orm.public.Tour.select("id", "title").all(),
    db.orm.public.Coupon.all(),
    db.orm.public.GroupOffer.all(),
    usage(),
  ]);
  return (
    <main className="mx-auto max-w-4xl space-y-5 px-4 py-6">
      <Link href="/admin/setup" className="text-sm text-muted-foreground">
        ← Setup
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">Coupons & group discounts</h1>
      <Manager
        today={dhakaDay()}
        initial={Number((await searchParams).tour) || 0}
        tours={tours}
        groups={groups.map((g) => ({ ...g, settings: groupSchema.parse(JSON.parse(g.settings)) }))}
        coupons={coupons
          .sort((a, b) => a.code.localeCompare(b.code))
          .map((c) => ({
            ...c,
            settings: couponSchema.parse(JSON.parse(c.settings)),
            real: counts.find((r) => !r.sandbox && r.code === c.code)?.used ?? 0,
            demo: counts.find((r) => r.sandbox && r.code === c.code)?.used ?? 0,
          }))}
      />
      <footer className="flex flex-wrap gap-5 text-sm underline underline-offset-4">
        <Link href="/admin/reports?tab=discounts&period=all">Discount reports</Link>
        <Link href="/admin/content/homepage">Edit homepage banner</Link>
      </footer>
    </main>
  );
}
