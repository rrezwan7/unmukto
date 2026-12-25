"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowUp,
  ArrowDown,
  GripVertical,
  ImagePlus,
  Monitor,
  Smartphone,
  X,
  Eye,
  Plus,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Stories, Figures } from "./stories";
import {
  pictures,
  areaNames,
  defaults,
  icons,
  positions,
  inWindow,
  type Block,
  type Banner,
} from "@/lib/homepage";
import { local, type TextPair } from "@/lib/website";
import { compress } from "@/lib/compress-photo";
import { delivery } from "@/lib/tour-photos";

type Entry = { value: Block; revision: number; draft: boolean; live: boolean };
type Props = {
  initial: Entry[];
  tourNames: string[];
  tours: { id: number; title: string }[];
  faq: { id: string; question: TextPair }[];
  upload: boolean;
  now: number;
};
const select = "border rounded-lg px-3 py-2.5 bg-white text-sm w-full min-w-0";
const box = "border rounded-xl p-4 sm:p-5 space-y-4 bg-white min-w-0";
const label = "grid gap-1.5 text-sm font-medium min-w-0";

function Preview({ url, close }: { url: string; close: () => void }) {
  const [mobile, setMobile] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    const observer = new ResizeObserver((entries) => setWidth(entries[0].contentRect.width));
    observer.observe(holder.current!);
    return () => {
      observer.disconnect();
      el.close();
    };
  }, []);
  const screen = mobile ? 390 : 1280;
  const scale = Math.min(1, width / screen);
  return (
    <dialog
      ref={dialog}
      onCancel={close}
      className="m-auto rounded-xl w-[96vw] max-w-[1350px] bg-stone-100 backdrop:bg-black/60"
    >
      <div className="flex items-center gap-2 p-3 bg-white">
        <Button size="sm" variant={!mobile ? "default" : "outline"} onClick={() => setMobile(false)}>
          <Monitor />
          Desktop
        </Button>
        <Button size="sm" variant={mobile ? "default" : "outline"} onClick={() => setMobile(true)}>
          <Smartphone />
          Mobile
        </Button>
        <Button className="ml-auto" size="icon" variant="ghost" aria-label="Close preview" onClick={close}>
          <X />
        </Button>
      </div>
      <div ref={holder} className="overflow-hidden h-[75dvh]">
        {scale > 0 && (
          <iframe
            key={url.includes("#") ? screen : "homepage"}
            title="Homepage preview"
            src={url}
            className="origin-top-left border-0 bg-white"
            style={{
              width: screen,
              maxWidth: "none",
              height: "calc(75dvh / " + scale + ")",
              transform: "scale(" + scale + ")",
              marginLeft: Math.max(0, (width - screen) / 2),
            }}
          />
        )}
      </div>
    </dialog>
  );
}

export function HomeEditor({ initial, tours, tourNames, faq, upload, now }: Props) {
  const [rows, setRows] = useState(initial);
  const [tab, setTab] = useState(0);
  const row = rows[tab];
  const [value, setValue] = useState(row.value);
  const [en, setEn] = useState(false);
  const [index, setIndex] = useState(0);
  const [saving, setSaving] = useState("");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState("");
  const [files, setFiles] = useState(() => new Map<string, { file: File; src: string }>());
  const drag = useRef<number | null>(null);
  const dirty = row.value !== value;
  const lang = en ? "en" : "bn";
  const banner = value.area === "banner" ? value.items[index] : undefined;
  function change(next: Block) {
    setValue(next);
    setMessage("");
    setError("");
  }
  function patch(delta: Partial<Banner>) {
    if (value.area === "banner")
      change({ ...value, items: value.items.map((b, i) => (i === index ? { ...b, ...delta } : b)) });
  }
  function pair(title: string, p: TextPair, max: number, update: (v: TextPair) => void) {
    const props = {
      value: p[lang],
      maxLength: max,
      lang,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        update({ ...p, [lang]: e.target.value }),
    };
    return (
      <label className={label}>
        {title}
        {max > 90 ? <Textarea {...props} /> : <Input {...props} />}
      </label>
    );
  }
  function target(id: number, update: (id: number) => void) {
    return (
      <label className={label}>
        Button destination
        <select className={select} value={id} onChange={(e) => update(Number(e.target.value))}>
          <option value={0}>All tours</option>
          {!!id && !tours.some((t) => t.id === id) && (
            <option value={id}>Unavailable · opens all tours</option>
          )}
          {tours.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>
      </label>
    );
  }
  function timing(b: Pick<Banner, "enabled" | "start" | "end">, update: (v: Partial<typeof b>) => void) {
    return (
      <div className="space-y-3">
        <label className="flex items-center gap-2 font-semibold">
          <input
            type="checkbox"
            checked={b.enabled}
            onChange={(e) => update({ enabled: e.target.checked })}
          />
          {value.area === "notice" ? "Show announcement" : "Enable promotion"}
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          {(["start", "end"] as const).map((k) => (
            <label className={label} key={k}>
              {k === "start" ? "Starts" : "Ends"}
              <Input
                className="min-w-0"
                type="datetime-local"
                value={b[k]}
                onChange={(e) => update({ [k]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Bangladesh time.{" "}
          {value.area === "notice"
            ? "Leave dates blank to show until disabled."
            : "Set both dates. The default banner returns at the end."}
        </p>
      </div>
    );
  }
  async function choose(file: File, device: "desktop" | "mobile" | ((url: string) => void)) {
    setError("");
    setBusy("Preparing image…");
    try {
      const image = await compress(file, typeof device === "function" ? 480 : 1920);
      const key = "upload-" + crypto.randomUUID();
      const src = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result));
        r.onerror = reject;
        r.readAsDataURL(image);
      });
      setFiles(new Map(files).set(key, { file: image, src }));
      if (typeof device === "function") return device(key);
      if (!banner) return;
      patch({
        [device]: { ...banner[device], url: key },
        ...(!banner.desktop.url &&
        !banner.mobile.url &&
        banner.place.en === defaults.banner.items[0].place.en &&
        banner.place.bn === defaults.banner.items[0].place.bn
          ? { place: { bn: "", en: "" } }
          : {}),
      });
    } catch {
      setError("Choose a valid JPG, PNG or WebP image up to 15 MB.");
    } finally {
      setBusy("");
      setSaving("");
    }
  }
  function photo(b: Banner, k: "desktop" | "mobile") {
    const img = b[k];
    const name = k === "desktop" ? "Desktop" : "Mobile";
    return (
      <div key={k} className="min-w-0 space-y-2">
        <div className="font-semibold text-sm">
          {name}{" "}
          <small className="font-normal text-muted-foreground">
            {k === "desktop" ? "1920 × 760" : "Optional · 900 × 1100"}
          </small>
        </div>
        <div className="relative h-36 rounded-xl overflow-hidden bg-emerald-50">
          {img.url ? (
            <Image
              fill
              unoptimized
              className="object-cover"
              style={{ objectPosition: img.position }}
              src={files.get(img.url)?.src ?? delivery(img.url, 640)}
              alt={name + " banner"}
            />
          ) : k === "desktop" ? (
            <div className="absolute inset-0 bg-[url('/images/bangladesh.jpg')] bg-[length:100%_auto] bg-top" />
          ) : (
            <span className="grid place-items-center h-full text-sm text-emerald-900">
              Uses desktop image
            </span>
          )}
        </div>
        <div className="flex gap-2 flex-wrap">
          {upload && (
            <label className="border rounded-lg flex gap-2 items-center py-2 px-3 cursor-pointer text-sm has-focus-visible:ring-2">
              <ImagePlus size={16} />
              {img.url ? "Replace" : "Upload"}
              <input
                type="file"
                aria-label={name + " photo"}
                className="sr-only"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void choose(file, k);
                }}
              />
            </label>
          )}
          {img.url && (
            <Button variant="ghost" size="sm" onClick={() => patch({ [k]: { ...img, url: "" } })}>
              Remove
            </Button>
          )}
        </div>
        {(img.url || (k === "mobile" && b.desktop.url)) && (
          <label className={label}>
            Image position
            <select
              className={select}
              value={img.position}
              onChange={(e) => patch({ [k]: { ...img, position: e.target.value } })}
            >
              {positions.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
        )}
      </div>
    );
  }
  async function save(mode: "draft" | "preview" | "publish") {
    const publish = mode === "publish";
    if (
      busy ||
      (publish &&
        !confirm("Publish this section in both languages? Scheduled changes follow Bangladesh time."))
    )
      return;
    setSaving(mode);
    setBusy(publish ? "Publishing…" : "Saving…");
    setError("");
    setMessage("");
    try {
      const form = new FormData();
      form.set("area", value.area);
      form.set("revision", String(row.revision));
      form.set("value", JSON.stringify(value));
      form.set("publish", String(publish));
      for (const { url } of pictures(value)) {
        const pending = files.get(url);
        if (pending) form.set(url, pending.file);
      }
      const response = await fetch("/api/admin/homepage", { method: "PUT", body: form });
      const data = await response.json();
      if (!response.ok) throw Error(data.error ?? "Save failed.");
      setFiles(new Map());
      setRows(
        rows.map((entry, i) =>
          i === tab
            ? { value: data.value, revision: data.revision, draft: !publish, live: entry.live || publish }
            : entry,
        ),
      );
      setValue(data.value);
      setMessage(publish ? "Published in both languages." : "Draft saved. The live homepage is unchanged.");
      if (mode === "preview")
        setPreview(
          "/homepage-preview?area=" +
            value.area +
            "&lang=" +
            lang +
            "&index=" +
            index +
            "&revision=" +
            data.revision +
            (value.area === "testimonials" || value.area === "figures" ? "#" + value.area : ""),
        );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save. Please retry.");
    } finally {
      setBusy("");
      setSaving("");
    }
  }
  function move(from: number, to: number) {
    if (value.area !== "featured" || from === to) return;
    const ids = [...value.ids];
    ids.splice(to, 0, ...ids.splice(from, 1));
    change({ ...value, ids });
  }
  return (
    <main className="mx-auto max-w-4xl px-4 py-7 space-y-5">
      <Link href="/admin/content" className="text-sm underline">
        ← Website content
      </Link>
      <div className="flex justify-between items-center flex-wrap gap-3">
        <h1 className="text-2xl font-bold">Homepage</h1>
        <Link className="text-sm underline" href="/" target="_blank">
          View live page ↗
        </Link>
      </div>
      <fieldset disabled={!!busy} className="min-w-0 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 rounded-xl bg-stone-100 p-1">
          {rows.map((entry, i) => (
            <button
              key={i}
              aria-pressed={tab === i}
              onClick={() => {
                if (i === tab || (dirty && !confirm("Discard unsaved changes in this section?"))) return;
                setFiles(new Map());
                setTab(i);
                setIndex(0);
                change(entry.value);
              }}
              className="flex-1 rounded-lg px-2 py-3 cursor-pointer text-sm font-semibold aria-pressed:bg-white aria-pressed:shadow-sm"
            >
              {areaNames[entry.value.area]}
              {entry.draft && (
                <span aria-label="Draft" className="text-amber-700">
                  {" "}
                  •
                </span>
              )}
            </button>
          ))}
        </div>
        <div className="flex items-center flex-wrap gap-2 justify-between">
          <div className="inline-flex rounded-lg bg-stone-100 p-1">
            {["বাংলা", "English"].map((l, i) => (
              <button
                key={l}
                aria-pressed={en === !!i}
                onClick={() => setEn(!!i)}
                className="cursor-pointer text-sm px-3 py-2 rounded-md aria-pressed:bg-white aria-pressed:shadow-sm"
              >
                {l}
              </button>
            ))}
          </div>
          <span className="text-sm text-muted-foreground">
            {dirty
              ? "Unsaved changes"
              : row.draft
                ? "Saved draft"
                : row.live
                  ? "Published"
                  : "Using defaults"}
          </span>
        </div>
        {value.area === "banner" && banner && (
          <>
            <div className="flex gap-2 flex-wrap items-center">
              <select
                aria-label="Banner"
                className={select + " sm:max-w-md"}
                value={index}
                onChange={(e) => setIndex(Number(e.target.value))}
              >
                {value.items.map((b, i) => (
                  <option key={i} value={i}>
                    {i === 0
                      ? "Default banner"
                      : (!b.enabled
                          ? "Disabled"
                          : !b.start || !b.end
                            ? "Set dates"
                            : inWindow(b, now)
                              ? "Active"
                              : Date.parse(b.end + "+06:00") <= now
                                ? "Ended"
                                : "Scheduled") +
                        " · " +
                        (local(b.headline, en) || "Promotion " + i)}
                  </option>
                ))}
              </select>
              <Button
                disabled={value.items.length >= 6}
                variant="outline"
                onClick={() => {
                  setIndex(value.items.length);
                  change({
                    ...value,
                    items: [
                      ...value.items,
                      {
                        ...defaults.banner.items[0],
                        headline: { bn: "", en: "" },
                        place: { bn: "", en: "" },
                        label: { en: "View tours", bn: "ট্যুর দেখুন" },
                      },
                    ],
                  });
                }}
              >
                <Plus />
                Add promotion
              </Button>
              {index > 0 && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    if (confirm("Remove this promotion from the draft?")) {
                      setIndex(0);
                      change({ ...value, items: value.items.filter((_, i) => index !== i) });
                    }
                  }}
                >
                  Remove promotion
                </Button>
              )}
            </div>
            <div className={box}>
              {index > 0 && timing(banner, patch)}
              <div className="grid sm:grid-cols-2 gap-4">
                {photo(banner, "desktop")}
                {photo(banner, "mobile")}
              </div>
              {!upload && <p>Configure Cloudinary to upload images.</p>}
              <label className="flex gap-4 items-center flex-wrap text-sm">
                Extra shading{" "}
                <input
                  type="range"
                  min={0}
                  max={80}
                  step={5}
                  value={banner.overlay}
                  onChange={(e) => patch({ overlay: Number(e.target.value) })}
                />
                {banner.overlay}%
              </label>
              {pair("Headline", banner.headline, 66, (headline) => patch({ headline }))}
              {pair("Supporting text", banner.description, 145, (description) => patch({ description }))}
              {pair("Photo location (optional)", banner.place, 55, (place) => patch({ place }))}
              <div className="grid gap-3 sm:grid-cols-2">
                {pair("Button text (optional)", banner.label, 36, (label) => patch({ label }))}
                {target(banner.tourId, (tourId) => patch({ tourId }))}
              </div>
              <p className="text-xs text-muted-foreground">
                Leave both button labels blank for search only. Unavailable destinations open all tours.
                Preview shows the selected banner regardless of schedule.
              </p>
            </div>
          </>
        )}
        {value.area === "notice" && (
          <div className={box}>
            {timing(value, (delta) => change({ ...value, ...delta }))}
            {pair("Message", value.message, 150, (message) => change({ ...value, message }))}
            {pair("Button text", value.label, 36, (label) => change({ ...value, label }))}
            {target(value.tourId, (tourId) => change({ ...value, tourId }))}
          </div>
        )}
        {value.area === "featured" && (
          <div className={box}>
            <h2 className="font-bold">Featured tours</h2>
            {["Automatic selection", "Choose featured tours"].map((name, i) => (
              <label key={i} className="flex gap-2 items-center text-sm">
                <input
                  type="radio"
                  name="selection"
                  checked={value.manual === !!i}
                  onChange={() => change({ ...value, manual: !!i })}
                />
                {name}
              </label>
            ))}
            {value.manual && (
              <>
                {value.ids.map((id, i) => (
                  <div
                    key={id}
                    draggable
                    onDragStart={(e) => {
                      drag.current = i;
                      e.dataTransfer.setData("text/plain", String(i));
                    }}
                    onDragEnd={() => (drag.current = null)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (drag.current !== null) move(drag.current, i);
                      drag.current = null;
                    }}
                    className="flex items-center rounded-lg border p-2 gap-1 text-sm cursor-grab"
                  >
                    <GripVertical className="shrink-0" size={17} />
                    <span className="flex-1 min-w-0 wrap-anywhere">
                      {tours.find((t) => t.id === id)?.title ?? "Unavailable"}
                    </span>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Move up"
                      disabled={!i}
                      onClick={() => move(i, i - 1)}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Move down"
                      disabled={i === value.ids.length - 1}
                      onClick={() => move(i, i + 1)}
                    >
                      <ArrowDown />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Remove tour"
                      onClick={() => change({ ...value, ids: value.ids.filter((t) => t !== id) })}
                    >
                      <X />
                    </Button>
                  </div>
                ))}
                {value.ids.length < 3 && (
                  <select
                    aria-label="Add tour"
                    className={select}
                    value=""
                    onChange={(e) => change({ ...value, ids: [...value.ids, Number(e.target.value)] })}
                  >
                    <option value="" disabled>
                      + Select a tour
                    </option>
                    {tours
                      .filter((t) => !value.ids.includes(t.id))
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                  </select>
                )}
              </>
            )}
            <p className="text-sm text-muted-foreground">
              Up to three tours. Empty spots and unavailable choices are filled automatically using current
              departures.
            </p>
          </div>
        )}
        {value.area === "testimonials" && (
          <Stories
            value={value}
            change={change}
            en={en}
            tours={tourNames}
            previewUrl={(url) => files.get(url)?.src ?? delivery(url, 160)}
            upload={upload ? choose : undefined}
          />
        )}
        {value.area === "figures" && <Figures value={value} change={change} />}
        {value.area === "sections" && (
          <>
            <div className={box}>
              {pair("Tour section heading", value.heading, 60, (heading) => change({ ...value, heading }))}
              {pair("Subtitle (optional)", value.subtitle, 150, (subtitle) => change({ ...value, subtitle }))}
            </div>
            <div className={box}>
              <h2 className="font-bold">Why Unmukto</h2>
              {value.benefits.map((b, i) => {
                const update = (fields: Partial<typeof b>) =>
                  change({
                    ...value,
                    benefits: value.benefits.map((other, j) => (j === i ? { ...b, ...fields } : other)),
                  });
                return (
                  <div key={i} className="space-y-3 border-t pt-4">
                    <div className="grid sm:grid-cols-[145px_1fr] gap-3">
                      <label className={label}>
                        Icon
                        <select
                          className={select}
                          value={b.icon}
                          onChange={(e) => update({ icon: e.target.value as typeof b.icon })}
                        >
                          {icons.map((name) => (
                            <option key={name}>{name}</option>
                          ))}
                        </select>
                      </label>
                      {pair("Benefit " + (i + 1), b.title, 45, (title) => update({ title }))}
                    </div>
                    {pair("Description", b.body, 120, (body) => update({ body }))}
                  </div>
                );
              })}
            </div>
            <div className={box}>
              <h2 className="font-bold">Common questions</h2>
              <p className="text-sm">
                Choose up to three in display order. Other spaces use visible FAQs automatically.
              </p>
              {[0, 1, 2].map((i) => (
                <select
                  key={i}
                  aria-label={"Question " + (i + 1)}
                  className={select}
                  disabled={i > value.faqIds.length}
                  value={value.faqIds[i] ?? ""}
                  onChange={(e) => {
                    const ids = [...value.faqIds];
                    ids[i] = e.target.value;
                    change({ ...value, faqIds: ids.filter(Boolean) });
                  }}
                >
                  <option value="">Automatic</option>
                  {value.faqIds[i] && !faq.some((q) => q.id === value.faqIds[i]) && (
                    <option value={value.faqIds[i]}>Hidden or removed · automatic</option>
                  )}
                  {faq.map((q) => (
                    <option
                      disabled={value.faqIds.includes(q.id) && value.faqIds[i] !== q.id}
                      key={q.id}
                      value={q.id}
                    >
                      {local(q.question, en)}
                    </option>
                  ))}
                </select>
              ))}
              <Link href="/admin/content/contact" target="_blank" className="block underline text-sm">
                Edit shared contact details ↗
              </Link>
            </div>
          </>
        )}
        <div className="sticky bottom-0 py-3 bg-white border-t z-10 flex flex-wrap gap-2 items-center">
          <Button variant="outline" aria-busy={!!busy && saving === "draft"} onClick={() => save("draft")}>
            Save draft
          </Button>
          <Button variant="outline" aria-busy={!!busy && saving === "preview"} onClick={() => save("preview")}>
            <Eye />
            Save & preview
          </Button>
          <Button className="bg-emerald-900" aria-busy={!!busy && saving === "publish"} onClick={() => save("publish")}>
            Publish
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              if (
                confirm(
                  "Reset this section to defaults? This replaces unsaved edits. Save or publish to apply.",
                )
              ) {
                setIndex(0);
                setFiles(new Map());
                change(structuredClone(defaults[value.area]));
              }
            }}
          >
            <RotateCcw />
            Restore defaults
          </Button>
          <span className="text-sm text-emerald-800" role="status">
            {busy || message}
          </span>
          {error && (
            <p role="alert" className="text-red-700 text-sm">
              {error}
            </p>
          )}
        </div>
      </fieldset>
      {preview && <Preview url={preview} close={() => setPreview("")} />}
    </main>
  );
}
