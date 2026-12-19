"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Clock3,
  Map,
  MapPin,
  Images,
  MessageCircle,
  Share2,
  X,
  CalendarDays,
} from "lucide-react";
import type { PublicTourDetail, PublicDeparture } from "@/lib/catalog";
import { readPhotos, delivery, type TourPhoto } from "@/lib/tour-photos";
import { lines, pickupFor, type Guide, type Pickup } from "@/lib/trip-content";

type Photo = (TourPhoto | { sprite: string }) & { alt?: string };
function PhotoView({ photo, width = 1600 }: { photo: Photo; width?: number }) {
  const [failed, setFailed] = useState(false);
  if ("sprite" in photo) return <span className={"pic " + photo.sprite} />;
  return (
    <span className="pic custom">
      {!failed && (
        <Image
          src={delivery(photo.url, width)}
          alt={photo.alt}
          fill
          unoptimized
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
}

export function TourOverview({
  data,
  title,
  dep,
  whatsapp,
  guide,
  override,
  date,
  en,
}: {
  data: PublicTourDetail;
  title: string;
  dep?: PublicDeparture;
  whatsapp:string;
  guide: Guide | null;
  override?: Pickup;
  date: string;
  en: boolean;
}) {
  const { tour, itineraries } = data;
  const t = (bn: string, english: string) => (en ? english : bn);
  const num = (n: number) => n.toLocaleString(en ? "en-GB" : "bn-BD");
  const [index, setIndex] = useState(0);
  const [share, setShare] = useState("");
  const gallery = useRef<HTMLDialogElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const pictures = readPhotos(tour.coverImage, guide?.gallery);
  const slug = tour.slug.replace(/^demo-/, "");
  const photos: Photo[] = [...pictures];
  if (!photos.length) {
    const fallback =
      slug === "sajek-hills"
        ? ["p0", "p1", "p2", "p3"]
        : slug === "coxs-bazar"
          ? ["coast"]
          : slug === "sreemangal"
            ? ["tea"]
            : ["custom"];
    photos.push(...fallback.map((sprite) => ({ sprite })));
  }
  const open = (i: number) => {
    setIndex(i);
    gallery.current?.showModal();
  };
  const move = (delta: number) => setIndex((i) => (i + delta + photos.length) % photos.length);
  const { pickup, reportingTime } = pickupFor(guide, override);
  const duration = dep?.returnDate
    ? Math.round((Date.parse(dep.returnDate) - Date.parse(dep.departureDate)) / 86400000) + 1
    : itineraries.length;
  const stops = [...new Set(itineraries.flatMap((d) => d.destinations.map((s) => s.name)))];
  const info = [
    [t("যা যা থাকছে", "Included"), guide?.inclusions],
    [t("যা থাকছে না", "Not included"), guide?.exclusions],
    [
      t("যাত্রার স্থান ও সময়", "Pickup and departure"),
      [
        pickup,
        reportingTime && t("রিপোর্টিং সময় ", "Report at ") + reportingTime,
        dep?.departureTime && t("যাত্রা ", "Departure ") + dep.departureTime,
      ]
        .filter(Boolean)
        .join("\n"),
    ],
    [t("থাকার ব্যবস্থা", "Accommodation"), guide?.accommodation],
    [t("যাতায়াত", "Transport"), dep?.vehiclesSummary.join(", ")],
    [t("প্রয়োজনীয় তথ্য", "Important information"), guide?.notes],
    ...lines(guide?.faq).map((line) => {
      const [q, ...answer] = line.split("|");
      return [q.trim(), answer.join("|").trim()];
    }),
  ].filter(([, value]) => value);
  function shareTrip() {
    const url = new URL(location.pathname, location.origin);
    if (dep) url.searchParams.set("departure", String(dep.id));
    if (navigator.share) {
      navigator.share({ title, text: title, url: url.href }).catch((err) => {
        if (err.name !== "AbortError") setShare(url.href);
      });
      return;
    }
    setShare(url.href);
  }
  const all = (
    <>
      <Images />
      {t("সব ছবি", "All photos")} ({num(photos.length)})
    </>
  );
  return (
    <>
      <div className="between crumb">
        <Link href="/tours">
          <ArrowLeft />
          {t("সব ট্যুর", "All tours")}
        </Link>
        <button onClick={shareTrip}>
          <Share2 />
          {t("শেয়ার", "Share")}
        </button>
      </div>
      {share && (
        <div className="box between">
          <input
            className="min-w-0 flex-1"
            aria-label={t("লিংক", "Link")}
            readOnly
            onFocus={(e) => e.target.select()}
            value={share}
          />
          <button
            onClick={async (e) => {
              const btn = e.currentTarget;
              try {
                await navigator.clipboard.writeText(share);
                btn.textContent = t("কপি হয়েছে", "Copied");
              } catch {
                btn.textContent = t("লিংকটি কপি করুন", "Select the link to copy");
              }
            }}
          >
            {t("কপি", "Copy")}
          </button>
          <a href={"https://wa.me/?text=" + encodeURIComponent(title + " " + share)}>WhatsApp</a>
          <button aria-label="Close" onClick={() => setShare("")}>
            <X />
          </button>
        </div>
      )}
      <section className={"gallery " + (photos.length === 1 ? "single" : photos.length === 2 ? "two" : "")}>
        <div className="hero">
          <PhotoView key={pictures[0]?.url} photo={photos[0]} />
          <button onClick={() => open(0)} aria-label={t("ছবি দেখুন", "Open photo")} />
          <div className="intro">
            {stops.length > 0 && (
              <span className="row">
                <MapPin />
                {stops.slice(0, 2).join(" · ")}
              </span>
            )}
            <h1>{title}</h1>
            <div className="facts">
              {duration > 0 && (
                <span>
                  <Clock3 />
                  {num(duration)} {t("দিন", duration === 1 ? "day" : "days")}
                  {duration > 1 &&
                    " · " + num(duration - 1) + " " + t("রাত", duration === 2 ? "night" : "nights")}
                </span>
              )}
              {dep && (
                <span>
                  <CalendarDays />
                  {date}
                </span>
              )}
            </div>
          </div>
        </div>
        {photos.slice(1, 3).map((p, i) => (
          <button
            className="desktop"
            key={i}
            onClick={() => open(i + 1)}
            aria-label={t("ছবি ", "Photo ") + num(i + 2)}
          >
            <PhotoView photo={p} width={720} />
            {i === Math.min(photos.length - 2, 1) && <span className="over row">{all}</span>}
          </button>
        ))}
        {photos.length > 1 && (
          <button className="mobile gallerybtn" onClick={() => open(0)}>
            {all}
          </button>
        )}
      </section>
      <dialog
        className="photo"
        ref={gallery}
        onTouchStart={(e) => {
          touch.current =
            e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
        }}
        onTouchEnd={(e) => {
          const start = touch.current;
          touch.current = null;
          if (!start) return;
          const dx = e.changedTouches[0].clientX - start.x;
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.changedTouches[0].clientY - start.y))
            move(dx < 0 ? 1 : -1);
        }}
        aria-label={title}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") move(-1);
          if (e.key === "ArrowRight") move(1);
        }}
      >
        <div className="between">
          <b>{title}</b>
          <button
            aria-label={t("বন্ধ করুন", "Close")}
            className="circle"
            onClick={() => gallery.current?.close()}
          >
            <X />
          </button>
        </div>
        <PhotoView key={index} width={1920} photo={photos[index] ?? photos[0]} />
        {photos[index]?.alt && <p className="text-center text-sm py-2 wrap-anywhere">{photos[index].alt}</p>}
        {photos.length > 1 && (
          <div className="row bar">
            <button aria-label={t("আগের ছবি", "Previous")} onClick={() => move(-1)}>
              <ArrowLeft />
            </button>
            {num(index + 1)} / {num(photos.length)}
            <button aria-label={t("পরের ছবি", "Next")} onClick={() => move(1)}>
              <ArrowRight />
            </button>
          </div>
        )}
      </dialog>
      <div className="copy">
        {tour.description && (
          <>
            <h2>{t("ভ্রমণ সম্পর্কে", "About this trip")}</h2>
            <p>{tour.description}</p>
          </>
        )}
        {itineraries.length > 0 && (
          <section className="block">
            <h2 className="row">
              <Map />
              {t("ভ্রমণসূচি", "Itinerary")}
            </h2>
            {itineraries.map((day, j) => (
              <details key={day.id} className="day" open={j === 0}>
                <summary>
                  <span className="pill">{t("দিন ", "Day ") + num(day.dayNumber)}</span>
                  <span>{day.title}</span>
                  <ChevronDown />
                </summary>
                <div className="timeline">
                  {day.description && <p>{day.description}</p>}
                  {day.destinations.map((stop) => (
                    <div className="stop" key={stop.id}>
                      <time>{[stop.arrivalTime, stop.departureTime].filter(Boolean).join(" – ")}</time>
                      <span>
                        {stop.name}
                        {stop.description && <small className="block">{stop.description}</small>}
                      </span>
                    </div>
                  ))}
                </div>
              </details>
            ))}
          </section>
        )}
        {info.length > 0 && (
          <section className="block">
            <h2>{t("ভ্রমণের তথ্য", "Trip essentials")}</h2>
            {info.map(([label, value], i) => (
              <details key={i} className="line">
                <summary>
                  {label}
                  <ChevronDown />
                </summary>
                <p>{value}</p>
              </details>
            ))}
          </section>
        )}
        <div className="help">
          <a
            href={
              "https://wa.me/"+whatsapp.slice(1)+"?text=" +
              encodeURIComponent(t("জানতে চাই – ", "Question about ") + title + " " + date)
            }
          >
            <MessageCircle />
            {t("হোয়াটসঅ্যাপে প্রশ্ন করুন", "Ask on WhatsApp")}
          </a>
        </div>
      </div>
    </>
  );
}
