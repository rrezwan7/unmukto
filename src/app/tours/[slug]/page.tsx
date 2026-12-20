import { requireAdminPage } from "@/lib/admin-auth";
import { website } from "@/lib/website-server";
import { SiteFooter } from "@/components/website/footer";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Noto_Sans_Bengali } from "next/font/google";
import { Globe, Ticket } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { MobilePanel } from "@/components/discovery/mobile-panel";
import { getCustomerSession, isCustomerAuthConfigured } from "@/customer-auth";
import { TourLibrary, SavedLink } from "@/components/discovery/library";
import { RecentlyViewed } from "@/components/discovery/collections";
import { tourChoices } from "@/lib/saved-tours";
import { tourCoverSource } from "@/lib/tour-cover";
import { delivery } from "@/lib/tour-photos";
import "@/components/discovery/discovery.css";
import { getPublicTours, getPublicTourBySlug } from "@/lib/catalog";
import { publicGuide } from "@/lib/trip-content-server";
import { parseParty } from "@/lib/customer-return";
import { englishBookings, switchLanguage } from "@/app/account/bookings/language";
import { publicOffers } from "@/lib/offers-server";
import { BookingQuoteForm } from "./booking-quote-form";
import "./trip.css";

const bengali = Noto_Sans_Bengali({ subsets: ["bengali", "latin"], display: "swap", variable: "--bengali" });
type Props = PageProps<"/tours/[slug]">;
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await getPublicTourBySlug(slug);

  if (!data) {
    return {
      title: "ট্যুর পাওয়া যায়নি | Unmukto",
    };
  }

  const cover = tourCoverSource(data.tour.coverImage);
  const destination = slug.replace(/^demo-/, "");
  const scene = destination === "coxs-bazar" ? "coast" : destination === "sreemangal" ? "tea" : "hills";
  const image = new URL(
    cover ? delivery(cover, 1200) : "/images/share/" + scene,
    process.env.AUTH_URL || "https://unmukto.vercel.app",
  ).href;
  return {
    twitter: { card: "summary_large_image", images: [image] },
    title: `${data.tour.title} | Unmukto`,
    description: data.tour.description || `${data.tour.title} — উন্মুক্তর সাথে ভ্রমণের নতুন গল্প।`,
    openGraph: {
      title: `${data.tour.title} — Unmukto`,
      description: data.tour.description || "চেনা গণ্ডির বাইরে, নতুন পথের খোঁজে।",
      images: [{ url: image, alt: data.tour.title }],
      locale: "bn_BD",
      type: "website",
    },
  };
}

export default async function TourPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const query = await searchParams;
  const preview = query.preview === "1";
  if (preview) await requireAdminPage();
  const [data, session, en, site, trips] = await Promise.all([
    getPublicTourBySlug(slug, preview),
    getCustomerSession(),
    englishBookings(),
    website(),
    getPublicTours(),
  ]);
  if (!data) notFound();
  const offers = await publicOffers([{ tourId: data.tour.id, slug }], session?.customerAccountId);
  const customer = session ? { name: session.user?.name, email: session.user?.email } : undefined;
  const { guide, pickups } = await publicGuide(
    data.tour.id,
    data.departures.map((d) => d.id),
  );
  const t = (bn: string, english: string) => (en ? english : bn);
  const links = (
    <>
      <Link href="/">{t("হোম", "Home")}</Link>
      <Link href="/tours" className="current">
        {t("ট্যুরসমূহ", "Tours")}
      </Link>
      <Link href="/about">{t("আমাদের সম্পর্কে", "About us")}</Link>
      <Link href="/contact">{t("যোগাযোগ", "Contact")}</Link>
    </>
  );
  const bookings = (
    <Link className="primary" href="/account/bookings">
      <Ticket />
      {t("আমার বুকিং", "My bookings")}
    </Link>
  );
  const selected = Number(query.reserve ?? query.departure);
  const initialParty = parseParty(query.party);
  return (
    <TourLibrary owner={session?.customerAccountId} en={en}>
      <div id="top" lang={en ? "en" : "bn"} className={"trip-page " + bengali.variable}>
        <header>
          <div className="wrap between">
            <Link href="/" className="brand">
              <BrandLogo size={47} />
              UNMUKTO
            </Link>
            <nav>{links}</nav>
            <div className="tools row">
              <form action={switchLanguage}>
                <button type="submit" name="language" value={en ? "bn" : "en"} lang={en ? "bn" : "en"}>
                  <Globe />
                  {t("English", "বাংলা")}
                </button>
              </form>
              <SavedLink en={en} />
              <div className="desktop">{bookings}</div>
              <MobilePanel title={t("মেনু", "Menu")} menu en={en}>
                <div className="stack popup">
                  {links}
                  {bookings}
                </div>
              </MobilePanel>
            </div>
          </div>
        </header>
        {preview && <div className="rounded-xl bg-amber-50 p-4 text-sm">Admin preview · Booking disabled · <Link href={"/admin/tours/"+data.tour.id} className="underline">Back to editor</Link></div>}
        <BookingQuoteForm
          offers={offers.get(data.tour.id)}
          key={slug + "-" + selected + "-" + query.party}
          data={data}
          selected={selected}
          initialParty={initialParty}
          resume={Boolean(query.reserve && customer && initialParty)}
          guide={guide}
          whatsapp={site.contact.whatsapp}
          pickups={pickups}
          en={en}
          customer={customer}
          signIn={isCustomerAuthConfigured()}
        />
      </div>
      <div className="pb-28 min-[901px]:pb-0">
        <RecentlyViewed key={slug} en={en} current={data.tour.id} trips={[...tourChoices(trips).values()]} />
        <SiteFooter en={en} />
      </div>
    </TourLibrary>
  );
}
