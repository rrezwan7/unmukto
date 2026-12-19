import { ArrowUpRight } from "lucide-react";
import { socialFields, type Contact } from "@/lib/website";
export function SocialLinks({
  contact,
  en,
  footer = false,
}: {
  contact: Contact;
  en: boolean;
  footer?: boolean;
}) {
  const links = socialFields.filter(([key]) => contact[key]);
  if (!links.length) return null;
  return (
    <div
      className={
        "flex gap-2 items-center flex-wrap " +
        (footer ? "mt-5" : "rounded-2xl border border-[#dce5dd] bg-white p-5")
      }
    >
      <h2 className="font-semibold mr-3">{en ? "Follow us" : "সঙ্গে থাকুন"}</h2>
      {links.map(([key, title, bn]) => (
        <a
          key={key}
          href={contact[key]}
          target="_blank"
          rel="noopener noreferrer"
          className={
            "inline-flex items-center gap-1 rounded-full py-2 px-4 text-sm font-medium " +
            (footer
              ? "border border-white/25 hover:bg-white/10"
              : "bg-[#edf5ef] text-[#11644f] hover:bg-emerald-100")
          }
        >
          {en ? title : bn}
          <ArrowUpRight size={15} aria-hidden />
        </a>
      ))}
    </div>
  );
}
