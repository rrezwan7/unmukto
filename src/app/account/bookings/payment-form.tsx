"use client";

import { useEffect, useState } from "react";
import { Copy, Timer } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { takaMinor, takaString } from "@/lib/tour-payment-rules";
import { manageBookingPayment } from "./payment-actions";

type Channel = { label: string; method: string; instructions: string };
const input = "mt-1 block w-full rounded-xl border border-[#cad2c4] bg-white px-3 py-3 text-base";


function Instructions({ text, en }: { text: string; en: boolean }) {
  const [feedback, setFeedback] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setFeedback((en ? "Copied" : "কপি হয়েছে"));
    } catch {
      setFeedback((en ? "Select the text and copy it manually" : "লেখা নির্বাচন করে কপি করুন"));
    }
  }
  return (
    <div className="rounded-xl bg-[#edf2e9] p-4">
      <p className="whitespace-pre-wrap break-words text-base">{text}</p>
      <button type="button" className="mt-2 flex min-h-11 items-center gap-2 font-semibold" onClick={copy}>
        <Copy size={16} /> {en ? "Copy instructions" : "নির্দেশনা কপি করুন"}
      </button>
      <span role="status">{feedback}</span>
    </div>
  );
}

export function PaymentForm({ english: en, bookingId, departureId, minimum, due, channels, couponHold, holdUntil, departureMs, serverNow }: {
  english: boolean;
  bookingId: number;
  departureId: number;
  minimum: string;
  due: string;
  channels: Channel[];
  couponHold?: boolean;
  holdUntil?: number;
  departureMs: number;
  serverNow: number;
}) {
  const amountLabel = (value: string) => "৳" + Number(value).toLocaleString(en ? "en-BD" : "bn-BD", { maximumFractionDigits: 2 });
  const [now, setNow] = useState(serverNow);
  const [method, setMethod] = useState(channels[0]?.method);
  const [choice, setChoice] = useState(minimum === due ? "full" : "deposit");
  const [custom, setCustom] = useState("");
  useEffect(() => {
    // Anchor the countdown to the server clock even when the device clock is wrong.
    const started = Date.now();
    const tick = () => setNow(serverNow + Math.max(0, Date.now() - started));
    const timer = window.setInterval(tick, 1000);
    window.addEventListener("pageshow", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pageshow", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [serverNow]);

  const seconds = holdUntil ? Math.max(0, Math.ceil((holdUntil - now) / 1000)) : null;
  const expired = seconds === 0;
  const channel = channels.find(c => c.method === method);
  const amount = choice === "deposit" ? minimum : choice === "full" ? due : custom;
  const minor = takaMinor(amount);
  const balance = takaMinor(due)!;
  const valid = minor !== null && minor >= takaMinor(minimum)! && minor <= balance;
  if (now >= departureMs) return <p>{en ? "Departure has passed. Do not send money." : "যাত্রা শুরু হয়েছে। নতুন করে টাকা পাঠাবেন না।"}</p>;
  if (!channel) return <p>{en ? "Payment instructions unavailable." : "পেমেন্টের তথ্য পাওয়া যাচ্ছে না।"}</p>;

  return (
    <div className="space-y-4 pt-2 [&_input]:accent-[#11644f] [&_fieldset]:min-w-0 [&_button[type=submit]]:w-full [&_button[type=submit]]:rounded-xl [&_button[type=submit]]:bg-[#254f3e] [&_button[type=submit]]:py-3 [&_button[type=submit]]:text-base [&_button[type=submit]]:text-white">
      {expired ? (
        <p role="alert" className="rounded-xl bg-amber-50 p-4 font-semibold text-amber-950">
          {couponHold ? (en ? "Coupon hold expired. Do not send money. Report an earlier transfer here for a return, or reserve again." : "কুপনের সময় শেষ। টাকা পাঠাবেন না। আগে পাঠানো টাকা ফেরতের জন্য তথ্য দিন অথবা আবার বুকিং করুন।") : en ? "Hold expired. Do not send money. Report only a transfer already made. Availability will be checked again." : "সংরক্ষণের সময় শেষ। নতুন করে টাকা পাঠাবেন না। আগে পাঠিয়ে থাকলে যাচাইয়ের জন্য তথ্য দিন। আসন ও রুমের প্রাপ্যতা আবার যাচাই করা হবে।"}
        </p>
      ) : seconds !== null && (
        <div className="sticky top-2 z-10 flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-amber-950">
          <Timer size={18} /> {en ? "Hold expires in" : "সংরক্ষণের সময় বাকি"}
          <strong role="timer" className="ml-auto text-lg tabular-nums" dir="ltr">
            {[Math.floor(seconds / 60), seconds % 60].map(n => n.toLocaleString(en ? "en-BD" : "bn-BD", { minimumIntegerDigits: 2 })).join(":")}
          </strong>
        </div>
      )}
      <ActionForm action={manageBookingPayment.bind(null, departureId, bookingId, "submit")} submit={(en ? "Submit for verification" : "যাচাইয়ের জন্য জমা দিন")+(valid?" · "+amountLabel(amount):"")}>
        <fieldset className="grid grid-cols-2 gap-2 [&>p]:col-span-full">
          <legend className="mb-2 text-base font-semibold">{expired ? (en ? "Amount already sent" : "আগে পাঠানো টাকার পরিমাণ") : (en ? "Payment amount" : "পেমেন্টের পরিমাণ")}</legend>
          {minimum !== due && [
            ["deposit", (en ? "Deposit" : "ন্যূনতম জমা"), minimum], ["full", (en ? "Full fare" : "পুরো ভাড়া"), due], ["custom", (en ? "Custom amount" : "অন্য পরিমাণ"), ""],
          ].map(([value, label, price]) => (
            <label key={value} className="flex min-h-12 cursor-pointer flex-wrap items-center gap-2 rounded-xl border border-[#cad2c4] p-3 has-checked:border-[#254f3e] has-checked:bg-[#edf2e9] last-of-type:odd:col-span-full">
              <input type="radio" name="choice" value={value} checked={choice === value} onChange={() => setChoice(value)} />
              {label}<strong className="ml-auto">{price && amountLabel(price)}</strong>
            </label>
          ))}
          {choice === "custom" ? (
            <label className="col-span-full block">{en ? "Amount (BDT)" : "পরিমাণ (টাকা)"}
              <input className={input} name="amount" type="number" inputMode="decimal" min={minimum} max={due} step="0.01"
                value={custom} onChange={e => setCustom(e.target.value)} required />
            </label>
          ) : (
            <>
              <input type="hidden" name="amount" value={amount} />
              {minimum === due && <strong className="block text-xl">{amountLabel(due)}</strong>}
            </>
          )}
          {!valid && <p>{en ? `Enter ${amountLabel(minimum)} to ${amountLabel(due)}.` : `${amountLabel(minimum)} থেকে ${amountLabel(due)} পর্যন্ত দেওয়া যাবে।`}</p>}
          {valid && balance > minor && <p>{en ? `After verification, pay the remaining ${amountLabel(takaString(balance - minor))} before departure.` : `যাচাই হলে বাকি থাকবে ${amountLabel(takaString(balance - minor))}। বাকি টাকা যাত্রার আগে দিন।`}</p>}
        </fieldset>
        <fieldset className="grid grid-cols-2 gap-2 pt-2">
          <legend className="pt-3 text-base font-semibold">{en ? "Payment method" : "পেমেন্ট মাধ্যম"}</legend>
          {channels.map(c => (
            <label key={c.method} className="flex min-h-12 items-center gap-2 rounded-xl border border-[#cad2c4] px-3 has-checked:border-[#254f3e] has-checked:bg-[#edf2e9]">
              <input type="radio" name="method" value={c.method} checked={method === c.method} onChange={() => setMethod(c.method)} />
              {c.label}
            </label>
          ))}
        </fieldset>
        {!expired && <Instructions en={en} key={method} text={channel.instructions} />}
        <label className="block pt-2">{en ? "Transaction ID" : "ট্রানজ্যাকশন আইডি"}
          <input className={input} name="reference" placeholder={en?"Enter the transfer reference":"লেনদেনের রেফারেন্স দিন"} maxLength={120} autoComplete="off" required />
        </label>
        <p className="py-2">{expired ? (en ? "Only report money already sent." : "শুধু আগে পাঠানো পেমেন্টের তথ্য দিন।") : (en ? "Submit after sending the money." : "টাকা পাঠানোর পর তথ্য জমা দিন।")} {en ? "Our team will verify your payment." : "উন্মুক্ত দল পেমেন্ট যাচাই করবে।"}</p>
      </ActionForm>
    </div>
  );
}
