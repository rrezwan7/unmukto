import { db } from "@/prisma/db";
import {website} from "@/lib/website-server";
import {whatsApp} from "@/lib/website";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  MapPin,
  MessageCircle,
  Navigation,
  Users,
  Download,
  Clock3,
  ChevronDown,
} from "lucide-react";
import { dashboardFormat } from "@/lib/customer-bookings";
import { delivery } from "@/lib/tour-photos";
import { tourCoverSource } from "@/lib/tour-cover";
import { publicGuide } from "@/lib/trip-content-server";
import { briefLines } from "@/lib/follow-ups";
import { pickupFor, lines } from "@/lib/trip-content";
import { type tripAction } from "@/lib/my-trips";
import type { ownedBookings } from "@/lib/owned-bookings";

type Booking = NonNullable<Awaited<ReturnType<typeof ownedBookings>>[number]["booking"]>;
type Departure = NonNullable<Booking["departure"]>;
type Props = {
  booking: Booking;
  departure: Departure;
  bookingId: number;
  en: boolean;
  days: number;
  underway: boolean;
  title: string;
};
const solid =
  "inline-flex min-h-11 gap-2 items-center justify-center rounded-xl px-4 py-2 font-semibold bg-[#14634f] hover:bg-[#104b3e] text-white";
const outline =
  "inline-flex min-h-11 gap-2 items-center justify-center rounded-xl px-4 py-2 font-semibold border border-[#cbdcd3] bg-white hover:bg-[#f3f7f5]";
const positions: Record<string, string> = { "sajek-hills": "0%", "coxs-bazar": "50%", sreemangal: "100%" };

function countdown(days: number, en: boolean) {
  if (days === 0) return en ? "Today" : "আজ";
  if (days === 1) return en ? "Tomorrow" : "আগামীকাল";
  return en ? "In " + days + " days" : dashboardFormat(false).number(days) + " দিন পর";
}

export function TripCard({
  booking,
  departure,
  bookingId,
  en,
  days,
  title,
  underway,
  featured,
  again,
  action,
  status,
  refund,
}: Props & { again?: string; featured: boolean; action: ReturnType<typeof tripAction>; status: string; refund?: string | null }) {
  const t = (english: string, bn: string) => (en ? english : bn);
  const fmt = dashboardFormat(en);
  const cover = tourCoverSource(departure.tour?.coverImage ?? null);
  const position = positions[(departure.tour?.slug ?? "").replace(/^demo-/, "")];
  const ref = encodeURIComponent(booking.bookingNumber);
  const details = "/account/bookings?trip=" + ref;
  const payment = "/account/bookings?checkout=" + ref + (booking.status === "CONFIRMED" ? "&balance=1" : "");
  const pay = {
    deposit: t("Complete payment", "পেমেন্ট করুন"),
    balance: t("Pay balance", "বাকি টাকা পরিশোধ করুন"),
    retry: t("Resubmit payment", "পেমেন্টের তথ্য আবার দিন"),
    report: t("Report a previous transfer", "আগে পাঠানো পেমেন্ট জমা দিন"),
  };
  const payLabel =
    action === "balance" || action === "retry" || action === "deposit" || action === "report" ? pay[action] : null;
  const deadline = booking.holdExpiresAt?.epochMilliseconds;
  const notice =
    action === "review"
      ? t("Payment under review. Please don’t pay again.", "পেমেন্ট যাচাই চলছে। আবার টাকা পাঠাবেন না।")
      : action === "retry"
        ? t(
            "Payment rejected. Check your transaction details.",
            "পেমেন্ট গ্রহণ করা হয়নি। লেনদেনের তথ্য যাচাই করুন।",
          )
        : action === "report"
          ? t("Hold expired. Only report money already sent.", "মেয়াদ শেষ। শুধু আগে পাঠানো টাকার তথ্য দিন।")
          : !underway && days >= 0 && days <= 3 && booking.status === "CONFIRMED"
            ? t(
                "Check your pickup and reporting time before you leave.",
                "যাত্রার আগে ওঠার স্থান ও রিপোর্টিং সময় দেখে নিন।",
              )
            : null;
  const voucher = action === "voucher";
  const date = fmt.date(departure.departureDate.epochMilliseconds);
  const end = departure.returnDate && fmt.date(departure.returnDate.epochMilliseconds);
  return (
    <li
      id={booking.bookingNumber}
      className="overflow-hidden rounded-3xl border border-[#dce4db] bg-white text-sm shadow-sm sm:grid sm:grid-cols-[35%_1fr]"
    >
      <div
        className={
          "relative overflow-hidden bg-[#e4ebdf] " + (featured ? "h-44" : "h-28") + " sm:h-full sm:min-h-48"
        }
      >
        <div
          className="absolute inset-0"
          style={{
            background: position
              ? "url(/images/bangladesh.jpg) " + position + " 94% / 301% auto no-repeat"
              : "center / cover url(/images/unmukto-landscape.svg)",
            ...(position
              ? {
                  aspectRatio: "1.83",
                  minWidth: "100%",
                  minHeight: "100%",
                  left: "50%",
                  right: "auto",
                  transform: "translateX(-50%)",
                }
              : {}),
          }}
        />
        {cover && (
          <Image
            fill
            unoptimized
            className="object-cover"
            src={delivery(cover, 900)}
            alt=""
            loading={featured ? "eager" : "lazy"}
          />
        )}
        {featured && (
          <span className="absolute top-4 left-4 bg-white/95 px-3 py-1.5 rounded-full text-xs font-bold shadow-sm">
            {underway
              ? t("In progress", "ভ্রমণ চলছে")
              : t("Next trip", "পরবর্তী ভ্রমণ") + " · " + countdown(days, en)}
          </span>
        )}
      </div>
      <div className="min-w-0 space-y-3 p-4 sm:p-6">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span
            className={
              "rounded-full px-3 py-1 font-semibold text-xs " +
              (action === "review" || action === "retry" || action === "refund" || booking.status === "PENDING"
                ? "bg-amber-50 text-amber-900"
                : booking.status === "CONFIRMED" || booking.status === "COMPLETED"
                  ? "bg-emerald-50 text-emerald-900"
                  : "bg-stone-100")
            }
          >
            {action === "refund" ? t("Refund pending", "ফেরতের অপেক্ষায়") : status}
          </span>
          <span className="font-mono text-xs break-all text-[#556a61]">{booking.bookingNumber}</span>
        </div>
        <div>
          <h2 className="text-xl font-bold mb-1 wrap-anywhere">
            <Link href={details}>{title}</Link>
          </h2>
          <p className="flex flex-wrap gap-x-3 gap-y-1 text-[#526558] text-sm">
            <span className="inline-flex items-center gap-1">
              <CalendarDays size={15} />
              {date}
              {end && date !== end ? " – " + end : ""}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users size={15} />
              {fmt.number(booking.passengers.length)}{" "}
              {en ? (booking.passengers.length === 1 ? "traveller" : "travellers") : "জন"}
            </span>
          </p>
        </div>
        {refund ? (
          <p>
            {t("Refund", "ফেরত")} · <b>{fmt.money(refund)}</b>
          </p>
        ) : (
          <Amounts en={en} booking={booking} />
        )}
        {notice && <p className="font-medium">{notice}</p>}
        {deadline && booking.status === "PENDING" && (action === "deposit" || action === "retry") && (
          <p className="text-amber-900">
            {t("Held until", "সংরক্ষণের শেষ সময়")} {fmt.deadline(deadline)} ·{" "}
            {t("Bangladesh time", "বাংলাদেশ সময়")}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {booking.status==="CONFIRMED" && !underway && days>=0 && <Link href={details+"#changes"} className={outline}>{t("Booking changes","বুকিং পরিবর্তন")}</Link>}
          {again && <Link href={again} className={outline}>{t("Book again", "আবার বুক করুন")}</Link>}
          {payLabel && (
            <Link className={solid} href={payment}>
              {payLabel}
            </Link>
          )}
          {voucher && (
            <a href={"/account/bookings/voucher?booking=" + bookingId} download className={solid}>
              <Download size={16} />
              {t("Download voucher", "ভাউচার ডাউনলোড করুন")}
            </a>
          )}
          <Link className={payLabel || voucher ? outline : solid} href={details}>
            {action === "refund"
              ? t("Track refund", "ফেরতের অবস্থা")
              : action === "travel"
                ? t("Travel instructions", "যাত্রার নির্দেশনা")
                : t("View trip", "ভ্রমণের বিস্তারিত")}
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </li>
  );
}

export function Amounts({ booking, en }: { booking: Booking; en: boolean }) {
  const fmt = dashboardFormat(en);
  return (
    <dl className="grid grid-cols-3 gap-2 rounded-xl bg-[#f2f6f1] p-3 sm:p-4">
      {booking.discount && <div className="col-span-3 border-b pb-2 text-sm text-emerald-800">
        <dt>{booking.discount.couponCode ?? (en ? "Group discount" : "গ্রুপ ছাড়")}</dt>
        <dd>{fmt.money(booking.discount.original)} − {fmt.money(booking.discount.amount)}</dd>
      </div>}
      {[
        [en ? "Total" : "মোট ভাড়া", booking.totalAmount],
        [en ? "Verified" : "যাচাই করা", booking.paidAmount],
        [en ? "Due" : "বাকি", booking.dueAmount],
      ].map(([label, amount]) => (
        <div key={label}>
          <dt className="text-xs text-[#526558]">{label}</dt>
          <dd className="mt-1 break-all text-base font-bold sm:text-lg">{fmt.money(amount)}</dd>
        </div>
      ))}
    </dl>
  );
}

export async function TravelInfo({ booking, departure, bookingId, en, days, underway }: Props) {
  const t = (english: string, bn: string) => (en ? english : bn);
  const fmt = dashboardFormat(en);
  const { guide, pickups } = await publicGuide(departure.tourId, [booking.departureId]);
  const { pickup, reportingTime } = pickupFor(guide, pickups[0]);
  const brief = booking.status === "CONFIRMED" || booking.status === "COMPLETED"
    ? await db.orm.public.DepartureBrief.where({departureId:booking.departureId}).first() : null;
  const list = lines(guide?.notes);
  const day = departure.departureDate.epochMilliseconds;
  return (
    <section className="space-y-3 rounded-2xl p-4 bg-[#eff6f2]">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="font-bold text-base">{t("Travel instructions", "যাত্রার নির্দেশনা")}</h3>
        {!underway && days >= 0 && <span className="text-sm font-bold">{countdown(days, en)}</span>}
      </div>
      <div className="flex gap-2">
        <CalendarDays size={18} className="shrink-0" />
        <div>
          <p>
            {t("Departure", "যাত্রা")} · {(departure.departureTime ? fmt.deadline : fmt.date)(day)}
          </p>
          {departure.returnDate && (
            <p>
              {t("Return", "ফেরা")} ·{" "}
              {(departure.returnTime ? fmt.deadline : fmt.date)(departure.returnDate.epochMilliseconds)}
            </p>
          )}
          <small>{t("Bangladesh time", "বাংলাদেশ সময়")}</small>
        </div>
      </div>
      <p className="flex gap-2 wrap-anywhere">
        <MapPin size={18} className="shrink-0" />
        {pickup || t("Pickup location to be confirmed", "ওঠার স্থান পরে জানানো হবে")}
      </p>
      <p className="flex gap-2">
        <Clock3 size={18} className="shrink-0" />
        {reportingTime
          ? t("Report at ", "রিপোর্টিং সময় ") + reportingTime
          : t("Reporting time to be confirmed", "রিপোর্টিং সময় পরে জানানো হবে")}
      </p>
      {briefLines(brief ?? {},en).map(line => <p key={line} className="whitespace-pre-line wrap-anywhere">{line}</p>)}
      <div className="flex gap-2 flex-wrap">
        {(brief?.mapUrl || pickup) && (
          <a
            className={outline}
            target="_blank"
            rel="noopener noreferrer"
            href={brief?.mapUrl || "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(pickup ?? "")}
          >
            <Navigation size={16} />
            {t("Get directions", "পথ দেখুন")}
          </a>
        )}
        {!underway && days >= 0 && booking.status === "CONFIRMED" && (
          <a download className={outline} href={"/account/bookings/calendar?booking=" + bookingId}>
            <CalendarPlus size={16} />
            {t("Add to calendar", "ক্যালেন্ডারে যোগ করুন")}
          </a>
        )}
      </div>
      {!!list.length && (
        <details className="group border-t pt-3">
          <summary className="flex items-center justify-between font-semibold cursor-pointer">
            {t("Travel checklist & notes", "ভ্রমণের প্রস্তুতি ও নির্দেশনা")}
            <ChevronDown size={17} className="group-open:rotate-180" />
          </summary>
          {list.map((line, i) => (
            <label key={i} className="flex items-start gap-2 mt-3 wrap-anywhere">
              <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-emerald-800" />
              {line}
            </label>
          ))}
        </details>
      )}
    </section>
  );
}
export async function TripSupport({ en, reference }: { en: boolean; reference: string }) {
  const {contact}=await website();
  if (!contact.whatsapp) return <a className="font-semibold text-emerald-800" href={"mailto:" + contact.email}>{contact.email}</a>;
  const message = en ? "Hi Unmukto, I need help with booking " : "আমার বুকিং সম্পর্কে সাহায্য চাই। বুকিং নম্বর ";
  return (
    <a
      href={whatsApp(contact,message+reference)}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex gap-2 items-center min-h-11 font-semibold text-emerald-800"
    >
      <MessageCircle size={17} />
      {en ? "Get help on WhatsApp" : "হোয়াটসঅ্যাপে সাহায্য নিন"}
    </a>
  );
}
