import { SavedLink, TourLibrary } from "@/components/discovery/library";
import {SiteFooter} from "@/components/website/footer";
import { transportEnd } from "@/lib/departure-schedule";
import { daysUntil, tripAction } from "@/lib/my-trips";
import { Amounts, TripCard, TravelInfo, TripSupport } from "./trip-view";
import { Noto_Sans_Bengali } from "next/font/google";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Temporal } from "temporal-polyfill";
import { ChangeReview } from "@/app/change-review";
import { MyWaitlist } from "./my-waitlist";
import { customerAuth, getCustomerSession } from "@/customer-auth";
import { PublicHeader } from "@/components/public-header";
import { CheckoutSteps } from "@/components/checkout-steps";
import { PaymentForm } from "./payment-form";
import { ownedBookings } from "@/lib/owned-bookings";
import {
  CheckCircle2,
  Clock3,
  CircleAlert,
  Download,
  CalendarDays,
  Bus,
  BedDouble,
  ChevronDown,
  Users,
} from "lucide-react";
import { passengerNeedsSeat } from "@/lib/reservation-inventory";
import { bookingTab, dashboardFormat } from "@/lib/customer-bookings";
import { getPublicTours } from "@/lib/catalog";
import { tourName } from "@/lib/discovery";
import { CancelBooking } from "./cancel-booking";
import { englishBookings, switchLanguage } from "./language";
import { tourPaymentsAvailable } from "@/lib/tour-payment-policy";
import {
  cancellationDeadline,
  depositRequired,
  paymentChannels,
  refundFor,
  takaMinor,
  takaString,
} from "@/lib/tour-payment-rules";

export const dynamic = "force-dynamic";

const bengali = Noto_Sans_Bengali({ subsets: ["bengali", "latin"], display: "swap" });
const tabs = ["upcoming", "pending", "history"] as const;
const primary =
  "inline-flex min-h-11 items-center justify-center rounded-xl bg-[#254f3e] px-4 py-2 font-semibold text-white hover:bg-[#193d32]";

export default async function CustomerBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{
    trip?: string | string[];
    checkout?: string | string[];
    balance?: string | string[];
    tab?: string | string[];
  }>;
}) {
  const { checkout, trip, balance, tab } = await searchParams;
  const reference = checkout || trip;
  const dashboard = !reference;
  const customer = await getCustomerSession();
  if (!customer) redirect("/account/sign-in");

  const { db } = await import("@/prisma/db");
  const allBookings = await ownedBookings(customer.customerAccountId);
  const owned = reference ? allBookings.filter((row) => row.booking?.bookingNumber === reference) : allBookings;
  if (reference && !owned.length) notFound();
  const bookingIds = owned.map(({ bookingId }) => bookingId);
  const offers = dashboard && bookingIds.length ? await db.orm.public.BookingChange
    .where({state:"Proposed"}).where(r=>r.bookingId.in(bookingIds)).select("bookingId","proposal").all() : [];
  const fareApprovals = owned.filter(({ bookingId, booking }) =>
    booking?.status==="CONFIRMED" && booking.departure && booking.departure.departureDate.epochMilliseconds>Temporal.Now.instant().epochMilliseconds &&
    offers.some(o=>o.bookingId===bookingId && o.proposal && JSON.parse(o.proposal).increase));
  const terms =
    bookingIds.length && (await tourPaymentsAvailable())
      ? await db.orm.public.BookingPaymentTerms.where((row) => row.bookingId.in(bookingIds)).all()
      : [];
  const termsById = new Map(terms.map((row) => [row.bookingId, row]));
  const payments = bookingIds.length
    ? await db.orm.public.Payment.where((payment) => payment.bookingId.in(bookingIds))
        .select("id", "bookingId", "amount", "method", "status", "referenceNumber")
        .orderBy((payment) => payment.id.desc())
        .all()
    : [];

  const now = Temporal.Now.instant().epochMilliseconds;

  const en = await englishBookings();
  const fmt = dashboardFormat(en);
  const labels = {
    upcoming: en ? "Upcoming" : "আসন্ন",
    pending: en ? "Pending" : "অপেক্ষমাণ",
    history: en ? "History" : "ইতিহাস",
  };
  const statuses = {
    CONFIRMED: en ? "Confirmed" : "নিশ্চিত",
    PENDING: en ? "Awaiting confirmation" : "নিশ্চিতকরণের অপেক্ষায়",
    CANCELLED: en ? "Cancelled" : "বাতিল",
    COMPLETED: en ? "Completed" : "সম্পন্ন",
    REFUNDED: en ? "Refunded" : "টাকা ফেরত দেওয়া হয়েছে",
    EXPIRED: en ? "Hold expired" : "সংরক্ষণের মেয়াদ শেষ",
  };
  const paymentStatuses = {
    PENDING: en ? "Under review" : "যাচাই চলছে",
    APPROVED: en ? "Verified" : "যাচাই হয়েছে",
    REJECTED: en ? "Rejected" : "গ্রহণ করা হয়নি",
    REFUNDED: en ? "Refunded" : "ফেরত দেওয়া হয়েছে",
  };
  const rows = owned.flatMap(({ bookingId, booking }) => {
    const departure = booking?.departure;
    if (!booking || !departure) return [];
    const departureMs = departure.departureDate.epochMilliseconds;
    const expired =
      booking.status === "PENDING" && booking.holdExpiresAt && booking.holdExpiresAt.epochMilliseconds <= now;
    const status = expired ? ("EXPIRED" as const) : booking.status;
    const history = payments.filter((p) => p.bookingId === bookingId);
    const underway =
      status === "CONFIRMED" && departureMs <= now && now < transportEnd(departure).epochMilliseconds;
    const reviewing = history.some((p) => p.status === "PENDING");
    return [
      {
        bookingId,
        booking,
        departure,
        departureMs,
        status,
        history,
        reviewing,
        underway,
        group: underway ? ("upcoming" as const) : bookingTab(status, departureMs, now, reviewing),
      },
    ];
  });
  if (rows.some((row) => row.underway)) labels.upcoming = en ? "Active" : "চলমান ও আসন্ন";
  const selected =
    (reference ? rows[0]?.group : tabs.find((key) => key === tab)) ??
    tabs.find((key) => rows.some((row) => row.group === key)) ??
    "upcoming";
  const shown = reference ? rows : rows.filter((row) => row.group === selected);
  if (selected === "upcoming") shown.sort((a, b) => a.departureMs - b.departureMs);

  const past = selected==="history" && !checkout;
  const absent = past ? await db.runtime().query(db.raw.sql`
    SELECT p.id AS passenger FROM "CustomerBooking" c
    JOIN "Booking" b ON c."bookingId"=b.id
    JOIN "Passenger" p ON p."bookingId"=b.id
    WHERE c."customerAccountId"=${customer.customerAccountId}::int
      AND b.status IN ('CONFIRMED','COMPLETED')
      AND (SELECT kind FROM "TripLog" WHERE "departureId"=b."departureId" AND kind IN ('Completed','Cancelled','Reopened') ORDER BY id DESC LIMIT 1)='Completed'
      AND (SELECT state FROM "BoardingEvent" WHERE "passengerId"=p.id AND "departureId"=b."departureId" ORDER BY id DESC LIMIT 1)='Absent'
  `.returnsRow({passenger:"pg/int4@1"}).build()):[];
  const missed=new Set(absent.map(a=>a.passenger));
  const completed=past&&shown.some(r=>r.status==="COMPLETED");
  const open=completed?(await getPublicTours()).filter(t=>t.status==="open").sort((a,b)=>a.date.localeCompare(b.date)):[];
  const tourUrl=(t:typeof open[number])=>"/tours/"+encodeURIComponent(t.slug)+"?departure="+t.id;
  const suggestions=Array.from(Map.groupBy(open,t=>t.tourId).values(),dates=>dates[0])
    .filter(t=>!shown.some(r=>r.departure.tourId===t.tourId&&r.status==="COMPLETED")).slice(0,3);

  const pendingPayment =
    dashboard &&
    selected !== "pending" &&
    rows.some(
      (r) =>
        r.group === "pending" &&
        r.status === "PENDING" &&
        !r.reviewing &&
        r.departureMs > now &&
        termsById.has(r.bookingId) &&
        Number(r.booking.dueAmount) > 0,
    );
  const name = customer.user?.name?.trim().split(/\s+/)[0];
  return (
    <div lang={en ? "en" : "bn"} className={`min-h-screen bg-[#fafbf7] text-[#193d32] ${bengali.className}`}>
      <PublicHeader compact english={en} />
      <main className={"mx-auto px-4 pb-16 " + (dashboard ? "max-w-5xl" : "max-w-3xl")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            {dashboard && name && (
              <p className="mb-1 text-sm text-[#526558] wrap-anywhere">
                {en ? "Welcome back, " : "স্বাগতম, "}
                {name}
              </p>
            )}
            <h1 className="text-3xl font-bold tracking-tight">
              {checkout
                ? en
                  ? "Tour booking"
                  : "ট্যুর বুকিং"
                : trip
                  ? en
                    ? "Trip details"
                    : "ভ্রমণের বিস্তারিত"
                  : en
                    ? "My bookings"
                    : "আমার বুকিং"}
            </h1>
            {dashboard && <p className="mt-1 break-all text-sm text-[#526558]">{customer.user?.email}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            {dashboard && (
              <TourLibrary owner={customer.customerAccountId} en={en}>
                <SavedLink en={en} full />
              </TourLibrary>
            )}
            <form action={switchLanguage}>
              <button
                type="submit"
                name="language"
                value={en ? "bn" : "en"}
                lang={en ? "bn" : "en"}
                className="min-h-10 rounded-full border border-[#cad2c4] bg-white px-4 font-semibold"
              >
                {en ? "বাংলা" : "English"}
              </button>
            </form>
            {reference ? (
              <Link
                href={`/account/bookings?tab=${selected}#${reference}`}
                className="underline underline-offset-4"
              >
                {en ? "My bookings" : "আমার বুকিং দেখুন"}
              </Link>
            ) : (
              <form
                action={async () => {
                  "use server";
                  if (!(await getCustomerSession())) redirect("/account/sign-in");
                  await customerAuth.signOut({ redirectTo: "/tours" });
                }}
              >
                <button className="min-h-10 underline underline-offset-4" type="submit">
                  {en ? "Sign out" : "সাইন আউট"}
                </button>
              </form>
            )}
          </div>
        </div>
        {dashboard && <MyWaitlist owner={customer.customerAccountId} en={en} />}
        {fareApprovals.map(({bookingId,booking})=><Link key={bookingId} className="mt-4 block rounded-xl bg-amber-50 p-4 font-semibold text-amber-950" href={"/account/bookings?trip="+booking?.bookingNumber+"#changes"}>
          {booking?.bookingNumber} · {en?"Review revised fare":"নতুন ভাড়া যাচাই করুন"} →
        </Link>)}
        {pendingPayment && (
          <Link
            href="/account/bookings?tab=pending"
            className="mt-5 flex items-center gap-2 rounded-xl bg-amber-50 px-4 py-3 font-medium text-sm text-amber-950"
          >
            <Clock3 size={16} />
            {en
              ? "Payment needed to confirm a reservation · View pending"
              : "বুকিং নিশ্চিত করতে পেমেন্ট প্রয়োজন · অপেক্ষমাণ বুকিং দেখুন"}
          </Link>
        )}
        {dashboard && (
          <nav
            className="my-6 flex rounded-2xl bg-[#e4ebdf] p-1"
            aria-label={en ? "Booking status" : "বুকিংয়ের অবস্থা"}
          >
            {tabs.map((key) => (
              <Link
                key={key}
                href={`/account/bookings?tab=${key}`}
                scroll={false}
                aria-current={selected === key ? "page" : undefined}
                className="flex min-h-12 flex-1 flex-col min-[400px]:flex-row flex-wrap items-center justify-center gap-x-1 rounded-xl px-1 text-xs min-[400px]:text-sm font-semibold aria-[current=page]:bg-white aria-[current=page]:shadow-sm"
              >
                {labels[key]}{" "}
                <span className="text-xs text-[#526558]">
                  ({fmt.number(rows.filter((row) => row.group === key).length)})
                </span>
              </Link>
            ))}
          </nav>
        )}
        {!shown.length && (
          <p className="my-6 rounded-2xl border border-[#cad2c4] bg-white p-8 text-center">
            {en ? "No bookings to show here." : "এখানে কোনো বুকিং নেই।"}
          </p>
        )}
        <ul className="my-5 space-y-5">
          {shown.map(({ bookingId, booking, departure, departureMs, status, history, reviewing, underway }) => {
            const policy = termsById.get(bookingId);
            const cancelBefore = policy ? cancellationDeadline(departureMs, policy.cancellationDays) : 0;
            const active = booking.status === "PENDING" || booking.status === "CONFIRMED";
            const due = takaMinor(booking.dueAmount) ?? BigInt(0);
            const minimum =
              policy && booking.status === "PENDING"
                ? takaString(depositRequired(booking.totalAmount, policy.minimumDeposit))
                : booking.dueAmount;
            const canPay = policy && active && due > BigInt(0) && !reviewing && now < departureMs;
            const title = tourName(departure.tour?.title ?? booking.bookingNumber, en);
            const showAssignments = status === "CONFIRMED" || status === "COMPLETED";
            const awaiting = en ? "Awaiting assignment" : "বরাদ্দের অপেক্ষায়";
            const days = daysUntil(departure.departureDate, now);
            const seats = booking.passengers.flatMap((p) =>
              p.seatAssignment?.departureId === booking.departureId && p.seatAssignment.seat
                ? [p.seatAssignment.seat.seatNumber]
                : [],
            );
            const rooms = new Set(
              booking.passengers.flatMap((p) =>
                p.roomAssignments.flatMap((a) =>
                  a.room && departure.hotelStays.some((s) => s.id === a.hotelStayId) ? [a.room.roomNumber] : [],
                ),
              ),
            );
            const refund = policy && refundFor(booking.paidAmount, policy.refundPercent);
            const rejected = canPay && history[0]?.status === "REJECTED";
            const noShow=booking.passengers.length>0&&booking.passengers.every(p=>missed.has(p.id));
            const label=noShow?(en?"Did not travel":"ভ্রমণে অংশ নেননি"):statuses[status];
            const nextDate=status==="COMPLETED"?open.find(t=>t.tourId===departure.tourId):undefined;
            const again=nextDate?tourUrl(nextDate):undefined;
            const info = { booking, departure, bookingId, en, days, title, underway };
            if (dashboard) {
              const refundPending = Boolean(
                policy?.cancelledAt && !policy.refundedAt && Number(policy.refundAmount) > 0,
              );
              const action = tripAction({
                status,
                reviewing,
                canPay: !!canPay,
                rejected: !!rejected,
                days,
                refundPending,
              });
              return (
                <TripCard
                  {...info}
                  key={bookingId}
                  featured={
                    underway ||
                    (selected === "upcoming" && shown.find((r) => !r.underway)?.bookingId === bookingId)
                  }
                  action={underway && !reviewing ? "travel" : action}
                  again={again}
                  status={policy?.refundedAt ? statuses.REFUNDED : label}
                  refund={policy?.cancelledAt ? policy.refundAmount : null}
                />
              );
            }
            const paymentStep = canPay && (status !== "CONFIRMED" || balance === "1" || rejected);
            const panel = checkout && !paymentStep;
            return (
              <li
                key={bookingId}
                id={booking.bookingNumber}
                className="space-y-4 rounded-2xl border border-[#cad2c4] bg-white p-4 text-sm shadow-sm sm:p-6"
              >
                {checkout && <CheckoutSteps step={paymentStep ? 3 : 4} english={en} />}
                {panel && (
                  <div className="space-y-2 py-2 text-center">
                    {reviewing ? (
                      <Clock3 className="mx-auto size-14 rounded-full bg-amber-50 p-3 text-amber-800" />
                    ) : showAssignments ? (
                      <CheckCircle2 className="mx-auto size-14 rounded-full bg-emerald-50 p-3 text-emerald-800" />
                    ) : (
                      <CircleAlert className="mx-auto size-14 rounded-full bg-stone-100 p-3" />
                    )}
                    <h2 className="text-2xl font-bold">
                      {reviewing
                        ? en
                          ? "Payment under review"
                          : "পেমেন্ট যাচাই চলছে"
                        : status === "CONFIRMED"
                          ? en
                            ? "Booking confirmed"
                            : "বুকিং নিশ্চিত হয়েছে"
                          : statuses[status]}
                    </h2>
                  </div>
                )}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-all font-mono text-xs text-[#526558]">{booking.bookingNumber}</p>
                    <h2 className="my-2 break-words text-xl font-bold">{title}</h2>
                    <p className="flex flex-wrap items-center gap-2 text-[#526558]">
                      <CalendarDays size={16} />
                      {fmt.date(departureMs)}
                      <Users size={16} className="ml-2" />
                      {fmt.number(booking.passengers.length)}{" "}
                      {en ? (booking.passengers.length === 1 ? "traveller" : "travellers") : "জন"}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold ${(status === "CONFIRMED" || status === "COMPLETED") ? "bg-emerald-100 text-emerald-900" : status === "PENDING" ? "bg-amber-100 text-amber-900" : "bg-stone-100 text-stone-700"}`}
                  >
                    {status === "PENDING" && canPay ? (en ? "Payment due" : "পেমেন্ট বাকি") : label}
                  </span>
                </div>
                {again&&<Link href={again} className="inline-flex rounded-xl border px-4 py-3 font-semibold">{en?"Book again":"আবার বুক করুন"}</Link>}
                {reviewing && (
                  <div role="status" className="rounded-xl bg-amber-50 p-4 text-amber-950">
                    <p className="font-bold">{en ? "Payment submitted" : "পেমেন্টের তথ্য জমা হয়েছে"}</p>
                    <p>
                      {en
                        ? "Under review. Please do not send the same payment again."
                        : "যাচাই চলছে। একই টাকা আবার পাঠাবেন না।"}
                    </p>
                    {booking.status === "PENDING" && (
                      <p>
                        {en
                          ? "Your booking is still unconfirmed. Availability is checked again if the hold expires."
                          : "বুকিং এখনও নিশ্চিত হয়নি। সংরক্ষণের মেয়াদ শেষ হলে আসন ও রুমের প্রাপ্যতা আবার যাচাই করা হবে।"}
                      </p>
                    )}
                  </div>
                )}
                {!checkout && <ChangeReview id={bookingId} en={en} />}
                {!checkout && status === "CONFIRMED" && (underway || now < departureMs) && (
                  <TravelInfo {...info} />
                )}
                <Amounts booking={booking} en={en} />
                {!reviewing && !(checkout && canPay) && status === "PENDING" && booking.holdExpiresAt && (
                  <p>
                    {en ? "Held until" : "সংরক্ষণের শেষ সময়"}{" "}
                    {fmt.deadline(booking.holdExpiresAt.epochMilliseconds)} (
                    {en ? "Bangladesh time" : "বাংলাদেশ সময়"})
                  </p>
                )}
                {!checkout && showAssignments && (
                  <div className="flex flex-wrap gap-x-6 gap-y-2">
                    <p className="flex items-center gap-2">
                      <Bus size={17} />
                      {en ? "Seats" : "আসন"} · {seats.join(", ") || awaiting}
                    </p>
                    {booking.roomOptionId && (
                      <p className="flex items-center gap-2">
                        <BedDouble size={17} />
                        {en ? "Rooms" : "রুম"} · {[...rooms].join(", ") || awaiting}
                      </p>
                    )}
                  </div>
                )}
                {policy?.refundAmount && policy.cancelledAt && (
                  <p className="rounded-xl bg-[#edf2e9] p-3 font-semibold">
                    {en ? "Refund" : "ফেরতের পরিমাণ"} · {fmt.money(policy.refundAmount)}
                    {takaMinor(policy.refundAmount)! > BigInt(0) &&
                      (policy.refundedAt
                        ? en
                          ? " · Refunded"
                          : " · ফেরত দেওয়া হয়েছে"
                        : en
                          ? " · Refund pending"
                          : " · ফেরতের অপেক্ষায়")}
                  </p>
                )}
                {rejected && status !== "EXPIRED" && (
                  <p role="alert" className="rounded-xl bg-amber-50 p-3 text-amber-950">
                    {en
                      ? "The last payment was rejected. Check the amount and transaction ID, then resubmit the correct details."
                      : "আগের পেমেন্ট গ্রহণ করা হয়নি। টাকার পরিমাণ ও ট্রানজ্যাকশন আইডি যাচাই করে সঠিক তথ্য আবার দিন।"}
                  </p>
                )}
                {status === "EXPIRED" && !reviewing && (
                  <Link className="inline-flex font-semibold underline" href="/tours">
                    {en ? "Browse available departures" : "আসন্ন যাত্রা দেখুন"}
                  </Link>
                )}
                {canPay &&
                  (checkout && paymentStep ? (
                    <PaymentForm
                      english={en}
                      bookingId={bookingId}
                      departureId={booking.departureId}
                      minimum={minimum}
                      due={booking.dueAmount}
                      serverNow={now}
                      departureMs={departureMs}
                      couponHold={!!booking.discount?.couponCode}
                      holdUntil={
                        booking.status === "PENDING" ? booking.holdExpiresAt?.epochMilliseconds : undefined
                      }
                      channels={paymentChannels.flatMap(({ method, field, label }) => {
                        const instructions = policy[field];
                        return instructions ? [{ method, label, instructions }] : [];
                      })}
                    />
                  ) : (
                    <Link
                      className={checkout ? "flex justify-center rounded-xl border p-3 font-bold" : primary}
                      href={`/account/bookings?checkout=${booking.bookingNumber}${status === "CONFIRMED" ? "&balance=1" : ""}`}
                    >
                      {status === "EXPIRED"
                        ? en
                          ? "Report a previous transfer"
                          : "আগে পাঠানো পেমেন্ট জমা দিন"
                        : rejected
                          ? en
                            ? "Resubmit payment"
                            : "পেমেন্টের তথ্য আবার দিন"
                          : status === "CONFIRMED"
                            ? en
                              ? "Pay balance"
                              : "বাকি টাকা পরিশোধ করুন"
                            : en
                              ? "Go to payment"
                              : "পেমেন্টের ধাপে যান"}
                    </Link>
                  ))}
                {showAssignments && (
                  <a
                    href={`/account/bookings/voucher?booking=${bookingId}`}
                    download
                    className={
                      checkout
                        ? primary + " w-full gap-2"
                        : "flex min-h-11 w-fit items-center gap-2 rounded-xl border border-[#cad2c4] px-4 py-2 font-semibold hover:bg-[#edf2e9]"
                    }
                  >
                    <Download size={17} /> {en ? "Download voucher (PDF)" : "ভাউচার ডাউনলোড করুন (PDF)"}
                  </a>
                )}
                {panel && showAssignments && (
                  <Link
                    className="flex min-h-11 items-center justify-center rounded-xl border font-semibold"
                    href={"/account/bookings?trip=" + encodeURIComponent(booking.bookingNumber)}
                  >
                    {en ? "View trip" : "ভ্রমণের বিস্তারিত"}
                  </Link>
                )}
                {panel && (
                  <Link
                    href={`/account/bookings?tab=${selected}#${checkout}`}
                    className="flex min-h-11 items-center justify-center rounded-xl border font-semibold"
                  >
                    {en ? "My bookings" : "আমার বুকিং"}
                  </Link>
                )}
                <details open={Boolean(checkout && rejected)} className="group border-t border-[#e0e6da] pt-3">
                  <summary className="flex min-h-10 cursor-pointer items-center justify-between font-semibold">
                    {checkout
                      ? en
                        ? "Booking details"
                        : "বুকিংয়ের বিস্তারিত"
                      : en
                        ? "Travellers & assignments"
                        : "যাত্রী ও বরাদ্দের তথ্য"}{" "}
                    <ChevronDown size={18} className="group-open:rotate-180" />
                  </summary>
                  <h3 className="mt-3 font-bold">{en ? "Travellers" : "যাত্রীদের তথ্য"}</h3>
                  <ul className="divide-y">
                    {booking.passengers.map((p) => {
                      const assignment =
                        p.seatAssignment?.departureId === booking.departureId ? p.seatAssignment : null;
                      const vehicle = assignment?.departureVehicle;
                      return (
                        <li key={p.id} className="space-y-1 break-words py-2">
                          <strong>{p.name}</strong>{missed.has(p.id)&&<span className="ml-2 text-xs">{en?"Did not travel":"ভ্রমণে অংশ নেননি"}</span>}
                          {showAssignments && (
                            <>
                              <p>
                                {en ? "Seat" : "আসন"} ·{" "}
                                {passengerNeedsSeat(p.passengerType, booking.childFeeEnabledAtBooking)
                                  ? (assignment?.seat?.seatNumber ?? awaiting)
                                  : en
                                    ? "No separate seat"
                                    : "আলাদা আসন নেই"}
                                {vehicle?.visibleToCustomer &&
                                  " · " + (vehicle.displayName || vehicle.vehicle?.name || "")}
                              </p>
                              {booking.roomOptionId &&
                                departure.hotelStays.map((stay) => (
                                  <p key={stay.id}>
                                    {stay.hotel?.name} · {fmt.date(stay.checkInDate.epochMilliseconds)} ·{" "}
                                    {en ? "Room" : "রুম"}{" "}
                                    {p.roomAssignments.find((a) => a.hotelStayId === stay.id)?.room?.roomNumber ??
                                      awaiting}
                                  </p>
                                ))}
                            </>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </details>
                {history.length > 0 && (
                  <details open={Boolean(rejected)} className="group border-t pt-3">
                    <summary className="flex items-center justify-between min-h-10 cursor-pointer font-semibold">
                      {en ? "Payment history" : "পেমেন্টের ইতিহাস"}
                      <ChevronDown size={18} className="group-open:rotate-180" />
                    </summary>

                    <ul>
                      {history.map((payment) => (
                        <li key={payment.id} className="break-words py-1">
                          {paymentChannels.find((c) => c.method === payment.method)?.label ?? payment.method} ·{" "}
                          {fmt.money(payment.amount)} · {paymentStatuses[payment.status]}
                          {payment.referenceNumber && (
                            <span className="ml-2 font-mono text-xs">{payment.referenceNumber}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
                {!checkout && policy && active && status !== "EXPIRED" && (
                  <details className="group space-y-2 border-t pt-3">
                    <summary className="flex items-center justify-between min-h-10 cursor-pointer font-semibold">
                      {en ? "Cancellation & refund" : "বাতিল ও টাকা ফেরত"}
                      <ChevronDown size={18} className="group-open:rotate-180" />
                    </summary>
                    {now >= cancelBefore ? (
                      <p>{en ? "The cancellation deadline has passed." : "বুকিং বাতিলের সময় শেষ হয়েছে।"}</p>
                    ) : (
                      <>
                        <p>
                          {en ? "Cancel before" : "বাতিলের শেষ সময়"} {fmt.deadline(cancelBefore)} (
                          {en ? "Bangladesh time" : "বাংলাদেশ সময়"})
                        </p>
                        {reviewing ? (
                          <p>
                            {en
                              ? "Cancellation is unavailable during payment review."
                              : "পেমেন্ট যাচাই চলাকালে বুকিং বাতিল করা যাবে না।"}
                          </p>
                        ) : (
                          refund && (
                            <>
                              <p>
                                {en ? "Estimated refund" : "সম্ভাব্য ফেরত"} · {fmt.money(refund)} (
                                {fmt.number(policy.refundPercent)}%)
                              </p>
                              <CancelBooking
                                bookingId={bookingId}
                                departureId={booking.departureId}
                                title={title}
                                reference={booking.bookingNumber}
                                refund={refund}
                                deadline={cancelBefore}
                                english={en}
                              />
                            </>
                          )
                        )}
                      </>
                    )}
                  </details>
                )}
                {!checkout && <TripSupport en={en} reference={booking.bookingNumber} />}
              </li>
            );
          })}
        </ul>
        {suggestions.length>0&&<section className="my-6 space-y-3">
          <h2 className="text-xl font-bold">{en?"Your next trip":"পরবর্তী ভ্রমণ"}</h2>
          <div className="grid gap-3 sm:grid-cols-3">{suggestions.map(t=><Link key={t.id} href={tourUrl(t)} className="rounded-xl border border-[#cad2c4] bg-white p-4 hover:bg-emerald-50">
            <strong>{tourName(t.title,en)} →</strong>
            <span className="mt-1 block text-sm">{fmt.date(Date.parse(t.date))}{t.fare!==null&&" · "+fmt.money(String(t.fare))}</span>
          </Link>)}</div>
        </section>}
        {dashboard && (
          <Link href="/tours" className="font-semibold underline underline-offset-4">
            {en ? "Browse tours" : "ট্যুর দেখুন"}
          </Link>
        )}
      </main>
      <SiteFooter en={en}/>
    </div>
  );
}
