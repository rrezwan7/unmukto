"use client";
import { useState } from "react";
import Link from "next/link";
import { Eye, ArrowUp, ArrowDown, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { WebsiteBody } from "@/components/website/body";
import {
  categories,
  socialFields,
  parseContent,
  pathFor,
  titles,
  type Contact,
  type Content,
  type Question,
  type Section,
} from "@/lib/website";
import { saveContent } from "./save";

function FaqEditor({
  items,
  lang,
  update,
}: {
  items: Question[];
  lang: "bn" | "en";
  update: (items: Question[]) => void;
}) {
  function edit(index: number, changes: Partial<Question>) {
    update(items.map((q, i) => (i === index ? { ...q, ...changes } : q)));
  }
  function move(from: number, to: number) {
    const copy = [...items];
    copy.splice(to, 0, ...copy.splice(from, 1));
    update(copy);
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Homepage selections take priority, followed by the first visible questions. Order and visibility apply
        to both languages.
      </p>
      {items.map((q, i) => (
        <details key={q.id ?? i} className="rounded-xl bg-white border p-4">
          <summary className="cursor-pointer font-medium wrap-anywhere">
            {i + 1}. {q.hidden ? "(Hidden) " : ""}
            {q.question[lang] || "New question"}
          </summary>
          <div className="space-y-3 mt-4">
            <div className="flex items-center flex-wrap gap-3">
              <select
                className="rounded-md border p-2"
                aria-label="Category"
                value={q.category}
                onChange={(e) => edit(i, { category: Number(e.target.value) })}
              >
                {categories.map((c, j) => (
                  <option value={j} key={j}>
                    {c[1]}
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={!q.hidden}
                  onChange={(e) => edit(i, { hidden: !e.target.checked })}
                />
                Visible
              </label>
            </div>
            <label className="grid gap-1">
              Question
              <Input
                maxLength={200}
                value={q.question[lang]}
                onChange={(e) => edit(i, { question: { ...q.question, [lang]: e.target.value } })}
              />
            </label>
            <label className="grid gap-1">
              Answer
              <Textarea
                rows={4}
                maxLength={1600}
                value={q.answer[lang]}
                onChange={(e) => edit(i, { answer: { ...q.answer, [lang]: e.target.value } })}
              />
            </label>
            <div className="flex gap-1 flex-wrap">
              <Button variant="outline" size="sm" disabled={!i} onClick={() => move(i, i - 1)}>
                <ArrowUp />
                Up
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={i === items.length - 1}
                onClick={() => move(i, i + 1)}
              >
                <ArrowDown />
                Down
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-red-700"
                onClick={() => {
                  if (confirm("Remove this question in both languages?"))
                    update(items.filter((_, j) => i !== j));
                }}
              >
                <Trash2 />
                Remove
              </Button>
            </div>
          </div>
        </details>
      ))}
      <Button
        variant="outline"
        disabled={items.length >= 60}
        onClick={() =>
          update([
            ...items,
            {
              id: crypto.randomUUID(),
              category: 0,
              question: { en: "", bn: "" },
              answer: { en: "", bn: "" },
              hidden: false,
            },
          ])
        }
      >
        <Plus />
        Add question
      </Button>
    </div>
  );
}

export function Editor({
  section,
  initial,
  contact,
  revision,
  published,
  draft,
}: {
  section: Section;
  initial: Content;
  contact: Contact;
  revision: number;
  published: boolean;
  draft: boolean;
}) {
  const [value, setValue] = useState(initial);
  const [version, setVersion] = useState(revision);
  const [en, setEn] = useState(false);
  const [live, setLive] = useState(published);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState<"draft" | "publish" | null>(null);
  const [message, setMessage] = useState(draft ? "Editing a saved draft." : "");
  const [error, setError] = useState("");
  const policy = pathFor(section).startsWith("/policies/");
  const lang = en ? "en" : "bn";
  function change(next: Content) {
    setValue(next);
    setMessage("Unsaved changes");
    setError("");
  }
  async function save(publish: boolean) {
    if (
      busy ||
      (publish &&
        !confirm("Publish this page in both languages? Visitors will see these changes immediately."))
    )
      return;
    setBusy(publish ? "publish" : "draft");
    setError("");
    setMessage("");
    try {
      const result = await saveContent(section, JSON.stringify(value), version, publish);
      if (result.error || !result.revision) {
        setError(result.error ?? "Save failed.");
        return;
      }
      setVersion(result.revision);
      if (publish) setLive(true);
      setMessage(publish ? "Published in both languages." : "Draft saved. The live website is unchanged.");
    } catch {
      setError("Could not save changes. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }
  const valid = parseContent(section, JSON.stringify(value), true);
  return (
    <main className="mx-auto max-w-4xl px-4 py-7 space-y-5">
      <Link href="/admin/content" className="text-sm underline">
        ← Website content
      </Link>
      <div className="flex gap-3 justify-between flex-wrap">
        <h1 className="text-2xl font-bold">{titles[section][1]}</h1>
        {(!policy || live) && (
          <Link target="_blank" className="underline text-sm" href={pathFor(section)}>
            View live page ↗
          </Link>
        )}
      </div>
      {policy && (
        <p className="rounded-xl bg-amber-50 text-amber-950 p-4 text-sm">
          {!live && "This policy is private. "}Review both translations with the business owner and legal
          adviser before publishing. Publishing updates the public date.
        </p>
      )}
      <fieldset disabled={!!busy} className="space-y-4 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-stone-100 p-1">
            {["বাংলা", "English"].map((label, i) => (
              <button
                key={label}
                aria-pressed={en === !!i}
                onClick={() => setEn(!!i)}
                className="px-4 py-2 text-sm rounded-lg cursor-pointer aria-pressed:bg-white aria-pressed:shadow-sm"
              >
                {label}
              </button>
            ))}
          </div>
          <Button variant="outline" onClick={() => setPreview(!preview)}>
            <Eye />
            {preview ? "Back to editor" : "Preview"}
          </Button>
        </div>
        {preview ? (
          valid ? (
            <div lang={lang} className="text-[#123e33] rounded-2xl bg-[#fafbf7] p-4 sm:p-7">
              <WebsiteBody
                section={section}
                value={valid}
                contact={"phone" in valid ? valid : contact}
                en={en}
              />
            </div>
          ) : (
            <p>Check the contact details before previewing.</p>
          )
        ) : Array.isArray(value) ? (
          <FaqEditor items={value} update={change} lang={lang} />
        ) : "phone" in value ? (
          <div className="space-y-4 rounded-xl border p-5">
            <p className="text-sm text-muted-foreground">
              Shared across both languages, tour pages and booking support. Include the country code, for
              example +8801712621585.
            </p>
            {(["phone", "whatsapp", "email"] as const).map((field, i) => (
              <label className="grid gap-1" key={field}>
                {["Phone", "WhatsApp (optional)", "Email"][i]}
                <Input
                  value={value[field]}
                  onChange={(e) => change({ ...value, [field]: e.target.value.trim() })}
                />
              </label>
            ))}
            <div className="pt-4 border-t space-y-3">
              <h2 className="text-lg font-semibold">Social links</h2>
              <p className="text-sm text-muted-foreground">
                Add full HTTPS links to your public profiles. Blank links stay hidden on Contact and in the
                footer. The WhatsApp number above also controls chat links across the site.
              </p>
              {socialFields.map(([key, name, , example]) => (
                <label className="grid gap-1" key={key}>
                  {name}
                  <Input
                    type="url"
                    maxLength={500}
                    placeholder={"https://" + example}
                    value={value[key] ?? ""}
                    onChange={(e) => change({ ...value, [key]: e.target.value.trim() })}
                  />
                </label>
              ))}
            </div>
          </div>
        ) : (
          <label className="grid gap-2 text-sm">
            Page content · {en ? "English" : "বাংলা"}
            <Textarea
              className="bg-white min-h-80 leading-7 p-4"
              lang={lang}
              value={value[lang]}
              onChange={(e) => change({ ...value, [lang]: e.target.value })}
              maxLength={18000}
            />
            <span className="text-muted-foreground">
              Start a heading with ## followed by a space. Each new line starts a paragraph.
            </span>
          </label>
        )}
        <div className="sticky bottom-0 border-t bg-white py-4 flex flex-wrap gap-3 items-center">
          <Button variant="outline" aria-busy={busy === "draft"} onClick={() => save(false)}>
            Save draft
          </Button>
          <Button className="bg-[#125b49]" aria-busy={busy === "publish"} onClick={() => save(true)}>
            Publish
          </Button>
          <span className="text-sm text-emerald-800" role="status">
            {busy ? "Saving…" : message}
          </span>
          {error && (
            <p className="text-sm text-red-700" role="alert">
              {error}
            </p>
          )}
        </div>
      </fieldset>
    </main>
  );
}
