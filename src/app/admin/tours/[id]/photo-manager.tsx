"use client";
import { useRef, useState, type ChangeEvent } from "react";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  ImagePlus,
  Link2,
  Ellipsis,
  Star,
  Trash2,
  X,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { delivery, maxPhotos, maxPhotoBytes, photoLink, type TourPhoto } from "@/lib/tour-photos";

export type GalleryProps = { photos: TourPhoto[]; mode: "demo" | "cloud" | "links" };
type Draft = TourPhoto & { file?: File; preview?: string };
type Saved = { photos: TourPhoto[]; updatedAt: string };

// Keep a full 12-photo request below 4 MB, including multipart fields.
async function compress(file: File) {
  if (!["image/png", "image/webp", "image/jpeg"].includes(file.type) || file.size > 15 * 1024 * 1024)
    throw Error("Choose JPG, PNG or WebP files up to 15 MB each.");
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw Error("Image processing unavailable.");
    for (const [size, quality] of [
      [1920, 0.88],
      [1600, 0.79],
      [1280, 0.73],
      [960, 0.64],
      [720, 0.55],
    ]) {
      const scale = Math.min(1, size / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
      if (blob && blob.size <= maxPhotoBytes) return new File([blob], "photo.webp", { type: blob.type });
    }
    throw Error("Try a smaller photo.");
  } finally {
    image.close();
  }
}

function upload(id: number, body: FormData, progress: (value: number) => void) {
  return new Promise<Saved>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", "/api/tours/" + id + "/photos");
    xhr.responseType = "json";
    xhr.timeout = 100000;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) progress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () =>
      xhr.status === 200 && xhr.response?.photos
        ? resolve(xhr.response)
        : reject(Error(xhr.response?.error ?? "Save failed. Please retry."));
    xhr.onerror = xhr.ontimeout = () => reject(Error("Connection lost. Check your connection and retry."));
    xhr.send(body);
  });
}

export default function PhotoManager({
  photos,
  mode,
  id,
  onSave,
  disabled,
}: GalleryProps & { id: number; disabled: boolean; onSave: (url: string | null, updated: string) => void }) {
  const [saved, setSaved] = useState(photos);
  const [items, setItems] = useState<Draft[]>(photos);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [link, setLink] = useState("");
  const [selected, setSelected] = useState(0);
  const [editing, setEditing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<number[]>([]);
  const [retry, setRetry] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const replacing = useRef<number | null>(null);
  const drag = useRef<number | null>(null);
  const active = items[selected];
  const dirty = items !== saved;
  const locked = !!busy || disabled;
  function change(next: Draft[]) {
    setItems(next);
    setMessage("");
    setError("");
    setRetry(false);
  }
  function move(from: number, to: number) {
    if (from === to || locked) return;
    const next = [...items];
    next.splice(to, 0, ...next.splice(from, 1));
    change(next);
    setSelected(to);
  }
  function choose(index: number | null) {
    replacing.current = index;
    const input = picker.current!;
    input.multiple = index === null;
    input.click();
  }
  async function prepare(files: File[], index: number | null) {
    if (!files.length || locked || mode === "links") return;
    if (index === null && files.length + items.length > maxPhotos) {
      setError("You can add " + (maxPhotos - items.length) + " more photos.");
      return;
    }
    const next = [...items];
    let failure = "";
    for (const [i, file] of files.entries()) {
      setBusy("Preparing " + (i + 1) + " of " + files.length);
      try {
        const compressed = await compress(file);
        const preview = await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result));
          r.onerror = reject;
          r.readAsDataURL(compressed);
        });
        if (next.some((p, j) => p.preview === preview && j !== index)) throw Error("Already selected.");
        next[index ?? next.length] = {
          url: "",
          file: compressed,
          preview,
          alt: index === null ? "" : items[index].alt,
        };
      } catch (e) {
        failure += file.name + " — " + (e instanceof Error ? e.message : "Try another image.") + " ";
      }
    }
    if (index !== null && !failure) modal.current?.close();
    if (next.some((p, i) => items[i] !== p)) change(next);
    setError(failure);
    setBusy("");
  }
  function pick(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    void prepare(files, replacing.current);
  }
  function open(i: number, edit: boolean) {
    setSelected(i);
    setEditing(edit);
    modal.current?.showModal();
  }
  async function save() {
    if (locked) return;
    setBusy("Saving…");
    setError("");
    setMessage("");
    try {
      const body = new FormData();
      body.set("previous", JSON.stringify(saved));
      body.set("photos", JSON.stringify(items.map(({ url, alt }) => ({ url, alt }))));
      items.forEach((p, i) => {
        if (p.file) body.set("image" + i, p.file);
      });
      // Multipart files are sent in gallery order. Estimate each file's progress by size.
      const total = items.reduce((sum, p) => sum + (p.file?.size ?? 0), 0);
      const result = await upload(id, body, (p) => {
        setBusy(p === 100 ? "Saving…" : "Uploading " + p + "%");
        let sent = (total * p) / 100;
        setProgress(
          items.map((item) => {
            if (!item.file) return 0;
            const value = Math.max(0, Math.min(100, (sent / item.file.size) * 100));
            sent -= item.file.size;
            return value;
          }),
        );
      });
      setSaved(result.photos);
      setItems(result.photos);
      setRetry(false);
      setMessage("Photos saved.");
      onSave(result.photos[0]?.url ?? null, result.updatedAt);
    } catch (e) {
      setRetry(true);
      setError(e instanceof Error ? e.message : "Please retry.");
    } finally {
      setProgress([]);
      setBusy("");
    }
  }
  return (
    <section className="rounded-xl border bg-white p-4 sm:p-5 space-y-4" aria-labelledby="tour-photos">
      <div className="flex items-center justify-between gap-2">
        <h2 id="tour-photos" className="text-lg font-semibold">
          Photos <span className="ml-1 text-sm text-muted-foreground font-normal">{items.length} / 12</span>
        </h2>
        <Button variant="outline" size="sm" disabled={!items.length || locked} onClick={() => open(0, false)}>
          <Eye />
          Preview
        </Button>
      </div>
      <input hidden ref={picker} type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} />
      {mode === "links" ? (
        <p className="text-sm text-muted-foreground">
          Add a photo link below. File uploads need Cloudinary setup.
        </p>
      ) : (
        items.length < maxPhotos && (
          <button
            disabled={locked}
            aria-label="Upload photos"
            onClick={() => choose(null)}
            onDragOver={(e) => {
              e.preventDefault();
              if (e.dataTransfer.types.includes("Files")) setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              void prepare(Array.from(e.dataTransfer.files), null);
            }}
            className={
              "w-full flex flex-col items-center rounded-xl border-dashed border-2 border-emerald-700/40 p-5 text-emerald-900 hover:bg-emerald-50 cursor-pointer " +
              (dragging ? "bg-emerald-100" : "bg-emerald-50/40")
            }
          >
            <ImagePlus className="mb-2" />
            <b>Upload photos</b>
            <span className="text-xs mt-1">Choose or drop JPG, PNG or WebP · 15 MB each</span>
          </button>
        )
      )}
      {items.length < maxPhotos && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground">Add an image link</summary>
          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (locked) return;
              const url = photoLink(link.trim());
              if (!url || items.some((p) => p.url === url)) {
                setError("Use a new HTTPS image link or /images/ path.");
                return;
              }
              change([...items, { url, alt: "" }]);
              setLink("");
            }}
          >
            <Input
              placeholder="https://… or /images/…"
              aria-label="Image link"
              value={link}
              onChange={(e) => setLink(e.target.value)}
            />
            <Button disabled={locked}>
              <Link2 />
              Add
            </Button>
          </form>
        </details>
      )}
      {items.length > 0 && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {items.map((p, i) => (
              <button
                key={p.preview ?? p.url}
                type="button"
                disabled={locked}
                draggable={!locked}
                onDragStart={(e) => {
                  drag.current = i;
                  e.dataTransfer.setData("text/plain", String(i));
                }}
                onDragEnd={() => (drag.current = null)}
                onDragOver={(e) => {
                  if (drag.current !== null) e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (drag.current !== null) move(drag.current, i);
                  drag.current = null;
                }}
                aria-label={"Edit photo " + (i + 1)}
                onClick={() => open(i, true)}
                className="relative aspect-[4/3] rounded-xl overflow-hidden bg-stone-100 cursor-grab focus-visible:ring-2 ring-emerald-700"
              >
                <Image
                  draggable={false}
                  src={p.preview ?? delivery(p.url, 480)}
                  alt={p.alt || "Photo " + (i + 1)}
                  fill
                  unoptimized
                  className="object-cover"
                />
                {p.file && progress.length > 0 && (
                  <progress
                    className="absolute bottom-0 left-0 w-full h-2 accent-emerald-500"
                    aria-label={"Photo " + (i + 1)}
                    max={100}
                    value={progress[i]}
                  />
                )}
                {i === 0 && (
                  <span className="absolute top-2 left-2 bg-emerald-900 rounded-full px-2 py-1 text-xs text-white inline-flex gap-1 items-center">
                    <Star size={12} />
                    Cover
                  </span>
                )}
                <span className="absolute bottom-2 right-2 rounded-full bg-white shadow p-1.5">
                  <Ellipsis size={17} />
                </span>
              </button>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            Drag to reorder or tap a photo to edit. The first photo is the cover.
          </p>
        </>
      )}
      <div className="flex items-center gap-3 flex-wrap">
        <Button disabled={!dirty || locked} onClick={save}>
          {busy || (retry ? "Retry save" : "Save photos")}
        </Button>
        {dirty && (
          <Button disabled={locked} variant="ghost" onClick={() => change(saved)}>
            Discard
          </Button>
        )}
        <span role="status" className="text-sm text-emerald-800">
          {message || (mode === "demo" ? "Local demo only" : "")}
        </span>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive wrap-anywhere">
          {error}
        </p>
      )}
      <dialog
        ref={modal}
        className="m-auto w-[94vw] max-w-xl max-h-[92dvh] overflow-auto rounded-2xl p-4 backdrop:bg-black/65"
      >
        {active && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <b>
                {editing ? "Edit photo" : "Gallery preview"} · {selected + 1} / {items.length}
              </b>
              <Button variant="ghost" size="icon" aria-label="Close" onClick={() => modal.current?.close()}>
                <X />
              </Button>
            </div>
            <div className="relative h-[32vh] rounded-lg overflow-hidden bg-stone-100">
              <Image
                src={active.preview ?? active.url}
                fill
                unoptimized
                alt={active.alt}
                className="object-contain"
              />
            </div>
            <div className="flex items-center justify-between gap-1">
              <Button
                size="sm"
                variant="outline"
                disabled={selected === 0 || locked}
                onClick={() => (editing ? move(selected, selected - 1) : setSelected(selected - 1))}
              >
                <ArrowLeft />
                {editing ? "Move left" : "Previous"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={selected === items.length - 1 || locked}
                onClick={() => (editing ? move(selected, selected + 1) : setSelected(selected + 1))}
              >
                {editing ? "Move right" : "Next"}
                <ArrowRight />
              </Button>
            </div>
            {editing ? (
              <>
                <label className="block text-sm">
                  Description (optional)
                  <Input
                    className="mt-1"
                    maxLength={180}
                    disabled={locked}
                    value={active.alt}
                    onChange={(e) =>
                      change(items.map((p, i) => (i === selected ? { ...p, alt: e.target.value } : p)))
                    }
                  />
                </label>
                <div className="flex gap-1 flex-wrap">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={selected === 0 || locked}
                    onClick={() => move(selected, 0)}
                  >
                    <Star />
                    {selected === 0 ? "Cover" : "Set as cover"}
                  </Button>
                  {mode !== "links" && (
                    <Button variant="ghost" size="sm" disabled={locked} onClick={() => choose(selected)}>
                      <RefreshCw />
                      Replace
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={locked}
                    className="text-destructive"
                    onClick={() => {
                      if (confirm("Remove this photo from the tour?")) {
                        modal.current?.close();
                        change(items.filter((_, i) => i !== selected));
                      }
                    }}
                  >
                    <Trash2 />
                    Remove
                  </Button>
                </div>
                {error && (
                  <p role="alert" className="text-sm text-destructive">
                    {error}
                  </p>
                )}
                <Button className="w-full" disabled={locked} onClick={() => modal.current?.close()}>
                  {busy || "Done"}
                </Button>
              </>
            ) : (
              <p className="text-sm wrap-anywhere">{active.alt}</p>
            )}
          </div>
        )}
      </dialog>
    </section>
  );
}
