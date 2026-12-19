import { notFound } from "next/navigation";
import { Noto_Sans_Bengali } from "next/font/google";
import { SiteHeader } from "@/components/discovery";
import { SiteFooter } from "./footer";
import { WebsiteBody } from "./body";
import { englishBookings } from "@/app/account/bookings/language";
import { website } from "@/lib/website-server";
import { pathFor, type Section } from "@/lib/website";

const bengali = Noto_Sans_Bengali({ subsets: ["bengali", "latin"], display: "swap", variable: "--bengali" });
export async function InfoPage({ section }: { section: Section }) {
  const [en, site] = await Promise.all([englishBookings(), website()]);
  const published = site.pages[section];
  const value =
    section === "contact"
      ? site.contact
      : section === "faq"
        ? site.faq
        : section === "about"
          ? site.about
          : published?.value;
  if (!value) notFound();
  return (
    <div
      id="top"
      lang={en ? "en" : "bn"}
      className={bengali.variable + " font-[family-name:var(--bengali)] text-[#123e33] bg-[#fafbf7]"}
    >
      <div className="discovery" style={{ minHeight: 0 }}>
        <SiteHeader en={en} active={pathFor(section)} />
      </div>
      <main className="w-[89%] max-w-5xl min-h-[60vh] py-9 sm:py-14 mx-auto">
        <WebsiteBody section={section} value={value} contact={site.contact} en={en} date={published?.date} />
      </main>
      <SiteFooter en={en} />
    </div>
  );
}
