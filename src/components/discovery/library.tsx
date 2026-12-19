"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { updateSaved } from "@/app/account/saved/actions";
import { tourIds } from "@/lib/saved-tours";

const key = "unmukto-saved";
export function storedIds(name: string) {
  try {
    return tourIds(JSON.parse(localStorage.getItem(name) ?? "[]"));
  } catch {
    return [];
  }
}
type LibraryState = { ids: number[] | null; busy: boolean; toggle: (id: number) => void; failed: boolean };
const Library = createContext<LibraryState | null>(null);
export const useLibrary = () => useContext(Library);
export function TourLibrary({ owner, en, children }: { owner?: number; en: boolean; children: ReactNode }) {
  const [ids, setIds] = useState<number[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let stopped = false;
    async function load() {
      const guest = storedIds(key);
      try {
        let next = guest;
        if (owner) {
          const synced = await updateSaved(owner, guest);
          if (!synced) throw Error();
          next = synced;
          if (guest.length) {
            const remaining = storedIds(key).filter((id) => !guest.includes(id));
            localStorage.setItem(key, JSON.stringify(remaining));
          }
        }
        if (!stopped) {
          setIds(next);
          setFailed(false);
        }
      } catch {
        if (!stopped) setFailed(true);
      }
    }
    function refresh(e: StorageEvent) {
      if (!owner && e.key === key) void load();
    }
    void load();
    window.addEventListener("storage", refresh);
    return () => {
      stopped = true;
      window.removeEventListener("storage", refresh);
    };
  }, [owner, retry]);
  async function toggle(id: number) {
    if (!ids || busy) return;
    const removing = ids.includes(id);
    const next = removing ? ids.filter((x) => x !== id) : [id, ...ids];
    setBusy(true);
    setFailed(false);
    setIds(next);
    try {
      if (owner) {
        const saved = await updateSaved(owner, removing ? [] : [id], removing ? id : undefined);
        if (!saved || saved.includes(id) === removing) throw Error();
        setIds(saved);
      } else {
        if (next.length > 200) throw Error();
        localStorage.setItem(key, JSON.stringify(next));
      }
    } catch {
      setIds(ids);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Library.Provider value={{ ids, busy, toggle, failed }}>
      {children}
      {failed && (
        <div role="alert" className="library-error">
          {en ? "Saved tours couldn’t be updated." : "পছন্দের ট্যুর আপডেট করা যায়নি।"}
          <button
            onClick={() => {
              setFailed(false);
              setRetry(retry + 1);
            }}
          >
            {en ? "Reload" : "আবার দেখুন"}
          </button>
        </div>
      )}
    </Library.Provider>
  );
}
export function SaveHeart({
  id,
  en,
  title,
  detail = false,
}: {
  id: number;
  en: boolean;
  title: string;
  detail?: boolean;
}) {
  const lib = useLibrary();
  if (!lib) return null;
  const saved = lib.ids?.includes(id);
  const label = saved
    ? en
      ? "Remove from saved tours"
      : "পছন্দ থেকে সরান"
    : en
      ? "Save tour"
      : "পছন্দে রাখুন";
  return (
    <button
      type="button"
      className={detail ? "save-detail" : "save-heart"}
      title={label}
      aria-label={label + " · " + title}
      aria-pressed={!!saved}
      disabled={!lib.ids || lib.busy}
      onClick={() => lib.toggle(id)}
    >
      <Heart fill={saved ? "currentColor" : "none"} />
      {detail && <span>{saved ? (en ? "Saved" : "সংরক্ষিত") : en ? "Save" : "রাখুন"}</span>}
    </button>
  );
}
export function SavedLink({ en, full = false }: { en: boolean; full?: boolean }) {
  const lib = useLibrary();
  const title = en ? "Saved tours" : "পছন্দের ট্যুর";
  return (
    <Link href="/account/saved" aria-label={title} title={title} className="saved-link">
      <Heart />
      {full && title}
      {!!lib?.ids?.length && <span>{lib.ids.length.toLocaleString(en ? "en" : "bn")}</span>}
    </Link>
  );
}
