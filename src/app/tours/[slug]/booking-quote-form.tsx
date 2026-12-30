"use client";

import { WaitForm } from "./wait-form";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CheckoutSteps } from "@/components/checkout-steps";
import { fitsPassengerLimits, type BookingQuote, type PassengerCounts } from "@/lib/booking-quote";
import type { Saving, PublicOffers } from "@/lib/discounts";
import { CouponField, Offers } from "./offers";
import { ReservationForm } from "./reservation-form";

import { ArrowRight, CalendarDays, Minus, Plus, ShieldCheck, X } from "lucide-react";
import type { PublicTourDetail, PublicDeparture } from "@/lib/catalog";
import { tourName } from "@/lib/discovery";
import type { Guide, Pickup } from "@/lib/trip-content";
import { refundFor, takaMinor, takaString } from "@/lib/tour-payment-rules";
import { TourOverview } from "./tour-overview";

type QuoteResponse =
  | {
      quote: BookingQuote;
      saving: Saving | null;
      quoteVersion: string;
      guestBookingEnabled: boolean;
      lodgingHoldsEnabled: boolean;
      manualPaymentSetupRequired: boolean;
      paymentTerms?: {
        deposit: string;
        cancelBefore: number;
        cancellationOpen: boolean;
        refundPercent: number;
      };
    }
  | { error: string; couponError?: boolean };

type Party = PassengerCounts & { roomOptionId: number };
const open = (d: PublicDeparture) => d.bookingOpen && d.pricing && d.roomOptions.length > 0;
function cheapestRoom(departure?: PublicDeparture) {
  return departure?.roomOptions.slice().sort((a, b) => Number(a.surcharge) - Number(b.surcharge))[0];
}
type Props = {
  offers?: PublicOffers;
  data: PublicTourDetail;
  selected: number;
  initialParty: Party | null;
  resume: boolean;
  whatsapp: string;
  guide: Guide | null;
  pickups: (Pickup & { departureId: number })[];
  en: boolean;
  customer?: { name?: string | null; email?: string | null };
  signIn: boolean;
};

export function BookingQuoteForm({
  data,
  offers,
  selected,
  initialParty,
  resume,
  whatsapp,
  guide,
  pickups,
  en,
  customer,
  signIn,
}: Props) {
  const { tour, departures } = data;
  const title = tourName(tour.title, en);
  const t = (bn: string, english: string) => (en ? english : bn);
  const locale = en ? "en-GB" : "bn-BD";
  const num = (v: number) => v.toLocaleString(locale);
  const money = (v: string | number) => "৳" + num(Number(v));
  const format = (d: PublicDeparture) =>
    new Date(d.departureDate).toLocaleDateString(locale, { dateStyle: "medium", timeZone: "Asia/Dhaka" }) +
    (d.departureTime ? " · " + d.departureTime : "");
  const current = departures.find((d) => d.id === selected);
  const first = current ?? departures.find(open) ?? departures[0];
  const [choice, setChoice] = useState({
    id: first?.id,
    party:
      initialParty && current
        ? initialParty
        : { adults: 1, children: 0, infants: 0, roomOptionId: cheapestRoom(first)?.id ?? 0 },
  });
  const [travelers, setTravelers] = useState(resume && !!current && !!open(current));
  const [coupon, setCoupon] = useState("");
  function apply(code: string) {
    if (coupon === code) return;
    setResult(null);
    setCoupon(code);
  }
  const [retry, setRetry] = useState(0);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [locked, setLocked] = useState(false);
  const [result, setResult] = useState<QuoteResponse | null>(null);
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (location.hash === "#book" && matchMedia("(max-width:900px)").matches) modal.current?.showModal();
  }, []);
  const { id, party } = choice;
  const storageKey = "unmukto-coupon-" + id;
  const dep = departures.find((d) => d.id === id);
  const room = dep?.roomOptions.find((r) => r.id === party.roomOptionId);
  const ready = !!(dep && open(dep) && room);
  const { adults, children, infants, roomOptionId } = party;
  const next =
    "/tours/" +
    encodeURIComponent(tour.slug) +
    "?reserve=" +
    id +
    "&party=" +
    [roomOptionId, adults, children, infants].join(",");
  function selectDate(id: number) {
    const d = departures.find((d) => d.id === id);
    if (!d) return;
    setResult(null);
    setChoice({
      id,
      party: {
        ...party,
        roomOptionId: (d.roomOptions.find((r) => r.roomType === room?.roomType) ?? cheapestRoom(d))?.id ?? 0,
      },
    });
    const url = new URL(window.location.href);
    url.search = "";
    url.hash = "";
    url.searchParams.set("departure", String(id));
    window.history.replaceState(null, "", url);
  }
  function change(update: Partial<Party>) {
    setResult(null);
    setChoice({ id, party: { ...party, ...update } });
  }
  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        if (resume && !coupon) {
          try {
            const stored = sessionStorage.getItem(storageKey);
            sessionStorage.removeItem(storageKey);
            if (stored) {
              setCoupon(stored);
              return;
            }
          } catch {
            /* Storage can be blocked in private browsing. */
          }
        }
        const response = await fetch("/api/booking-quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ departureId: id, ...party, coupon }),
          signal: controller.signal,
        });
        const data = await response.json();
        if (!controller.signal.aborted) setResult(data);
      } catch {
        if (!controller.signal.aborted) setResult({ error: "এখন ভাড়া হিসাব করা যাচ্ছে না।" });
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [party, id, retry, ready, coupon, resume, storageKey]);
  const valid = ready && result && "quote" in result ? result : null;
  const terms = valid?.paymentTerms;
  const available = valid && !valid.manualPaymentSetupRequired && (customer || valid.guestBookingEnabled);
  const date = dep ? format(dep) : "";
  const status = (d: PublicDeparture) =>
    tour.coming ? t("শীঘ্রই আসছে", "Coming soon") : d.isSoldOut
      ? t("আসন পূর্ণ", "Sold out")
      : !open(d)
        ? t("বুকিং বন্ধ", "Booking closed")
        : t(
            num(d.availableSeats) + "টি আসন খালি",
            num(d.availableSeats) + (d.availableSeats === 1 ? " seat left" : " seats left"),
          );
  const roomLabel = (kind: string) =>
    kind === "SHARED"
      ? t("শেয়ার্ড রুম", "Shared room")
      : kind === "COUPLE"
        ? t("কাপল রুম", "Couple room")
        : t("প্রাইভেট / ফ্যামিলি রুম", "Private / family room");
  const summary = valid && (
    <div className="totals" aria-live="polite">
      {travelers && (
        <>
          <div className="between">
            <span>
              {t("প্রাপ্তবয়স্ক", "Adults")} × {num(adults)}
            </span>
            {money(valid.quote.adultSubtotal)}
          </div>
          {children > 0 && (
            <div className="between">
              <span>
                {t("শিশু", "Children")} × {num(children)}
              </span>
              {money(valid.quote.childSubtotal)}
            </div>
          )}
          <div className="between">
            <span>{t("রুম চার্জ", "Room surcharge")}</span>
            {money(valid.quote.roomSurcharge)}
          </div>
        </>
      )}
      {valid.saving && (
        <>
          <div className="between">
            <span>{t("মূল ভাড়া", "Original price")}</span>
            <s>{money(valid.saving.original)}</s>
          </div>
          <div className="between paid">
            <span className="min-w-0 break-all">
              {valid.saving.couponCode ?? t("গ্রুপ ছাড়", "Group discount")}
            </span>
            <b>−{money(valid.saving.amount)}</b>
          </div>
        </>
      )}
      <div className="between price">
        <b>{t("মোট ভাড়া", "Total")}</b>
        <b>{money(valid.quote.total)}</b>
      </div>
      {terms && Number(valid.quote.total) > 0 && (
        <>
          <div className="between paid">
            <span>{t("ন্যূনতম অগ্রিম", "Minimum deposit")}</span>
            <b>{money(terms.deposit)}</b>
          </div>
          <div className="between muted">
            <span>{t("বাকি থাকবে", "Remaining")}</span>
            <b>{money(takaString(takaMinor(valid.quote.total)! - takaMinor(terms.deposit)!))}</b>
          </div>
        </>
      )}
      <small>
        {t("প্রয়োজনীয় আসন", "Seats required")} · {num(valid.quote.seatsRequired)}
      </small>
    </div>
  );
  const deadline =
    terms &&
    new Date(terms.cancelBefore).toLocaleString(locale, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Dhaka",
    });
  const policy = terms && (
    <div className="under">
      <ShieldCheck />
      <span>
        {terms.cancellationOpen
          ? t(
              deadline +
                " (বাংলাদেশ সময়) এর আগে বাতিল করলে যাচাইকৃত টাকার " +
                num(terms.refundPercent) +
                "% ফেরত পাবেন।",
              "Cancel before " +
                deadline +
                " (Dhaka time) for a " +
                num(terms.refundPercent) +
                "% refund of verified payments.",
            ) +
            (Number(terms.deposit) > 0
              ? " " +
                t("অগ্রিমের ফেরত ", "Deposit refund ") +
                money(refundFor(terms.deposit, terms.refundPercent))
              : "")
          : t("অনলাইনে বাতিলের সময় শেষ।", "Online cancellation has closed.")}
      </span>
    </div>
  );
  function move(forward: boolean) {
    modal.current?.close();
    setTravelers(forward);
    if (!forward) {
      setResult(null);
      setRetry((r) => r + 1);
    }
    window.scrollTo(0, 0);
  }
  const action = t("বুকিং করুন", "Book now");
  const pricing = dep?.pricing;
  const rate = pricing
    ? Number(pricing.adultFare) === 0
      ? t("বিনামূল্যে", "Free")
      : money(pricing.adultFare)
    : t("ভাড়া নির্ধারিত নয়", "Fare pending");
  const panel = dep ? (
    <>
      <div className="between">
        <div>
          <b className="amount">{rate}</b>{" "}
          {Number(pricing?.adultFare) > 0 && <small>{t("জনপ্রতি", "/ adult")}</small>}
        </div>
        <span className={open(dep) ? "available " + (dep.availableSeats <= 4 ? "few" : "") : "warn"}>
          {status(dep)}
        </span>
      </div>
      <label className="field">
        {t("যাত্রার তারিখ", "Departure date")}
        <select value={id} onChange={(e) => selectDate(Number(e.target.value))}>
          {departures.map((d) => (
            <option key={d.id} value={d.id}>
              {format(d)} · {status(d)}
            </option>
          ))}
        </select>
      </label>
      {dep.isSoldOut && !tour.coming && <div className="space-y-3 text-sm">
       {departures.some(open)&&<div>
        <b>{t("অন্য তারিখ বেছে নিন","Other available dates")}</b>
        {departures.filter(open).slice(0,3).map(d=><button key={d.id} type="button" onClick={()=>selectDate(d.id)} className="mt-2 flex w-full flex-wrap items-center justify-between rounded-xl border p-3 text-left hover:bg-emerald-50">
        <span>{format(d)}</span><strong className="available">{status(d)} →</strong></button>)}
       </div>}
       {dep.canWait&&(customer||signIn)&&<>
        <p>{t("আসন খালি হলে আমাদের দল যোগাযোগ করতে পারে। টাকা লাগবে না, আসনও সংরক্ষিত হবে না।","Our team may contact you if seats open up. No payment or seat hold.")}</p>
        {customer?<WaitForm key={dep.id} en={en} id={dep.id} capacity={dep.totalCapacity} customer={customer}/>:<Link className="primary wide" href={"/account/sign-in?next="+encodeURIComponent("/tours/"+encodeURIComponent(tour.slug)+"#departure-"+dep.id)}>{t("তালিকায় যোগ দিতে সাইন ইন করুন","Sign in to join waitlist")}</Link>}
       </>}
      </div>}
      {open(dep) && (
        <>
          <div className="people">
            {(["adults", "children", "infants"] as const).map((key, j) => {
              const nextParty = { ...party, [key]: party[key] + 1 };
              const canAdd = room && pricing &&
                fitsPassengerLimits(nextParty, room, pricing.childFeeEnabled, dep.availableSeats);
              const label = [t("প্রাপ্তবয়স্ক", "Adult"), t("শিশু", "Child"), t("২ বছরের কম", "Under 2")][j];
              return (
                <div key={key} className="person between">
                  <span>
                    {label}{" "}
                    <small>
                      {j === 1 && pricing?.childFeeEnabled
                        ? money(pricing.childFare)
                        : j
                          ? t("ফ্রি · আসন ছাড়া", "Free · no seat")
                          : ""}
                    </small>
                  </span>
                  <div className="row counter">
                    <button
                      aria-label={label + " −"}
                      disabled={party[key] <= (j ? 0 : 1)}
                      onClick={() => change({ [key]: party[key] - 1 })}
                    >
                      <Minus />
                    </button>
                    <strong>{num(party[key])}</strong>
                    <button
                      aria-label={label + " +"}
                      disabled={!canAdd}
                      onClick={() => change(nextParty)}
                    >
                      <Plus />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <label className="field">
            {t("রুমের ধরন", "Room type")}
            <select
              value={room ? roomOptionId : ""}
              onChange={(e) => change({ roomOptionId: Number(e.target.value) })}
            >
              {!room && (
                <option value="" disabled>
                  {t("অন্য রুম বেছে নিন", "Select another room")}
                </option>
              )}
              {dep.roomOptions.map((r) => (
                <option key={r.id} value={r.id}>
                  {roomLabel(r.roomType)} ·{" "}
                  {Number(r.surcharge) ? "+" + money(r.surcharge) : t("অন্তর্ভুক্ত", "Included")}
                </option>
              ))}
            </select>
          </label>
          {room && (
            <small className="mt-2 block">
              {[
                room.description,
                room.maxAdults !== null
                  ? t("সর্বোচ্চ " + num(room.maxAdults) + " প্রাপ্তবয়স্ক", "Max adults " + room.maxAdults)
                  : null,
                room.maxChildren !== null
                  ? t("সর্বোচ্চ " + num(room.maxChildren) + " শিশু", "Max children " + room.maxChildren)
                  : null,
                room.maxOccupants !== null
                  ? t("সর্বোচ্চ " + num(room.maxOccupants) + " যাত্রী", "Max guests " + room.maxOccupants)
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </small>
          )}
          {room && (
            <CouponField
              en={en}
              coupon={coupon}
              apply={apply}
              groupWins={Boolean(valid?.saving && !valid.saving.couponCode)}
            />
          )}
          {room && !result && <p role="status">{t("ভাড়া হিসাব হচ্ছে…", "Checking fare…")}</p>}
          {result && "error" in result && (
            <p role="alert" className="error">
              {t(
                result.error,
                result.couponError
                  ? "This coupon cannot be used for this booking. Check the code and conditions."
                  : adults + (pricing?.childFeeEnabled ? children : 0) > dep.availableSeats
                    ? "Not enough seats. Try another date or fewer guests."
                    : "Check your room capacity and guest count or retry the fare check.",
              )}{" "}
              <button
                onClick={() => {
                  setResult(null);
                  setRetry((r) => r + 1);
                }}
              >
                {t("আবার চেষ্টা", "Retry")}
              </button>
            </p>
          )}
          {summary}
          {valid &&
            (valid.manualPaymentSetupRequired ? (
              <p>{t("পেমেন্টের তথ্য এখনও প্রস্তুত নয়।", "Payment setup is pending.")}</p>
            ) : (
              <>
                {available && (
                  <button className="primary wide" onClick={() => move(true)}>
                    {customer ? action : t("অতিথি হিসেবে বুকিং", "Continue as guest")}
                    <ArrowRight />
                  </button>
                )}
                {!customer && signIn && (
                  <Link
                    className={available ? "link start" : "primary wide"}
                    onClick={() => {
                      try {
                        sessionStorage.setItem(storageKey, valid.saving?.couponCode ?? "");
                      } catch {
                        /* optional */
                      }
                    }}
                    href={"/account/sign-in?next=" + encodeURIComponent(next)}
                  >
                    {t("Google দিয়ে সাইন ইন করুন", "Sign in with Google")}
                    <ArrowRight />
                  </Link>
                )}
                {!customer && !signIn && !available && (
                  <p>{t("বুকিং এখন বন্ধ।", "Booking is currently closed.")}</p>
                )}
              </>
            ))}
          {policy}
        </>
      )}
    </>
  ) : (
    <p>{tour.coming ? t("শীঘ্রই আসছে", "Coming soon") : t("আসন্ন যাত্রা নেই।", "No upcoming departures.")}</p>
  );
  if (travelers && dep)
    return (
      <main className="checkout">
        <CheckoutSteps step={2} english={en} />
        <div className="between">
          <h1>{t("যাত্রীর তথ্য", "Guest information")}</h1>
          <button disabled={locked} className="link" onClick={() => move(false)}>
            {t("ভ্রমণ পরিবর্তন", "Edit trip")}
          </button>
        </div>
        <div className="layout">
          {available && room ? (
            <ReservationForm
              onLock={setLocked}
              departureId={dep.id}
              counts={party}
              roomOptionId={room.id}
              lodgingHoldsEnabled={valid.lodgingHoldsEnabled}
              manualPayment={!!terms && Number(valid.quote.total) > 0}
              customer={customer}
              quoteVersion={valid.quoteVersion}
              coupon={valid.saving?.couponCode ?? undefined}
              en={en}
              draft={draft}
              setDraft={setDraft}
              review={
                <>
                  <b>{title}</b>
                  <p>
                    {date} · {roomLabel(room.roomType)}
                  </p>
                  {summary}
                  {policy}
                </>
              }
            />
          ) : (
            <div role="status">
              {result || !room
                ? t("ভাড়া ও রুম আবার যাচাই করুন।", "Please edit your trip to check room and fare again.")
                : t("ভাড়া হিসাব হচ্ছে…", "Checking fare…")}
            </div>
          )}
          <aside className="panel">
            <h2>{title}</h2>
            <div className="tripline">
              <span className="row">
                <CalendarDays />
                {date}
              </span>
              {room && roomLabel(room.roomType)}
            </div>
            {summary}
            {policy}
          </aside>
        </div>
      </main>
    );
  return (
    <main className="wrap tour-grid">
      {Number.isInteger(selected) && selected > 0 && !current && (
        <p className="box" role="alert">
          {t(
            "আগের তারিখটি আর নেই। নতুন তারিখ দেখে নিন।",
            "The original departure is unavailable. Check the new date before booking.",
          )}
        </p>
      )}
      <TourOverview
        offers={
          offers && (
            <Offers
              offers={offers}
              en={en}
              coupon={coupon}
              apply={(code) => {
                apply(code);
                if (matchMedia("(max-width:900px)").matches) modal.current?.showModal();
              }}
            />
          )
        }
        data={data}
        title={title}
        dep={dep}
        whatsapp={whatsapp}
        guide={guide}
        override={pickups.find((p) => p.departureId === id)}
        date={date}
        en={en}
      />
      <aside id="book" className="panel book">
        {panel}
      </aside>
      <div className="bottom between">
        <div>
          <b className="amount">{rate}</b>
          <small>
            {terms && Number(terms.deposit) > 0
              ? t("অগ্রিম ", "Deposit ") + money(terms.deposit)
              : dep
                ? status(dep)
                : ""}
          </small>
        </div>
        <button className="primary" onClick={() => modal.current?.showModal()}>
          {dep && open(dep) ? action : dep?.canWait && (customer || signIn) ? t("অপেক্ষার তালিকা","Waitlist") : t("যাত্রার তারিখ", "Dates")}
          <ArrowRight />
        </button>
      </div>
      <dialog ref={modal} className="sheet" aria-label={action}>
        <div className="between">
          <h2>{t("আপনার ভ্রমণ", "Your trip")}</h2>
          <button
            className="circle"
            aria-label={t("বন্ধ করুন", "Close")}
            onClick={() => modal.current?.close()}
          >
            <X />
          </button>
        </div>
        <div className="book">{panel}</div>
      </dialog>
    </main>
  );
}
