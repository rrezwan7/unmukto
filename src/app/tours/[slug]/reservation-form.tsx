"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowRight, X } from "lucide-react";
import type { PassengerCounts } from "@/lib/booking-quote";

type Props = {
  departureId: number;
  roomOptionId: number;
  quoteVersion: string;
  coupon?: string;
  counts: PassengerCounts;
  lodgingHoldsEnabled: boolean;
  manualPayment: boolean;
  customer?: { name?: string | null; email?: string | null };
  en: boolean;
  draft: Record<string, string>;
  setDraft: (v: Record<string, string>) => void;
  review: ReactNode;
  onLock: (locked: boolean) => void;
};
type Receipt = { bookingNumber: string; status?: "CONFIRMED"; holdExpiresAt?: string; lodgingHeld?: boolean };

export function ReservationForm({
  departureId,
  roomOptionId,
  quoteVersion,
  coupon,
  counts,
  lodgingHoldsEnabled,
  manualPayment,
  customer,
  en,
  draft,
  setDraft,
  review,
  onLock,
}: Props) {
  const t = (bn: string, english: string) => (en ? english : bn);
  const locale = en ? "en-GB" : "bn-BD";
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const key = useRef<string | null>(null);
  const contactName = draft.name ?? customer?.name ?? "";
  const contactPhone = draft.phone ?? "";
  const contactEmail = draft.email ?? customer?.email ?? "";
  const same = draft.same !== "no";
  const groups = [
    ["ADULT", t("প্রাপ্তবয়স্ক", "Adult"), counts.adults],
    ["CHILD", t("শিশু", "Child"), counts.children],
    ["INFANT", t("২ বছরের কম", "Under 2"), counts.infants],
  ] as const;
  const passengers = groups.flatMap(([type, label, count]) =>
    Array.from({ length: count }, (_, j) => {
      const k = type + j;
      const linked = same && k === "ADULT0";
      return {
        type,
        k,
        linked,
        name: linked ? contactName : (draft[k] ?? ""),
        label: label + " " + (j + 1).toLocaleString(locale),
      };
    }),
  );
  const update = (field: string, value: string) => setDraft({ ...draft, [field]: value });
  function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (
      !contactName.trim() ||
      passengers.some((p) => !p.name.trim()) ||
      !/^\+?\d{7,15}$/.test(contactPhone.replace(/[ ()-]/g, ""))
    ) {
      setError(
        t(
          "সবার নাম এবং সঠিক মোবাইল নম্বর দিন।",
          "Enter all names and a valid phone number with 7–15 digits.",
        ),
      );
      return;
    }
    modal.current?.showModal();
  }
  async function submit() {
    if (pending) return;
    setPending(true);
    onLock(true);
    setError("");
    key.current ??= crypto.randomUUID();
    try {
      const response = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          departureId,
          roomOptionId,
          quoteVersion,
          coupon,
          reservationKey: key.current,
          mode: customer ? "customer" : undefined,
          lodgingHoldsEnabled,
          contactName,
          contactPhone,
          contactEmail,
          passengers: passengers.map(({ name, type }) => ({ name, type })),
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.bookingNumber) {
        setError(
          t(
            result.error || "আবার চেষ্টা করুন।",
            response.status === 401
              ? "Sign in again before reserving."
              : response.status === 409
                ? "Availability, pricing or room settings changed. Edit your trip and check the latest quote."
                : response.status === 400
                  ? "Check the contact and traveller details."
                  : "Reservation unavailable. Please try again.",
          ),
        );
        onLock(false);
        return;
      }
      setReceipt(result);
      if (customer && manualPayment)
        window.location.replace("/account/bookings?checkout=" + encodeURIComponent(result.bookingNumber));
    } catch {
      setError(
        t(
          "সংযোগে সমস্যা। একই তথ্য দিয়ে আবার চেষ্টা করুন।",
          "Connection interrupted. Retry with the same details.",
        ),
      );
      onLock(false);
    } finally {
      setPending(false);
      modal.current?.close();
    }
  }
  if (receipt)
    return (
      <section className="panel stack" role="status">
        <h2>
          {receipt.status === "CONFIRMED"
            ? t("বুকিং নিশ্চিত হয়েছে", "Booking confirmed")
            : receipt.lodgingHeld
              ? t("আসন ও রুম সাময়িকভাবে সংরক্ষিত", "Seats and rooms temporarily held")
              : t("আসন সাময়িকভাবে সংরক্ষিত", "Seats temporarily held")}
        </h2>
        <strong>{receipt.bookingNumber}</strong>
        {receipt.holdExpiresAt && (
          <p>
            {t("নিশ্চিতকরণ প্রয়োজন। মেয়াদ শেষ ", "Confirmation required. Hold expires ")}
            {new Date(receipt.holdExpiresAt).toLocaleString(locale, { timeZone: "Asia/Dhaka" })}{" "}
            {t("বাংলাদেশ সময়", "Dhaka time")}
          </p>
        )}
        {customer && (
          <Link
            className="primary"
            href={
              manualPayment
                ? "/account/bookings?checkout=" + encodeURIComponent(receipt.bookingNumber)
                : "/account/bookings"
            }
          >
            {t("আমার বুকিং দেখুন", "View my booking")}
          </Link>
        )}
      </section>
    );
  return (
    <form onSubmit={check}>
      <fieldset disabled={pending} className="stack">
        <section className="panel stack">
          <h2>{t("যোগাযোগের তথ্য", "Contact details")}</h2>
          <label className="field">
            {t("পুরো নাম", "Full name")}
            <input
              autoComplete="name"
              name="contactName"
              required
              maxLength={100}
              value={contactName}
              onChange={(e) => update("name", e.target.value)}
            />
          </label>
          <div className="form2">
            <label className="field">
              {t("মোবাইল নম্বর", "Phone")}
              <input
                autoComplete="tel"
                type="tel"
                name="contactPhone"
                required
                maxLength={30}
                value={contactPhone}
                onChange={(e) => update("phone", e.target.value)}
              />
            </label>
            <label className="field">
              {t("ইমেইল (ঐচ্ছিক)", "Email (optional)")}
              <input
                autoComplete="email"
                name="contactEmail"
                type="email"
                maxLength={254}
                value={contactEmail}
                onChange={(e) => update("email", e.target.value)}
              />
            </label>
          </div>
        </section>
        <section className="panel stack">
          <h2>{t("যাত্রীদের তথ্য", "Traveller details")}</h2>
          <label className="tick">
            <input
              type="checkbox"
              checked={same}
              onChange={(e) => update("same", e.target.checked ? "yes" : "no")}
            />
            {t("যোগাযোগের ব্যক্তিই প্রথম যাত্রী", "Contact person is the first traveller")}
          </label>
          {passengers.map((p) => (
            <label key={p.k} className="field">
              {p.label} · {t("পুরো নাম", "Full name")}
              <input
                required
                name={p.k}
                readOnly={p.linked}
                maxLength={100}
                value={p.name}
                onChange={(e) => update(p.k, e.target.value)}
              />
            </label>
          ))}
        </section>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="primary">
          {t("তথ্য যাচাই করুন", "Review booking")}
          <ArrowRight />
        </button>
      </fieldset>
      <dialog
        ref={modal}
        aria-label={t("বুকিং যাচাই", "Review booking")}
        onCancel={(e) => {
          if (pending) e.preventDefault();
        }}
      >
        <div className="between">
          <h2>{t("বুকিং যাচাই", "Review booking")}</h2>
          <button
            type="button"
            className="circle"
            disabled={pending}
            aria-label={t("বন্ধ করুন", "Close")}
            onClick={() => modal.current?.close()}
          >
            <X />
          </button>
        </div>
        <div className="popup">
          <div>{review}</div>
          <div className="box">
            <p>
              {contactName} · {contactPhone}
            </p>
            <p>{contactEmail}</p>
            <p>{passengers.map((p) => p.name).join(", ")}</p>
          </div>
          <small>
            {lodgingHoldsEnabled
              ? t(
                  "পরের ধাপে আসন ও রুম ১৫ মিনিটের জন্য ধরে রাখা হবে।",
                  "Seats and rooms will be held for 15 minutes.",
                )
              : t(
                  "আসন ১৫ মিনিটের জন্য ধরে রাখা হবে। রুমের অনুরোধ জমা হবে।",
                  "Seats will be held for 15 minutes. Rooms are requested separately.",
                )}
          </small>
          <button type="button" className="primary" disabled={pending} onClick={submit}>
            {pending
              ? t("অপেক্ষা করুন…", "Reserving…")
              : manualPayment
                ? t("পেমেন্টে যান", "Continue to payment")
                : t("আসন সংরক্ষণ করুন", "Reserve seats")}
          </button>
          <button type="button" disabled={pending} onClick={() => modal.current?.close()}>
            {t("সম্পাদনা", "Edit details")}
          </button>
        </div>
      </dialog>
    </form>
  );
}
