import type { CSSProperties } from "react";
import Link from "next/link";
import { local } from "@/lib/website";
import { delivery } from "@/lib/tour-photos";
import { defaults, type Banner } from "@/lib/homepage";
import { MapPin, CalendarDays, Search, Wallet } from "lucide-react";
import type { Search as Params, Trip } from "@/lib/discovery";
import { readFilters, tourName } from "@/lib/discovery";
import { MobilePanel } from "./mobile-panel";

export function TripSearch({
  banner,
  bannerLink,
  trips,
  en,
  params,
  home,
}: {
  banner: Banner;
  bannerLink: string;
  trips: Trip[];
  en: boolean;
  params: Params;
  home: boolean;
}) {
  const t = (bn: string, english: string) => (en ? english : bn);
  const f = readFilters(params);
  const months = [...new Set(trips.map((d) => d.date.slice(0, 7)).concat(f.month || []))].sort();
  const destinations = [...new Set(trips.flatMap((d) => [tourName(d.title, en), ...d.stops]))].sort();
  const monthFormat = new Intl.DateTimeFormat(en ? "en-GB" : "bn-BD", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  });
  const title = t("ট্যুর খুঁজুন", "Find tours");
  function fields(id: string) {
    return (
      <>
        <div className="field">
          <MapPin />
          <label>
            <small>{t("কোথায় যাবেন?", "Destination")}</small>
            <input
              name="q"
              type="search"
              maxLength={100}
              list={id}
              placeholder={t("সব গন্তব্য", "Anywhere")}
              defaultValue={f.q}
            />
            <datalist id={id}>
              {destinations.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </label>
        </div>
        <div className="field">
          <CalendarDays />
          <label>
            <small>{t("কখন যাবেন?", "When")}</small>
            <select name="month" defaultValue={f.month}>
              <option value="">{t("যেকোনো মাস", "Any month")}</option>
              {months.map((m) => (
                <option key={m} value={m}>
                  {monthFormat.format(new Date(m + "-01"))}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="field">
          <Wallet />
          <label>
            <small>{t("জনপ্রতি বাজেট", "Budget per person")}</small>
            <select name="budget" defaultValue={f.budget}>
              <option value="">{t("যেকোনো বাজেট", "Any budget")}</option>
              <option value="low">{t("৳৪,০০০ পর্যন্ত", "Up to ৳4,000")}</option>
              <option value="mid">{t("৳৪,০০১ – ৳৫,০০০", "৳4,001 – ৳5,000")}</option>
              <option value="high">{t("৳৫,০০০ এর বেশি", "Over ৳5,000")}</option>
            </select>
          </label>
        </div>
        <button className="btn" type="submit">
          <Search />
          {title}
        </button>
      </>
    );
  }
  if (home) {
    const desktop = banner.desktop,
      mobile = banner.mobile;
    const button = local(banner.label, en);
    const original = defaults.banner.items[0];
    const custom =
      button ||
      desktop.url ||
      mobile.url ||
      local(banner.headline, en) !== local(original.headline, en) ||
      local(banner.description, en) !== local(original.description, en);
    return (
      <>
        <section
          className={"hero" + (custom ? " managed" : "")}
          style={
            {
              "--shade": banner.overlay / 100,
              "--desktop": desktop.position,
              "--mobile": mobile.position,
            } as CSSProperties
          }
        >
          {(desktop.url || mobile.url) && (
            <picture className={desktop.url ? "banner-image" : "banner-image only-mobile"}>
              {mobile.url && <source media="(max-width:840px)" srcSet={delivery(mobile.url, 960)} />}
              {/* A picture element lets the browser request just the matching art direction. */}
              <img src={delivery(desktop.url || mobile.url, 1920)} fetchPriority="high" alt="" />
            </picture>
          )}
          <div className="shade" />
          <div className="wrap">
            <div className="kicker">
              {t("উন্মুক্তর সাথে বাংলাদেশ দেখুন", "Explore Bangladesh with Unmukto")}
            </div>
            <h1>{local(banner.headline, en)}</h1>
            <p>{local(banner.description, en)}</p>
            {button && (
              <Link className="btn hero-link" href={bannerLink}>
                {button} →
              </Link>
            )}
            {local(banner.place, en) && (
              <span className="place row">
                <MapPin />
                {local(banner.place, en)}
              </span>
            )}
            <MobilePanel title={title} en={en}>
              <form action="/tours">{fields("places-mobile")}</form>
            </MobilePanel>
          </div>
        </section>
        <form action="/tours" className="search wrap">
          {fields("places")}
        </form>
      </>
    );
  }
  return (
    <form action="/tours" key={JSON.stringify(f)}>
      <div className="search">{fields("places")}</div>
      <div className="extras">
        <label>
          {t("সময়কাল", "Duration")}
          <select name="duration" defaultValue={f.duration}>
            <option value="">{t("যেকোনো সময়কাল", "Any duration")}</option>
            {["১ দিন", "২ দিন", "৩ দিন", "৪ দিন বা বেশি"].map((d, j) => (
              <option value={j + 1} key={d}>
                {t(d, ["1 day", "2 days", "3 days", "4+ days"][j])}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("সাজান", "Sort by")}
          <select name="sort" defaultValue={f.sort}>
            <option value="date">{t("যাত্রার তারিখ", "Earliest date")}</option>
            <option value="fare">{t("কম খরচ আগে", "Lowest fare")}</option>
          </select>
        </label>
        <button className="textlink" type="submit">
          {t("প্রয়োগ করুন", "Apply")}
        </button>
      </div>
    </form>
  );
}
