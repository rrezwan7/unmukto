"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CheckoutSteps } from "@/components/checkout-steps";
import type { BookingQuote, PassengerCounts } from "@/lib/booking-quote";
import { ReservationForm } from "./reservation-form";

type QuoteResponse = {
  quote: BookingQuote;
  quoteVersion: string;
  guestBookingEnabled: boolean;
  lodgingHoldsEnabled: boolean;
  manualPaymentSetupRequired: boolean;
  paymentTerms?: { deposit: string; cancelBefore: number; cancellationOpen: boolean; refundPercent: number };
} | { error: string };

type Party = PassengerCounts & { roomOptionId: number };
type Departure = { id: number; date: string; rooms: { id: number; label: string; surcharge: string }[] };
const fields = [
  { name: "adults", label: "প্রাপ্তবয়স্ক", min: 1 },
  { name: "children", label: "শিশু", min: 0 },
  { name: "infants", label: "২ বছরের কম", min: 0 },
] as const;
const money = (value: string) => "৳" + Number(value).toLocaleString("bn-BD", { maximumFractionDigits: 2 });
const deadline = new Intl.DateTimeFormat("bn-BD", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" });
const primary = "block w-full rounded-xl bg-[#254f3e] px-4 py-3 text-center font-semibold text-white hover:bg-[#193d32]";
const input = "mt-1 w-full rounded-xl border border-[#cad2c4] bg-white px-3 py-3 text-base";

export function BookingQuoteForm({ departures, departureId, initialParty, customer, signIn, path }: {
  departures: Departure[];
  departureId: number;
  initialParty: Party | null;
  customer?: { name?: string | null; email?: string | null };
  signIn: boolean;
  path: string;
}) {
  const router = useRouter();
  const dep = departures.find((d) => d.id === departureId)!;
  const [party, setParty] = useState<Party>(initialParty ?? {
    adults: 1, children: 0, infants: 0, roomOptionId: dep.rooms[0].id,
  });
  const [travelers, setTravelers] = useState(false);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<QuoteResponse | null>(null);
  const { adults, children, infants, roomOptionId } = party;
  const room = dep.rooms.find((r) => r.id === roomOptionId);
  const total = adults + children + infants;
  const selection = [roomOptionId, adults, children, infants].join(",");
  const next = path + "?reserve=" + departureId + "&party=" + selection;

  useEffect(() => {
    if (!room) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch("/api/booking-quote", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ departureId, ...party }), signal: controller.signal,
        });
        const data = await response.json();
        if (!controller.signal.aborted) setResult(data);
      } catch {
        if (!controller.signal.aborted) setResult({ error: "এখন ভাড়া হিসাব করা যাচ্ছে না। আবার চেষ্টা করুন।" });
      }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [party, departureId, retry, room]);

  function change(update: Partial<Party>) {
    setResult(null);
    setParty({ ...party, ...update });
  }
  function move(forward: boolean) {
    setTravelers(forward);
    if (!forward) {
      setResult(null);
      setRetry(retry + 1);
    }
    window.scrollTo(0, 0);
  }
  const valid = result && "quote" in result ? result : null;
  const terms = valid?.paymentTerms;
  return (
    <>
      <CheckoutSteps step={travelers ? 2 : 1} />
      <section className="space-y-5 rounded-2xl border border-[#cad2c4] bg-white p-4 shadow-sm sm:p-7">
        {travelers ? (
          <div className="flex flex-wrap justify-between gap-2">
            <p>{dep.date} · {total.toLocaleString("bn-BD")} জন · {room?.label}</p>
            <button type="button" className="underline underline-offset-4" onClick={() => move(false)}>পরিবর্তন করুন</button>
          </div>
        ) : (
          <>
            <label className="block font-semibold">যাত্রার তারিখ ও সময়
              <select className={input} value={departureId} onChange={(e) => {
                router.replace(path + "?reserve=" + e.target.value + "&party=" +
                  [departures.find(d => d.id === Number(e.target.value))!.rooms[0].id, adults, children, infants].join(","));
              }}>
                {departures.map(d => <option key={d.id} value={d.id}>{d.date}</option>)}
              </select>
            </label>
            <fieldset className="divide-y divide-[#edf0e4]">
              <legend className="font-semibold">যাত্রী সংখ্যা</legend>
              {fields.map(({ name, label, min }) => (
                <div key={name} className="flex items-center justify-between py-2">
                  <span>{label}</span>
                  <div className="flex items-center gap-2">
                    {[-1, 1].map(delta => (
                      <button key={delta} type="button" aria-label={label + (delta < 0 ? " কমান" : " বাড়ান")}
                        disabled={delta < 0 ? party[name] === min : total >= 20}
                        className={`size-11 rounded-full border border-[#cad2c4] text-xl disabled:opacity-35 ${delta > 0 ? "order-last" : ""}`}
                        onClick={() => change({ [name]: party[name] + delta })}>{delta < 0 ? "−" : "+"}</button>
                    ))}
                    <output className="w-7 text-center font-bold">{party[name].toLocaleString("bn-BD")}</output>
                  </div>
                </div>
              ))}
            </fieldset>
            <label className="block font-semibold">রুমের ধরন
              <select className={input} value={room ? roomOptionId : ""} onChange={e => change({ roomOptionId: Number(e.target.value) })}>
                {!room && <option value="" disabled>আগের রুমটি নেই, অন্য রুম বেছে নিন</option>}
                {dep.rooms.map(r => <option key={r.id} value={r.id}>{r.label} {Number(r.surcharge) > 0 && "+ " + money(r.surcharge)}</option>)}
              </select>
            </label>
          </>
        )}
        <div aria-live="polite">
          {!result && room && <p>ভাড়া হিসাব হচ্ছে…</p>}
          {result && "error" in result && <p role="alert" className="text-red-800">{result.error} <button className="underline" onClick={() => move(false)}>আবার চেষ্টা করুন</button></p>}
          {valid && (
            <div className="space-y-2 rounded-xl bg-[#edf2e9] p-4 text-sm">
              {!travelers && <>
                <p className="flex justify-between">প্রাপ্তবয়স্কদের ভাড়া <span>{money(valid.quote.adultSubtotal)}</span></p>
                <p className="flex justify-between">শিশুদের ভাড়া <span>{money(valid.quote.childSubtotal)}</span></p>
                <p className="flex justify-between">রুম সারচার্জ <span>{money(valid.quote.roomSurcharge)}</span></p>
                <p>প্রয়োজনীয় আসন {valid.quote.seatsRequired.toLocaleString("bn-BD")}টি</p>
              </>}
              <p className="flex justify-between border-t border-[#cad2c4] pt-2 text-lg font-bold">মোট ভাড়া <span>{money(valid.quote.total)}</span></p>
              {terms && <>
                <p className="font-semibold">ন্যূনতম জমা {money(terms.deposit)}</p>
                <p>{terms.cancellationOpen
                  ? deadline.format(terms.cancelBefore) + " (বাংলাদেশ সময়) এর আগে বাতিল করলে যাচাই করা পেমেন্টের " + terms.refundPercent.toLocaleString("bn-BD") + "% ফেরত পাবেন।"
                  : "এই যাত্রার জন্য অনলাইনে বুকিং বাতিলের সময় শেষ।"}</p>
              </>}
            </div>
          )}
        </div>
        {valid && (valid.manualPaymentSetupRequired ? <p>এই ট্যুরের পেমেন্টের তথ্য এখনও প্রস্তুত হয়নি। এখন বুকিং বন্ধ আছে।</p>
          : travelers ? (
            <ReservationForm departureId={departureId} roomOptionId={roomOptionId} quoteVersion={valid.quoteVersion}
              counts={party} lodgingHoldsEnabled={valid.lodgingHoldsEnabled} manualPayment={Boolean(terms)} customer={customer} />
          ) : (
            <div className="space-y-3 text-center">
              {(customer || valid.guestBookingEnabled) && <button className={primary} onClick={() => move(true)}>
                {customer ? "যাত্রীর তথ্য দিন" : "অতিথি হিসেবে এগিয়ে যান"}
              </button>}
              {!customer && signIn && <Link className={valid.guestBookingEnabled ? "block underline" : primary}
                href={"/account/sign-in?next=" + encodeURIComponent(next)}>Google দিয়ে সাইন ইন করুন</Link>}
              {!customer && !signIn && !valid.guestBookingEnabled && <p>এই মুহূর্তে বুকিং বন্ধ আছে।</p>}
            </div>
          ))}
      </section>
    </>
  );
}
