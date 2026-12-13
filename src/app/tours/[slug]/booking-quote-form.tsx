"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { BookingQuote, PassengerCounts } from "@/lib/booking-quote";
import { ReservationForm } from "./reservation-form";

type QuoteResponse = { quote: BookingQuote; quoteVersion: string; guestBookingEnabled: boolean; lodgingHoldsEnabled?: boolean;
  manualPaymentSetupRequired?: boolean;
  paymentTerms?: { deposit: string; cancellationDays: number; refundPercent: number } } | { error: string };
type SubmittedParty = PassengerCounts & { roomOptionId: number };

const banglaNumber = new Intl.NumberFormat("bn-BD");
const banglaFraction = new Intl.NumberFormat("bn-BD", { minimumIntegerDigits: 2 });
const inputClass = "mt-1 w-full rounded-lg border border-[#cad2c4] bg-white px-2 py-2 text-base text-[#193d32]";
const passengerFields = [
  { name: "adults", label: "প্রাপ্তবয়স্ক", minimum: 1 },
  { name: "children", label: "শিশু", minimum: 0 },
  { name: "infants", label: "২ বছরের কম", minimum: 0 },
];

function money(amount: string) {
  const [taka, poisha] = amount.split(".");
  const fraction = poisha === "00" ? "" : `.${banglaFraction.format(Number(poisha))}`;
  return `৳${banglaNumber.format(BigInt(taka))}${fraction}`;
}

export function BookingQuoteForm({
  departureId,
  rooms,
  customer,
  signInHref,
  openInitially = false,
}: {
  departureId: number;
  rooms: { id: number; label: string }[];
  customer?: { name?: string | null; email?: string | null };
  signInHref?: string;
  openInitially?: boolean;
}) {
  const [result, setResult] = useState<(QuoteResponse & { party: SubmittedParty }) | { error: string } | null>(null);
  const [pending, setPending] = useState(false);

  async function requestQuote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    setPending(true);
    setResult(null);

    try {
      const party = {
        roomOptionId: Number(form.get("roomOptionId")),
        adults: Number(form.get("adults")),
        children: Number(form.get("children")),
        infants: Number(form.get("infants")),
      };
      const response = await fetch("/api/booking-quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ departureId, ...party }),
      });
      const quoteResponse = await response.json() as QuoteResponse;
      setResult({ ...quoteResponse, party });
    } catch {
      setResult({ error: "এখন ভাড়া হিসাব করা যাচ্ছে না। কিছুক্ষণ পর আবার চেষ্টা করুন।" });
    } finally {
      setPending(false);
    }
  }

  const quoted = result && "quote" in result ? result : null;
  const quote = quoted?.quote;

  return (
    <details open={openInitially || undefined} className="mt-4 border-t border-[#cad2c4] pt-3">
      <summary className="cursor-pointer text-sm font-semibold text-[#193d32]">
        দলের ভাড়া হিসাব করুন
      </summary>
      <form onSubmit={requestQuote} onChange={() => setResult(null)} className="mt-3 text-xs">
        <fieldset disabled={pending} className="space-y-3 disabled:opacity-70">
          <div className="grid grid-cols-2 gap-2 min-[375px]:grid-cols-3">
            {passengerFields.map(({ name, label, minimum }) => (
              <label key={name} className="min-w-0">
                {label}
                <input name={name} type="number" min={minimum} step="1" defaultValue={minimum} required className={inputClass} />
              </label>
            ))}
          </div>
          <label className="block">
            রুমের ধরন
            <select name="roomOptionId" className={inputClass} required defaultValue={rooms.length === 1 ? rooms[0].id : ""}>
              <option value="" disabled>রুম বেছে নিন</option>
              {rooms.map((room) => <option key={room.id} value={room.id}>{room.label}</option>)}
            </select>
          </label>
          <button type="submit" className="w-full rounded-lg bg-[#254f3e] px-3 py-2.5 text-sm font-semibold text-white hover:bg-[#193d32]">
            {pending ? "ভাড়া হিসাব হচ্ছে…" : "মোট ভাড়া দেখুন"}
          </button>
        </fieldset>
      </form>
      <div aria-live="polite" aria-atomic="true">
        {result && "error" in result && <p className="mt-3 text-xs text-red-800">{result.error}</p>}
        {quote && (
          <div className="mt-3 rounded-lg bg-[#e9ecdf] p-3 text-xs">
            <dl className="space-y-1.5">
              <div className="flex justify-between gap-2"><dt>প্রাপ্তবয়স্কদের ভাড়া</dt><dd>{money(quote.adultSubtotal)}</dd></div>
              <div className="flex justify-between gap-2"><dt>শিশুদের ভাড়া</dt><dd>{money(quote.childSubtotal)}</dd></div>
              <div className="flex justify-between gap-2"><dt>রুম সারচার্জ</dt><dd>{money(quote.roomSurcharge)}</dd></div>
              <div className="flex justify-between gap-2 border-t border-[#cad2c4] pt-1.5 font-bold"><dt>মোট ভাড়া</dt><dd>{money(quote.total)}</dd></div>
              <div className="flex justify-between gap-2"><dt>প্রয়োজনীয় আসন</dt><dd>{banglaNumber.format(quote.seatsRequired)}টি</dd></div>
            </dl>
            {quoted.paymentTerms && (
              <div className="mt-2 space-y-1 border-t border-[#cad2c4] pt-2">
                <p>বুকিংয়ের ন্যূনতম জমা {money(quoted.paymentTerms.deposit)}। পুরো ভাড়াও পরিশোধ করতে পারবেন।</p>
                <p>যাত্রার অন্তত {banglaNumber.format(quoted.paymentTerms.cancellationDays)} দিন আগে বাতিল করলে যাচাই করা পেমেন্টের {banglaNumber.format(quoted.paymentTerms.refundPercent)}% ফেরত দেওয়া হবে।</p>
              </div>
            )}
            {quoted.manualPaymentSetupRequired && <p className="mt-2">এই ট্যুরের পেমেন্টের তথ্য এখনও প্রস্তুত হয়নি।</p>}
            {!quoted.manualPaymentSetupRequired && (customer || quoted.guestBookingEnabled) && (
              <ReservationForm
                departureId={departureId}
                roomOptionId={quoted.party.roomOptionId}
                quoteVersion={quoted.quoteVersion}
                counts={quoted.party}
                lodgingHoldsEnabled={quoted.lodgingHoldsEnabled ?? false}
                manualPayment={Boolean(quoted.paymentTerms)}
                customer={customer}
              />
            )}
            {!quoted.manualPaymentSetupRequired && !customer && !quoted.guestBookingEnabled && (
              <p className="mt-2 text-[#526558]">এই মুহূর্তে অতিথি হিসেবে আসন সংরক্ষণ বন্ধ আছে।</p>
            )}
            {!quoted.manualPaymentSetupRequired && !customer && signInHref && (
              <Link className="mt-2 inline-block font-semibold underline underline-offset-4" href={signInHref}>
                আসন সংরক্ষণের জন্য সাইন ইন করুন
              </Link>
            )}
          </div>
        )}
      </div>
    </details>
  );
}
