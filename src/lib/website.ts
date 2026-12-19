export const titles = {
  about: ["আমাদের সম্পর্কে", "About us"],
  contact: ["যোগাযোগ", "Contact"],
  faq: ["সাধারণ প্রশ্ন", "Frequently asked questions"],
  booking: ["বুকিং ও পেমেন্ট", "Booking & payment"],
  cancellation: ["বাতিল ও টাকা ফেরত", "Cancellation & refunds"],
  terms: ["ব্যবহারের শর্তাবলি", "Terms & conditions"],
  privacy: ["গোপনীয়তা নীতি", "Privacy policy"],
} as const;
export type Section = keyof typeof titles;
export const sections = Object.keys(titles) as Section[];
export const policies = ["booking", "cancellation", "terms", "privacy"] as const;
export const categories = [
  ["বুকিং", "Booking"],
  ["পেমেন্ট", "Payments"],
  ["বাতিল ও ফেরত", "Refunds"],
  ["ভ্রমণের প্রস্তুতি", "Travel preparation"],
  ["আসন ও রুম", "Seats & rooms"],
] as const;
export const pathFor = (key: Section) => (sections.indexOf(key) < 3 ? "/" + key : "/policies/" + key);
export type TextPair = { bn: string; en: string };
export type Question = {
  id?: string;
  category: number;
  question: TextPair;
  answer: TextPair;
  hidden: boolean;
};
export const socialFields = [
  ["facebook", "Facebook", "ফেসবুক", "www.facebook.com/yourpage"],
  ["group", "Facebook group", "ফেসবুক গ্রুপ", "www.facebook.com/groups/yourgroup"],
  ["instagram", "Instagram", "ইনস্টাগ্রাম", "www.instagram.com/yourprofile"],
  ["youtube", "YouTube", "ইউটিউব", "www.youtube.com/@yourchannel"],
] as const;
type Social = (typeof socialFields)[number][0];
export type Contact = { phone: string; whatsapp: string; email: string } & Partial<Record<Social, string>>;
function validProfile(field: Social, raw: string) {
  if (raw.length > 500 || !/^https:\/\//i.test(raw) || /[\s\\\p{Cc}]/u.test(raw)) return false;
  const url = new URL(raw);
  if (url.username || url.password || url.port || url.pathname === "/") return false;
  const host = url.hostname.replace(/^www\./, "");
  if (field === "instagram") return host === "instagram.com" && /^\/[a-zA-Z0-9._]+\/?$/.test(url.pathname);
  if (field === "youtube")
    return host === "youtube.com" && /^\/(?:@|channel\/|c\/|user\/)[^/]+\/?$/.test(url.pathname);
  if (!["facebook.com", "m.facebook.com"].includes(host)) return false;
  if (field === "group") return /^\/groups\/[^/]+\/?$/.test(url.pathname);
  return (
    /^\/[a-zA-Z0-9._-]+\/?$/.test(url.pathname) &&
    !/^\/(?:l\.php|sharer|groups|login|dialog|share|flx)(?:\/|$)/i.test(url.pathname)
  );
}
export type Content = TextPair | Contact | Question[];
export const local = (pair: TextPair, en: boolean) => (en ? pair.en : pair.bn);
export const whatsApp = (contact: Contact, message = "") =>
  "https://wa.me/" +
  contact.whatsapp.replace(/^\+/, "") +
  (message ? "?text=" + encodeURIComponent(message) : "");

function pair(value: unknown, max: number, allowBlank: boolean): value is TextPair {
  if (!value || typeof value !== "object") return false;
  const { bn, en } = value as TextPair;
  return [bn, en].every(
    (s) => typeof s === "string" && s.length <= max && !s.includes("\0") && (allowBlank || s.trim()),
  );
}
export function parseContent(key: Section, raw: string, draft = false): Content | null {
  if (raw.length > 150000) return null;
  try {
    const value = JSON.parse(raw);
    if (key === "contact") {
      const { phone, whatsapp, email } = value;
      if (![phone, whatsapp, email].every((s) => typeof s === "string")) return null;
      if (
        !/^\+[1-9]\d{7,14}$/.test(phone) ||
        (whatsapp !== "" && !/^\+[1-9]\d{7,14}$/.test(whatsapp)) ||
        email.length > 254 ||
        !/^[-a-z0-9._+]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)
      )
        return null;
      const contact: Contact = { phone, whatsapp, email };
      for (const [key] of socialFields) {
        const url = value[key];
        if (url === undefined || url === "") continue;
        if (typeof url !== "string" || !validProfile(key, url)) return null;
        contact[key] = url;
      }
      return contact;
    }
    if (key === "faq") {
      if (!Array.isArray(value) || value.length > 60) return null;
      const list: Question[] = [];
      for (const item of value) {
        const { category, hidden, question, answer } = item;
        if (
          !Number.isInteger(category) ||
          !categories[category] ||
          typeof hidden !== "boolean" ||
          !pair(question, 200, draft || hidden) ||
          !pair(answer, 1600, draft || hidden)
        )
          return null;
        if (
          item.id !== undefined &&
          (typeof item.id !== "string" ||
            !/^([a-f0-9-]{36}|original-[0-9]+)$/.test(item.id) ||
            list.some((q) => q.id === item.id))
        )
          return null;
        list.push({
          ...(item.id ? { id: item.id } : {}),
          category,
          hidden,
          question: { bn: question.bn, en: question.en },
          answer: { bn: answer.bn, en: answer.en },
        });
      }
      return list;
    }
    return pair(value, 18000, draft) ? { bn: value.bn, en: value.en } : null;
  } catch {
    return null;
  }
}

export function identifyQuestions(items: Question[]) {
  return items.map((q, i) => ({ ...q, id: q.id ?? "original-" + i }));
}
