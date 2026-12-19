"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { type Trip } from "@/lib/discovery";
import { recentIds, tourChoices } from "@/lib/saved-tours";
import { SaveHeart, storedIds, useLibrary } from "./library";
import { TripCard } from "./trip-card";

export function SavedList({ trips, en }: { trips: Trip[]; en: boolean }) {
  const library = useLibrary();
  const t = (bn: string, english: string) => (en ? english : bn);
  if (!library?.ids)
    return (
      <p role="status">
        {library?.failed
          ? t("লোড করা যায়নি", "Unable to load saved tours")
          : t("লোড হচ্ছে…", "Loading saved tours…")}
      </p>
    );
  const choices = tourChoices(trips);
  return library.ids.length ? (
    <div className="grid">
      {library.ids.map((id) => {
        const trip = choices.get(id);
        return trip ? (
          <TripCard key={id} trip={trip} en={en} savedPage />
        ) : (
          <article key={id} className="unavailable">
            <SaveHeart en={en} id={id} title={t("অনুপলব্ধ ট্যুর", "Unavailable tour")} />
            <h3>{t("ট্যুরটি এখন পাওয়া যাচ্ছে না", "Tour currently unavailable")}</h3>
            <p>
              {t("নতুন তারিখ এলে এখানে দেখতে পাবেন।", "New departure dates will appear here when available.")}
            </p>
          </article>
        );
      })}
    </div>
  ) : (
    <div className="saved-empty">
      <Heart />
      <h2>{t("পছন্দের ট্যুর বেছে নিন", "Find a trip you love")}</h2>
      <p>
        {t("ট্যুরের পাশে হৃদয় চিহ্নে চাপ দিলে এখানে পাবেন।", "Tap the heart on a tour to save it here.")}
      </p>
      <Link className="btn" href="/tours">
        {t("ট্যুর দেখুন", "Explore tours")}
      </Link>
    </div>
  );
}
const historyKey = "unmukto-recent";
export function RecentlyViewed({ current, trips, en }: { current: number; trips: Trip[]; en: boolean }) {
  const [ids, setIds] = useState<number[]>([]);
  useEffect(() => {
    const next = recentIds(storedIds(historyKey), current);
    try {
      localStorage.setItem(historyKey, JSON.stringify(next));
    } catch {
      return;
    }
    const timer = setTimeout(() => setIds(next.slice(1)), 0);
    return () => clearTimeout(timer);
  }, [current]);
  const choices = tourChoices(trips);
  const visible = ids.flatMap((id) => choices.get(id) ?? []);
  if (!visible.length) return null;
  return (
    <section className="discovery recent-tours">
      <div className="wrap">
        <div className="spread">
          <h2>{en ? "Recently viewed" : "সম্প্রতি দেখা ট্যুর"}</h2>
          <button
            onClick={() => {
              try {
                localStorage.removeItem(historyKey);
              } catch {}
              setIds([]);
            }}
          >
            {en ? "Clear history" : "ইতিহাস মুছুন"}
          </button>
        </div>
        <div className="recent-list">
          {visible.map((trip) => (
            <TripCard trip={trip} key={trip.tourId} en={en} />
          ))}
        </div>
      </div>
    </section>
  );
}
