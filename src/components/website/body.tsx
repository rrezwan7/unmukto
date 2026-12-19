"use client";
import { SocialLinks } from "./social-links";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, MessageCircle, Mail, Phone, Search, Plus, Ticket, BookOpen } from "lucide-react";
import {
  categories,
  local,
  titles,
  whatsApp,
  type Contact,
  type Content,
  type Question,
  type Section,
} from "@/lib/website";

const button =
  "inline-flex justify-center items-center gap-2 rounded-xl bg-[#12614e] text-white px-5 min-h-12 py-3 font-semibold hover:bg-[#0c4739]";
const card = "rounded-2xl border border-[#dce5dd] bg-white p-5 sm:p-7 shadow-sm";
function Questions({ en, items }: { en: boolean; items: Question[] }) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState(-1);
  const t = (english: string, bn: string) => (en ? english : bn);
  const match = query.trim().normalize().toLowerCase();
  const list = items.filter(
    (q) =>
      !q.hidden &&
      (group < 0 || q.category === group) &&
      [local(q.question, en), local(q.answer, en)].join(" ").normalize().toLowerCase().includes(match),
  );
  return (
    <>
      <label className="my-5 flex items-center gap-3 rounded-xl border border-[#c4d6cd] bg-white px-4 focus-within:ring-2 ring-emerald-700">
        <Search size={19} />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("Search questions and answers", "প্রশ্ন ও উত্তর খুঁজুন")}
          aria-label={t("Search questions", "প্রশ্ন খুঁজুন")}
          className="min-w-0 flex-1 py-4 outline-none"
        />
      </label>
      <div className="flex flex-wrap gap-2 mb-6">
        {[t("All", "সব"), ...categories.map((c) => c[Number(en)])].map((name, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={group === i - 1}
            onClick={() => setGroup(i - 1)}
            className="cursor-pointer px-3.5 py-2 rounded-full text-sm border border-[#d3ded6] aria-pressed:bg-[#123e33] aria-pressed:text-white"
          >
            {name}
          </button>
        ))}
      </div>
      <div className="divide-y divide-[#e1e7e2] rounded-2xl bg-white border border-[#dce5dd] px-5">
        {list.map((q, i) => (
          <details key={i + local(q.question, en)} className="group">
            <summary className="flex cursor-pointer items-center justify-between gap-3 py-5 font-semibold">
              {local(q.question, en)}
              <Plus size={19} className="group-open:rotate-45 shrink-0" />
            </summary>
            <p className="whitespace-pre-line pb-5 leading-7 text-[#506760]">{local(q.answer, en)}</p>
          </details>
        ))}
        {!list.length && (
          <p role="status" className="py-6">
            {t("No matching answers.", "কোনো উত্তর পাওয়া যায়নি।")}{" "}
            <button
              type="button"
              className="underline"
              onClick={() => {
                setGroup(-1);
                setQuery("");
              }}
            >
              {t("Clear filters", "ফিল্টার মুছুন")}
            </button>
          </p>
        )}
      </div>
    </>
  );
}

export function WebsiteBody({
  section,
  value,
  contact,
  en,
  date,
}: {
  section: Section;
  value: Content;
  contact: Contact;
  en: boolean;
  date?: string | null;
}) {
  const t = (english: string, bn: string) => (en ? english : bn);
  const heading = titles[section][Number(en)];
  const title = "text-3xl sm:text-4xl font-bold tracking-tight leading-tight";
  const chat = whatsApp(
    contact,
    t("Hello Unmukto, I have a question about a tour.", "আসসালামু আলাইকুম, একটি ট্যুর সম্পর্কে জানতে চাই।"),
  );
  const whatsapp = contact.whatsapp && (
    <a className={button} href={chat} target="_blank" rel="noopener noreferrer">
      <MessageCircle size={19} />
      {t("Chat on WhatsApp", "হোয়াটসঅ্যাপে কথা বলুন")}
    </a>
  );
  if (section === "contact")
    return (
      <div className="space-y-6 wrap-anywhere">
        <h1 className={title}>{t("Contact us", "যোগাযোগ করুন")}</h1>
        <div className="grid sm:grid-cols-2 gap-4">
          <section className="bg-[#e5f1e9] rounded-2xl p-6 sm:p-8">
            <h2 className="text-xl font-bold">{t("Planning a trip?", "ভ্রমণের পরিকল্পনা করছেন?")}</h2>
            <p className="mt-2 mb-6 text-[#446054]">
              {t(
                "Tell us your destination and preferred date. For an existing reservation, include your booking number.",
                "কোথায় আর কবে যেতে চান জানান। বুকিং করা থাকলে বুকিং নম্বর দিন।",
              )}
            </p>
            {whatsapp}
          </section>
          <section className={card + " grid gap-5"}>
            <a className="flex gap-3 items-center" href={"tel:" + contact.phone}>
              <Phone size={20} className="shrink-0" />
              <span>
                <small className="block text-[#526558]">{t("Call us", "ফোন করুন")}</small>
                <b>{contact.phone}</b>
              </span>
            </a>
            <a className="flex gap-3 items-center border-t pt-4" href={"mailto:" + contact.email}>
              <Mail size={20} className="shrink-0" />
              <span>
                <small className="block text-[#526558]">{t("Email us", "ইমেইল করুন")}</small>
                <b className="text-sm sm:text-base">{contact.email}</b>
              </span>
            </a>
          </section>
        </div>
        <SocialLinks contact={contact} en={en} />
        <div className="flex gap-5 flex-wrap font-semibold">
          <Link className="inline-flex gap-2 items-center" href="/account/bookings">
            <Ticket size={18} />
            {t("My bookings", "আমার বুকিং")} →
          </Link>
          <Link className="inline-flex gap-2 items-center" href="/faq">
            <BookOpen size={18} />
            {t("Help centre", "সহায়তা কেন্দ্র")} →
          </Link>
        </div>
      </div>
    );
  if (section === "faq" && Array.isArray(value))
    return (
      <div className="max-w-3xl mx-auto wrap-anywhere">
        <h1 className={title}>{heading}</h1>
        <Questions en={en} items={value} />
        <div className="mt-7 rounded-2xl bg-[#e5f1e9] p-5 flex items-center justify-between gap-4 flex-wrap">
          <b>{t("Still need help?", "আরও সহায়তা দরকার?")}</b>
          {whatsapp}
        </div>
      </div>
    );
  if (!("bn" in value)) return null;
  const about = section === "about";
  return (
    <article className="wrap-anywhere">
      {about ? (
        <div className="relative overflow-hidden rounded-3xl bg-[#123e33] px-6 py-12 sm:py-20 sm:px-12 text-white">
          <div
            className="absolute inset-0 bg-[length:auto_190%] sm:bg-[length:100%_auto] bg-[position:center_8%] bg-no-repeat"
            style={{ backgroundImage: "url(/images/bangladesh.jpg)" }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#092f27]/90 to-transparent" />
          <div className="relative">
            <p className="font-medium mb-2">{heading}</p>
            <h1 className={title}>{t("Open roads, new stories.", "খোলা পথে, নতুন গল্পে।")}</h1>
          </div>
        </div>
      ) : null}
      <div className="max-w-2xl mx-auto">
        {!about && (
          <>
            <h1 className={title}>{heading}</h1>
            <p className="text-sm text-[#526558] mt-3">
              {date
                ? t("Last updated · ", "সর্বশেষ হালনাগাদ · ") +
                  new Date(date).toLocaleDateString(en ? "en-GB" : "bn-BD", {
                    dateStyle: "long",
                    timeZone: "Asia/Dhaka",
                  })
                : t("Draft for review", "পর্যালোচনার জন্য খসড়া")}
            </p>
          </>
        )}
        {local(value, en)
          .split(/\n/)
          .map((line, i) =>
            line.startsWith("## ") ? (
              <h2 className="text-xl font-bold mt-8" key={i}>
                {line.slice(3)}
              </h2>
            ) : line.trim() ? (
              <p
                key={i}
                className={"leading-8 text-[#3e574d] " + (about && i === 0 ? "text-lg mt-8" : "mt-3")}
              >
                {line}
              </p>
            ) : null,
          )}
        <div className="mt-8 flex flex-wrap gap-5 items-center">
          <Link className={button} href={about ? "/tours" : "/account/bookings"}>
            {about ? t("Explore upcoming tours", "আসন্ন ট্যুর দেখুন") : t("My bookings", "আমার বুকিং")}
            <ArrowRight size={18} />
          </Link>
          <Link className="font-semibold underline underline-offset-4" href="/contact">
            {t("Contact us", "যোগাযোগ করুন")}
          </Link>
        </div>
      </div>
    </article>
  );
}
