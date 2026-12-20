"use client";
import { useState } from "react";
import { ChevronDown, TicketPercent } from "lucide-react";
import type { PublicOffers } from "@/lib/discounts";
type Props = { en: boolean; apply: (code: string) => void; coupon: string };

export function CouponField({ en, apply, coupon, groupWins }: Props & { groupWins: boolean }) {
  if (coupon)
    return (
      <div className="rounded-xl bg-emerald-50 p-3 text-sm">
        <div className="between">
          <b className="min-w-0 break-all">{coupon}</b>
          <button className="link" type="button" onClick={() => apply("")}>
            {en ? "Remove" : "সরান"}
          </button>
        </div>
        {groupWins && (
          <p>
            {en
              ? "Your group saving matches or beats this coupon. The code stays unused."
              : "গ্রুপ ছাড় সমান বা বেশি হওয়ায় কুপনটি ব্যবহার করা হয়নি।"}
          </p>
        )}
      </div>
    );
  return (
    <details>
      <summary className="row link">
        <TicketPercent />
        {en ? "Apply coupon" : "কুপন যোগ করুন"}
        <ChevronDown />
      </summary>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          apply(String(new FormData(e.currentTarget).get("code")).trim().toUpperCase());
        }}
      >
        <input
          className="min-w-0 flex-1 rounded-lg border p-2 uppercase"
          aria-label={en ? "Coupon code" : "কুপন কোড"}
          name="code"
          placeholder={en ? "Coupon code" : "কুপন কোড"}
          maxLength={30}
          required
        />
        <button className="primary">{en ? "Apply" : "যোগ করুন"}</button>
      </form>
    </details>
  );
}

export function Offers({ en, apply, coupon, offers: { coupons, tiers } }: Props & { offers: PublicOffers }) {
  const [copy, setCopy] = useState("");
  const locale = en ? "en-GB" : "bn-BD";
  const n = (v: number) => v.toLocaleString(locale);
  if (!coupons.length && !tiers.length) return null;
  return (
    <section className="mb-6 space-y-3 rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
      <h2 className="row">
        <TicketPercent />
        {en ? "Special offers" : "বিশেষ ছাড়"}
      </h2>
      {coupons.map((c) => {
        const saving = c.kind === "percent" ? n(c.value) + "%" : "৳" + n(c.value);
        return (
          <div
            key={c.code}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-3"
          >
            <div className="text-sm">
              <b>
                {saving}
                {en ? " off" : " ছাড়"}
              </b>
              {c.cap && (en ? " up to ৳" : " সর্বোচ্চ ৳") + n(c.cap)}
              {c.minimum && (
                <div>
                  {en ? "Minimum booking ৳" : "ন্যূনতম বুকিং ৳"}
                  {n(c.minimum)}
                </div>
              )}
              {c.end && (
                <div>
                  {en ? "Through " : "শেষ দিন "}
                  {new Date(c.end).toLocaleDateString(locale, {
                    dateStyle: "medium",
                    timeZone: "Asia/Dhaka",
                  })}
                </div>
              )}
            </div>
            <div className="min-w-0 space-x-3 text-sm">
              <button
                type="button"
                className="max-w-full break-all rounded-lg border border-dashed border-emerald-700 px-2 py-1"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(c.code);
                    setCopy(c.code);
                  } catch {
                    setCopy("!");
                  }
                }}
              >
                {c.code} · {copy === c.code ? (en ? "Copied" : "কপি হয়েছে") : en ? "Copy" : "কপি"}
              </button>
              <button type="button" className="link" onClick={() => apply(c.code)}>
                {coupon === c.code ? (en ? "Selected" : "নির্বাচিত") : en ? "Apply" : "যোগ করুন"}
              </button>
            </div>
          </div>
        );
      })}
      {copy === "!" && (
        <p role="status">{en ? "Select the code to copy manually." : "কোডটি নিজে কপি করুন।"}</p>
      )}
      {tiers.map((t) => (
        <div className="text-sm font-semibold" key={t.adults}>
          {n(t.adults)}
          {en ? "+ adults · Save ৳" : "+ প্রাপ্তবয়স্ক · জনপ্রতি ৳"}
          {n(t.amount)}
          {en ? " per adult" : " ছাড়"}
        </div>
      ))}
      <small>
        {en
          ? "Only the best offer applies. Room charges are excluded."
          : "যাত্রীর ভাড়ায় শুধু সেরা ছাড়টি প্রযোজ্য। রুমের ভাড়ায় ছাড় নেই।"}
      </small>
    </section>
  );
}
