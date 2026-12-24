"use server";
import { requireAdminPage } from "@/lib/admin-auth";
import { saveWebsite } from "@/lib/content-write";
import { parseContent, sections, type Section } from "@/lib/website";
import {logActivity} from "@/lib/staff";
import { revalidatePath } from "next/cache";

export async function saveContent(section: Section, raw: string, revision: number, publish: boolean) {
  const actor=await requireAdminPage();
  if (
    !sections.includes(section) ||
    typeof raw !== "string" ||
    typeof publish !== "boolean" ||
    !Number.isSafeInteger(revision)
  )
    return { error: "Invalid edit." };
  const valid = parseContent(section, raw, !publish);
  if (!valid)
    return {
      error:
        section === "contact"
          ? "Check your email, international numbers (+ country code) and HTTPS profile links for each platform."
          : "Check both languages and the length of each field. Complete both translations before publishing.",
    };
  const value = JSON.stringify(valid);
  const saved = await saveWebsite(section, value, revision, publish);
  if (!saved) return { error: "Someone saved this page since you opened it. Copy your changes and reload." };
  await logActivity(actor,"Website","Saved website content");
  revalidatePath("/admin/content", "layout");
  if (publish) revalidatePath("/", "layout");
  return { revision: revision + 1 };
}
