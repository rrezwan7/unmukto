import { SaveHeart } from "./library";
import Link from "next/link";
import Image from "next/image";
import { CalendarDays, Clock3, ArrowUpRight } from "lucide-react";
import { tourName, type Trip } from "@/lib/discovery";
import { delivery } from "@/lib/tour-photos";
import { tourCoverSource } from "@/lib/tour-cover";

const images: Record<string, string> = { "sajek-hills": "0%", "coxs-bazar": "50%", sreemangal: "100%" };
export function TripCard({ trip, en, savedPage, promoted }: { promoted?: boolean; trip: Trip; en: boolean; savedPage?: boolean }) {
  const t = (bn: string, english: string) => (en ? english : bn);
  const locale = en ? "en-GB" : "bn-BD";
  const num = (n: number) => n.toLocaleString(locale);
  const { slug, days, seats, status, fare, deposit } = trip;
  const title = tourName(trip.title, en);
  const date = new Date(trip.date).toLocaleDateString(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  });
  const duration =
    days === 1
      ? t("১ দিন", "1 day")
      : days
        ? t(
            num(days) + " দিন " + num(days - 1) + " রাত",
            days + " days " + (days - 1) + (days === 2 ? " night" : " nights"),
          )
        : null;
  const cover = tourCoverSource(trip.cover);
  const position = images[slug.replace(/^demo-/, "")];
  const url = "/tours/" + encodeURIComponent(slug) + "?departure=" + trip.id;
  return (
    <article>
      <div
        className={"cover " + (cover ? "custom" : position ? "" : "fallback")}
        style={{ backgroundPositionX: position }}
      >
        {cover && (
          <Image src={delivery(cover, 840)} fill unoptimized sizes="(max-width:600px) 95vw, 390px" alt="" />
        )}
        {promoted && status === "open" && <span className="absolute bottom-3 left-3 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-950">{t("বিশেষ ছাড়", "Special offer")}</span>}
        <SaveHeart id={trip.tourId} en={en} title={title} />
        <span className={"badge row " + (status !== "open" ? "closed" : seats <= 4 ? "low" : "")}>
          {trip.coming ? t("শীঘ্রই আসছে", "Coming soon") : status === "full"
            ? t("আসন পূর্ণ", "Sold out")
            : status === "closed"
              ? t("বুকিং বন্ধ", "Booking closed")
              : t(num(seats) + "টি আসন খালি", num(seats) + (seats === 1 ? " seat left" : " seats left"))}
        </span>
      </div>
      <div className="body">
        <h3 className="cardtitle">{title}</h3>
        <div className="row meta">
          <span>
            <CalendarDays />
            <time dateTime={trip.date}>{date}</time>
          </span>
          {duration && (
            <>
              <span>
                <Clock3 />
                {duration}
              </span>
            </>
          )}
        </div>
        <div className="spread price">
          <div>
            {en && fare !== null && fare > 0 ? "From " : ""}
            <b>
              {fare === null
                ? t("মূল্য শীঘ্রই", "Fare pending")
                : fare === 0
                  ? t("বিনামূল্যে", "Free")
                  : "৳" + num(fare)}
            </b>{" "}
            {fare && !en ? "থেকে" : ""}
            {deposit !== null && status === "open" && (
              <small>{t("৳" + num(deposit) + " দিয়ে বুকিং", "৳" + num(deposit) + " deposit")}</small>
            )}
          </div>
          <Link href={url} aria-label={t("বিস্তারিত", "Details") + " · " + title + " · " + date}>
            {t("বিস্তারিত", "Details")}
            <ArrowUpRight />
          </Link>
        </div>
        {savedPage && status === "open" && (
          <Link className="btn saved-book" href={url + "#book"}>
            {t("বুক করুন", "Book now")}
          </Link>
        )}
      </div>
    </article>
  );
}
