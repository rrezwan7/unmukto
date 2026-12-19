import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/prisma/db";
import { sections, parseContent, identifyQuestions } from "@/lib/website";
import { startingContent } from "@/lib/website-defaults";
import { website, contentReady } from "@/lib/website-server";
import { Editor } from "./editor";

export default async function Page({ params }: PageProps<"/admin/content/[section]">) {
  await requireAdminPage();
  const { section } = await params;
  const key = sections.find((k) => k === section);
  if (!key || !(await contentReady())) notFound();
  const row = await db.orm.public.WebsiteContent.where({ section: key }).first();
  const value = parseContent(key, row?.draft ?? row?.published ?? "", true) ?? startingContent[key];
  return (
    <Editor
      key={key}
      section={key}
      initial={Array.isArray(value) ? identifyQuestions(value) : value}
      contact={(await website()).contact}
      revision={row?.revision ?? 0}
      published={!!row?.published}
      draft={!!row?.draft}
    />
  );
}
