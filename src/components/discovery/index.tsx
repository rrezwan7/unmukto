import { SiteFooter } from "@/components/website/footer";
import { website } from "@/lib/website-server";
import { local, whatsApp } from "@/lib/website";
import Link from "next/link";
import { Noto_Sans_Bengali } from "next/font/google";
import { Globe, Ticket, Map, Wallet, TicketCheck, MessageCircle, ArrowRight, Plus, Mail } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { englishBookings, switchLanguage } from "@/app/account/bookings/language";
import { getPublicTours } from "@/lib/catalog";
import { matchingTrips, upcoming, readFilters, type Search } from "@/lib/discovery";
import { MobilePanel } from "./mobile-panel";
import { TripSearch } from "./search";
import { TripCard } from "./trip-card";
import "./discovery.css";

const bengali = Noto_Sans_Bengali({ subsets: ["bengali", "latin"], display: "swap", variable: "--bengali" });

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
export async function Discovery({ home = false, params = {} }: { home?: boolean; params?: Search }) {
  const [en, trips] = await Promise.all([englishBookings(), getPublicTours()]);
  const t = (bn: string, english: string) => (en ? english : bn);
  const results = matchingTrips(trips, readFilters(params));
  const visible = home ? upcoming(results) : results;
  const { contact: info, faq: questions } = await website();
  const whatsapp = whatsApp(info);
  const contact = info.email;
  const benefits = [
    [
      Map,
      t("গোছানো ভ্রমণসূচি", "Planned itineraries"),
      t("প্রতিদিন কোথায় যাবেন, আগেই দেখে নিন।", "See each day’s stops before booking."),
    ],
    [
      Wallet,
      t("সহজ বুকিং", "Flexible deposits"),
      t("অগ্রিম দিয়ে বুক করুন, বাকি টাকা পরে দিন।", "Reserve with a deposit and pay the rest later."),
    ],
    [
      TicketCheck,
      t("ডিজিটাল ভাউচার", "Digital vouchers"),
      t("বুকিং নিশ্চিত হলে ভাউচার ডাউনলোড করুন।", "Download a voucher once your trip is confirmed."),
    ],
  ] as const;
  const faq = questions.slice(0, 3).map((q) => [local(q.question, en), local(q.answer, en)]);
  return (
    <>
      <div id="top" lang={en ? "en" : "bn"} className={"discovery " + bengali.variable}>
        <SiteHeader en={en} active={home ? "/" : "/tours"} />
        <main className={home ? "" : "wrap catalog"}>
          {!home && <h1>{t("সব ট্যুর", "All tours")}</h1>}
          <TripSearch trips={trips} home={home} en={en} params={params} />
          <section id="tours" className={"tour-section " + (home ? "wrap" : "")}>
            <div className="spread titleline">
              <h2>
                {home
                  ? t("আসন্ন ট্যুর", "Upcoming tours")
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
            {visible.length ? (
              <div className="grid">
                {visible.map((trip) => (
                  <TripCard trip={trip} en={en} key={trip.id} />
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
                  {benefits.map(([Icon, title, body]) => (
                    <div className="row" key={title}>
                      <Icon />
                      <div>
                        <b>{title}</b>
                        <p>{body}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
              <section className="faq wrap" id="help">
                <div>
                  <h2>{t("সাধারণ প্রশ্ন", "Common questions")}</h2>
                  <div className="contact">
                    <a className="textlink" href={whatsapp}>
                      <MessageCircle />
                      {t("হোয়াটসঅ্যাপে কথা বলুন", "Chat on WhatsApp")}
                    </a>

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
    </>
  );
}
