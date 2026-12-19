import { useState } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUp, ChevronDown, ImagePlus, Plus, Trash2, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { emptyStory, figureNames, type Home } from "@/lib/homepage";

type Editor<K extends keyof Home> = { value: Home[K]; change: (next: Home[K]) => void };
const field = "grid gap-1.5 text-sm font-medium min-w-0";
const hint = "text-sm text-muted-foreground";
const toggle = "flex items-center gap-2 font-semibold text-sm cursor-pointer";
export function Stories({
  value,
  change,
  en,
  tours,
  upload,
  previewUrl,
}: Editor<"testimonials"> & {
  en: boolean;
  tours: string[];
  upload?: (file: File, done: (url: string) => void) => Promise<void>;
  previewUrl: (url: string) => string;
}) {
  const [open, setOpen] = useState(0);
  const lang = en ? "en" : "bn";
  const items = value.items;
  function move(from: number, to: number) {
    const next = items.slice();
    next.splice(to, 0, ...next.splice(from, 1));
    change({ ...value, items: next });
    setOpen(to);
  }
  return (
    <div className="space-y-4">
      <div className="rounded-xl border p-4 space-y-2">
        <label className={toggle}>
          <input
            type="checkbox"
            checked={value.enabled}
            onChange={(e) => change({ ...value, enabled: e.target.checked })}
          />
          Show testimonials on homepage
        </label>
        <p className={hint}>
          Use genuine feedback and photos with permission. The same name, tour and month appear in both
          languages. Check the box above to see the slider in the preview.
        </p>
      </div>
      {items.map((story, i) => {
        const update = (patch: Partial<typeof story>) =>
          change({ ...value, items: items.map((s, j) => (i === j ? { ...s, ...patch } : s)) });
        return (
          <div key={i} className="rounded-xl border bg-white p-4">
            <div className="flex gap-1 items-center">
              <button
                className="flex gap-2 items-center text-left min-w-0 flex-1 cursor-pointer text-sm"
                aria-expanded={open === i}
                onClick={() => setOpen(open === i ? -1 : i)}
              >
                <ChevronDown className={open === i ? "rotate-180 shrink-0" : "shrink-0"} size={17} />
                <span className="min-w-0">
                  <b className="block truncate">{story.name || "Testimonial " + (i + 1)}</b>
                  <small className="block truncate text-muted-foreground">
                    {!story.enabled ? "Hidden" : story.tour || "Visible"}
                  </small>
                </span>
              </button>
              <Button
                size="icon"
                variant="ghost"
                aria-label={"Move testimonial " + (i + 1) + " up"}
                disabled={!i}
                onClick={() => move(i, i - 1)}
              >
                <ArrowUp />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                aria-label={"Move testimonial " + (i + 1) + " down"}
                disabled={i === items.length - 1}
                onClick={() => move(i, i + 1)}
              >
                <ArrowDown />
              </Button>
            </div>
            {open === i && (
              <div className="mt-4 pt-4 border-t space-y-4">
                <div className="flex items-center gap-3 flex-wrap">
                  {story.photo.url ? (
                    <Image
                      alt="Traveller"
                      width={56}
                      height={56}
                      className="object-cover rounded-full size-14"
                      src={previewUrl(story.photo.url)}
                      unoptimized
                    />
                  ) : (
                    <UserRound className="size-14 p-4 rounded-full bg-emerald-50 text-emerald-900" />
                  )}
                  {upload ? (
                    <label className="border rounded-lg flex gap-2 items-center py-2 px-3 cursor-pointer text-sm has-focus-visible:ring-2">
                      <ImagePlus size={17} />
                      {story.photo.url ? "Replace photo" : "Add photo"}
                      <input
                        type="file"
                        aria-label="Traveller photo"
                        className="sr-only"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (file) void upload(file, (url) => update({ photo: { url } }));
                        }}
                      />
                    </label>
                  ) : (
                    <span className={hint}>Configure Cloudinary to upload photos.</span>
                  )}
                  {story.photo.url && (
                    <Button variant="ghost" size="sm" onClick={() => update({ photo: { url: "" } })}>
                      Remove photo
                    </Button>
                  )}
                </div>
                <label className={field}>
                  Traveller name
                  <Input
                    maxLength={60}
                    value={story.name}
                    onChange={(e) => update({ name: e.target.value })}
                  />
                </label>
                <label className={field}>
                  Testimonial · {en ? "English" : "বাংলা"}
                  <Textarea
                    className="min-h-28"
                    lang={lang}
                    maxLength={360}
                    value={story.quote[lang]}
                    onChange={(e) => update({ quote: { ...story.quote, [lang]: e.target.value } })}
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className={field}>
                    Tour (optional)
                    <select
                      className="w-full min-w-0 rounded-lg border px-3 py-2"
                      value={story.tour}
                      onChange={(e) => update({ tour: e.target.value })}
                    >
                      <option value="">No tour</option>
                      {story.tour && !tours.includes(story.tour) && <option>{story.tour}</option>}
                      {tours.map((name) => (
                        <option key={name}>{name}</option>
                      ))}
                    </select>
                  </label>
                  <label className={field}>
                    Travel month (optional)
                    <Input
                      type="month"
                      value={story.month}
                      onChange={(e) => update({ month: e.target.value })}
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-2 justify-between items-center">
                  <label className={toggle}>
                    <input
                      type="checkbox"
                      checked={story.enabled}
                      onChange={(e) => update({ enabled: e.target.checked })}
                    />
                    Visible
                  </label>
                  <Button
                    variant="ghost"
                    className="text-red-700"
                    size="sm"
                    onClick={() => {
                      if (!confirm("Remove this testimonial? Publish to update the homepage.")) return;
                      change({
                        ...value,
                        enabled: value.enabled && items.length > 1,
                        items: items.filter((_, j) => j !== i),
                      });
                      setOpen(0);
                    }}
                  >
                    <Trash2 />
                    Remove testimonial
                  </Button>
                </div>
              </div>
            )}
          </div>
        );
      })}
      <Button
        variant="outline"
        disabled={items.length >= 12}
        onClick={() => {
          setOpen(items.length);
          change({ ...value, items: [...items, emptyStory] });
        }}
      >
        <Plus />
        Add testimonial
      </Button>
      <p className={hint}>Up to 12 testimonials. Use the arrows to change the order.</p>
    </div>
  );
}
export function Figures({ value, change }: Editor<"figures">) {
  return (
    <div className="rounded-xl border p-5 space-y-4">
      <label className={toggle}>
        <input
          type="checkbox"
          checked={value.enabled}
          onChange={(e) => change({ ...value, enabled: e.target.checked })}
        />
        Show tour figures on homepage
      </label>
      <p className={hint}>
        Use verified totals only. Enter whole numbers with an optional + sign, such as 150+. Leave a field
        blank to hide it. Bangla digits are displayed automatically.
      </p>
      <div className="grid sm:grid-cols-2 gap-4">
        {figureNames.map(([, name], i) => (
          <label className={field} key={name}>
            {name}
            <Input
              maxLength={10}
              value={value.values[i]}
              onChange={(e) =>
                change({
                  ...value,
                  values: value.values.map((v, j) =>
                    i === j
                      ? e.target.value
                          .trim()
                          .replace(/,/g, "")
                          .replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 2534))
                      : v,
                  ),
                })
              }
            />
          </label>
        ))}
      </div>
    </div>
  );
}
