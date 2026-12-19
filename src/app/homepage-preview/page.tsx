import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/admin-auth";
import { Discovery } from "@/components/discovery";
import { db } from "@/prisma/db";
import { areas, readBlock } from "@/lib/homepage";
export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };
export default async function Preview({ searchParams }: PageProps<"/homepage-preview">) {
  await requireAdminPage();
  const query = await searchParams;
  const area = areas.find((a) => a === query.area);
  if (!area) notFound();
  const row = await db.orm.public.WebsiteContent.where({ section: area }).first();
  const block = readBlock(area, row?.draft ?? row?.published ?? "");
  if (!block || String(row?.revision) !== query.revision) notFound();
  return <Discovery home preview={{ block, index: Number(query.index), en: query.lang === "en" }} />;
}
