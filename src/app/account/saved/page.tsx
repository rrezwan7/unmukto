import Link from "next/link";
import { getCustomerSession, isCustomerAuthConfigured } from "@/customer-auth";
import { getPublicTours } from "@/lib/catalog";
import { englishBookings } from "../bookings/language";
import { SiteHeader, bengali } from "@/components/discovery";
import { SiteFooter } from "@/components/website/footer";
import { SavedList } from "@/components/discovery/collections";
import { TourLibrary } from "@/components/discovery/library";
import { tourChoices } from "@/lib/saved-tours";
export const metadata = { title: "Saved tours | Unmukto", robots: { index: false } };
export default async function SavedTours() {
  const [customer, trips, en] = await Promise.all([
    getCustomerSession(),
    getPublicTours(),
    englishBookings(),
  ]);
  const t = (bn: string, english: string) => (en ? english : bn);
  return (
    <TourLibrary owner={customer?.customerAccountId} en={en}>
      <div className={"discovery " + bengali.variable} lang={en ? "en" : "bn"}>
        <SiteHeader active="/account/saved" en={en} />
        <main className="wrap saved-page">
          <h1>{t("পছন্দের ট্যুর", "Saved tours")}</h1>
          <p>
            {customer
              ? t(
                  "সর্বশেষ মূল্য ও আসন দেখে পরের ভ্রমণ বেছে নিন।",
                  "Check the latest prices and seats for your next trip.",
                )
              : t("এই ডিভাইসে সংরক্ষিত।", "Saved on this device.")}{" "}
            {!customer && isCustomerAuthConfigured() && (
              <Link href="/account/sign-in?next=/account/saved">
                {t("সব ডিভাইসে দেখতে সাইন ইন করুন", "Sign in to sync across devices")}
              </Link>
            )}
          </p>
          <SavedList trips={[...tourChoices(trips).values()]} en={en} />
        </main>
      </div>
      <SiteFooter en={en} />
    </TourLibrary>
  );
}
