import { Travellers } from "./travellers";
import {
  activeBanner,
  featured,
  homeQuestions,
  homeSettings,
  inWindow,
  targetUrl,
  type Block,
} from "@/lib/homepage";
import { getCustomerSession } from "@/customer-auth";
import { SavedLink, TourLibrary } from "./library";
import { Notice } from "./notice";
import { SiteFooter } from "@/components/website/footer";
import { website } from "@/lib/website-server";
import { local, whatsApp } from "@/lib/website";
import Link from "next/link";
import { Noto_Sans_Bengali } from "next/font/google";
import {
  Globe,
  Ticket,
  Map,
  Wallet,
  TicketCheck,
  Bus,
  Camera,
  Compass,
  Heart,
  Users,
  MessageCircle,
  ArrowRight,
  Plus,
  Mail,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { englishBookings, switchLanguage } from "@/app/account/bookings/language";
import { getPublicTours } from "@/lib/catalog";
import { matchingTrips, readFilters, type Search } from "@/lib/discovery";
import { MobilePanel } from "./mobile-panel";
import { TripSearch } from "./search";
import { publicOffers } from "@/lib/offers-server";
import { TripCard } from "./trip-card";
import "./discovery.css";

export const bengali = Noto_Sans_Bengali({
  subsets: ["bengali", "latin"],
  display: "swap",
  variable: "--bengali",
});

export function SiteHeader({ en, active }: { en: boolean; active: string }) {
  const t = (bn: string, english: string) => (en ? english : bn);
  const brand = (
    <Link className="brand" href="/">
      <BrandLogo size={47} />
      UNMUKTO
    </Link>
  );
  const nav = (
    <>
      <Link href="/" aria-current={active === "/" ? "page" : undefined}>
        {t("হোম", "Home")}
      </Link>
      <Link href="/tours" aria-current={active === "/tours" ? "page" : undefined}>
        {t("ট্যুরসমূহ", "Tours")}
      </Link>
      <Link href="/about" aria-current={active === "/about" ? "page" : undefined}>
        {t("আমাদের সম্পর্কে", "About us")}
      </Link>
      <Link href="/contact" aria-current={active === "/contact" ? "page" : undefined}>
        {t("যোগাযোগ", "Contact")}
      </Link>
    </>
  );
  const bookings = (
    <Link className="btn" href="/account/bookings">
      <Ticket />
      {t("আমার বুকিং", "My bookings")}
    </Link>
  );
  return (
    <header>
      <div className="spread wrap">
        {brand}
        <nav>{nav}</nav>
        <div className="row actions">
          <form action={switchLanguage}>
            <button type="submit" lang={en ? "bn" : "en"} name="language" value={en ? "bn" : "en"}>
              <Globe />
              {t("English", "বাংলা")}
            </button>
          </form>
          <SavedLink en={en} />
          <div className="desktop">{bookings}</div>
          <MobilePanel title={t("মেনু", "Menu")} en={en} menu>
            {nav}
            {bookings}
          </MobilePanel>
        </div>
      </div>
    </header>
  );
}
export async function Discovery({
  home = false,
  params = {},
  preview,
}: {
  home?: boolean;
  params?: Search;
  preview?: { block: Block; en: boolean; index: number };
}) {
  const [en, trips, site, customer] = await Promise.all([
    preview?.en ?? englishBookings(),
    getPublicTours(),
    website(),
    preview ? null : getCustomerSession(),
  ]);
  const t = (bn: string, english: string) => (en ? english : bn);
  const results = matchingTrips(trips, readFilters(params));
  const config = homeSettings(site.publishedRows, preview?.block);
  const now = new Date().getTime();
  const visible = home ? featured(results, config.featured) : results;
  const offers = await publicOffers(visible, customer?.customerAccountId);
  const banner =
    preview?.block.area === "banner"
      ? (config.banner.items[preview.index] ?? config.banner.items[0])
      : activeBanner(config.banner.items, now);
  const { notice, sections } = config;
  const whatsapp = whatsApp(site.contact);
  const contact = site.contact.email;
  const icons = { Map, Wallet, TicketCheck, Bus, Camera, Compass, Heart, Users };
  const faq = homeQuestions(site.faq, sections.faqIds).map((q) => [
    local(q.question, en),
    local(q.answer, en),
  ]);
  return (
    <TourLibrary owner={customer?.customerAccountId} en={en}>
      <div id="top" lang={en ? "en" : "bn"} className={"discovery " + bengali.variable}>
        {home && (preview?.block.area === "notice" ? notice.enabled : inWindow(notice, now)) && (
          <Notice
            en={en}
            preview={!!preview}
            message={local(notice.message, en)}
            label={local(notice.label, en)}
            href={targetUrl(results, notice.tourId)}
            version={site.publishedRows.find((r) => r.section === "notice")?.publishedAt ?? "draft"}
          />
        )}
        <SiteHeader en={en} active={home ? "/" : "/tours"} />
        <main className={home ? "" : "wrap catalog"}>
          {!home && <h1>{t("সব ট্যুর", "All tours")}</h1>}
          <TripSearch
            banner={banner}
            bannerLink={targetUrl(results, banner.tourId)}
            trips={trips}
            home={home}
            en={en}
            params={params}
          />
          <section id="tours" className={"tour-section " + (home ? "wrap" : "")}>
            <div className="spread titleline">
              <h2>
                {home
                  ? local(sections.heading, en)
                  : t(
                      visible.length.toLocaleString("bn-BD") + "টি যাত্রা",
                      visible.length + (visible.length === 1 ? " departure" : " departures"),
                    )}
              </h2>
              <Link className="textlink" href="/tours">
                {home ? t("সব ট্যুর দেখুন", "View all tours") : t("ফিল্টার মুছুন", "Clear filters")}
                <ArrowRight />
              </Link>
            </div>
            {home && local(sections.subtitle, en) && (
              <p className="trip-subtitle">{local(sections.subtitle, en)}</p>
            )}
            {visible.length ? (
              <div className="grid">
                {visible.map((trip) => (
                  <TripCard promoted={Boolean(offers.get(trip.tourId)?.coupons.length || offers.get(trip.tourId)?.tiers.length)} trip={trip} en={en} key={trip.id} />
                ))}
              </div>
            ) : (
              <p>
                {trips.length
                  ? t(
                      "কোনো ট্যুর পাওয়া যায়নি। অন্য মাস বা বাজেট বেছে নিন।",
                      "No matching trips. Try another month or budget.",
                    )
                  : t("শীঘ্রই নতুন ট্যুরের তারিখ জানানো হবে।", "New tour dates will be announced soon.")}
              </p>
            )}
          </section>
          {home && (
            <>
              <section className="info" id="about">
                <div className="wrap grid">
                  {sections.benefits.map((benefit, i) => {
                    const Icon = icons[benefit.icon];
                    return (
                      <div className="row" key={i}>
                        <Icon />
                        <div>
                          <b>{local(benefit.title, en)}</b>
                          <p>{local(benefit.body, en)}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
              <Travellers figures={config.figures} testimonials={config.testimonials} en={en} />
              <section className="faq wrap" id="help">
                <div>
                  <h2>{t("সাধারণ প্রশ্ন", "Common questions")}</h2>
                  <div className="contact">
                    {site.contact.whatsapp && (
                      <a className="textlink" href={whatsapp}>
                        <MessageCircle />
                        {t("হোয়াটসঅ্যাপে কথা বলুন", "Chat on WhatsApp")}
                      </a>
                    )}

                    <a className="textlink" href={"mailto:" + contact}>
                      <Mail />
                      {contact}
                    </a>
                  </div>
                </div>
                <div>
                  {faq.map(([q, a], i) => (
                    <details key={i}>
                      <summary>
                        {q}
                        <Plus />
                      </summary>
                      <p>{a}</p>
                    </details>
                  ))}
                  <Link className="textlink" href="/faq">
                    {t("সব প্রশ্ন দেখুন", "View all questions")} <ArrowRight />
                  </Link>
                </div>
              </section>
            </>
          )}
        </main>
      </div>
      <SiteFooter en={en} />
    </TourLibrary>
  );
}
