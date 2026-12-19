import { SocialLinks } from "./social-links";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { website } from "@/lib/website-server";
import { pathFor, policies, titles, whatsApp } from "@/lib/website";
import { ChevronDown } from "lucide-react";
export async function SiteFooter({ en }: { en: boolean }) {
  const { contact, pages } = await website();
  const t = (english: string, bn: string) => (en ? english : bn);
  const groups: [string, string[][]][] = [
    [
      t("Explore", "ঘুরে দেখুন"),
      [
        ["/", t("Home", "হোম")],
        ["/tours", t("All tours", "সব ট্যুর")],
        ["/about", t("About us", "আমাদের সম্পর্কে")],
      ],
    ],
    [
      t("Support", "সহায়তা"),
      [
        ["/contact", t("Contact", "যোগাযোগ")],
        ["/faq", t("FAQ", "সাধারণ প্রশ্ন")],
        ["/account/bookings", t("My bookings", "আমার বুকিং")],
      ],
    ],
    [
      t("Policies", "নীতিমালা"),
      policies.filter((k) => pages[k]).map((k) => [pathFor(k), titles[k][Number(en)]]),
    ],
    [
      t("Get in touch", "যোগাযোগ করুন"),
      [
        ...(contact.whatsapp ? [[whatsApp(contact), t("WhatsApp", "হোয়াটসঅ্যাপ")]] : []),
        ["tel:" + contact.phone, contact.phone],
        ["mailto:" + contact.email, contact.email],
      ],
    ],
  ];
  return (
    <footer lang={en ? "en" : "bn"} className="bg-[#103d33] text-white pt-10 pb-7 print:hidden">
      <div className="w-[89%] max-w-[1160px] mx-auto">
        <div className="flex flex-col lg:flex-row lg:justify-between gap-5">
          <div>
            <Link href="/" className="inline-flex items-center gap-2 font-extrabold text-xl">
              <BrandLogo size={40} />
              UNMUKTO
            </Link>
            <p className="mt-2 text-sm text-emerald-50/80">
              {t("Open roads, new stories.", "খোলা পথে, নতুন গল্পে।")}
            </p>
          </div>
          {groups.map(([title, links]) => {
            if (!links.length) return null;
            const content = (
              <div className="grid gap-3 text-sm text-emerald-50/90 mt-3 pb-3">
                {links.map(([href, label]) => (
                  <Link key={href} className="hover:underline underline-offset-4 wrap-anywhere" href={href}>
                    {label}
                  </Link>
                ))}
              </div>
            );
            return (
              <div key={title} className="min-w-0">
                <details className="group lg:hidden border-b border-white/20">
                  <summary className="flex items-center justify-between font-semibold pb-3 cursor-pointer">
                    {title}
                    <ChevronDown className="group-open:rotate-180" size={17} />
                  </summary>
                  {content}
                </details>
                <div className="hidden lg:block">
                  <h2 className="font-semibold">{title}</h2>
                  {content}
                </div>
              </div>
            );
          })}
        </div>
        <SocialLinks contact={contact} en={en} footer />
        <div className="flex justify-between gap-3 mt-7 pt-5 border-t border-white/20 text-xs text-white/75">
          <span>
            © {new Date().getFullYear()} Unmukto. {t("All rights reserved.", "সর্বস্বত্ব সংরক্ষিত।")}
          </span>
          <a className="shrink-0" href="#top">
            {t("Back to top", "উপরে ফিরুন")} ↑
          </a>
        </div>
      </div>
    </footer>
  );
}
