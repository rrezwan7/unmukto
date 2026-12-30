"use client";
import Link from "next/link";
import { useActionState } from "react";
import { joinWait } from "@/app/waitlist-actions";
import { LoaderCircle } from "lucide-react";

export function WaitForm({
  id,
  en,
  capacity,
  customer,
}: {
  id: number;
  en: boolean;
  capacity: number;
  customer: { name?: string | null; email?: string | null };
}) {
  const [state, submit, busy] = useActionState(joinWait.bind(null, id, en), {});
  return (
    <details className="mt-3">
      <summary className="primary wide cursor-pointer">
        {en ? "Join waitlist" : "অপেক্ষার তালিকায় যোগ দিন"}
      </summary>
      {state.message ? (
        <p className="py-3" role="status">
          {state.message}
        </p>
      ) : (
        <form className="mt-3 space-y-3" action={submit}>
          <label className="field">
            {en ? "Name" : "নাম"}
            <input
              required
              name="name"
              autoComplete="name"
              maxLength={90}
              defaultValue={customer.name ?? ""}
            />
          </label>
          <label className="field">
            {en ? "Mobile number" : "মোবাইল নম্বর"}
            <input
              required
              name="phone"
              type="tel"
              autoComplete="tel"
              maxLength={20}
              placeholder="017XXXXXXXX"
            />
          </label>
          <label className="field">
            {en ? "Seats needed" : "আসন সংখ্যা"}
            <select name="seats">
              {Array.from({ length: Math.min(capacity, 20) }, (_, i) => (
                <option key={i} value={i + 1}>
                  {(i + 1).toLocaleString(en ? "en" : "bn")}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            {en ? "Email (optional)" : "ইমেইল (ঐচ্ছিক)"}
            <input
              type="email"
              name="email"
              autoComplete="email"
              maxLength={160}
              defaultValue={customer.email ?? ""}
            />
          </label>
          {state.error && (
            <p className="warn" role="alert">
              {state.error}
            </p>
          )}
          <button disabled={busy} className="primary wide">
            {busy && <LoaderCircle className="animate-spin" />}
            {en ? "Submit request" : "অনুরোধ পাঠান"}
          </button>
        </form>
      )}
      <Link className="link mt-3" href="/account/bookings#waitlist">
        {en ? "View My Trips" : "আমার ভ্রমণ দেখুন"} →
      </Link>
    </details>
  );
}
