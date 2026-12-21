import { Star, Flag } from "lucide-react";
import type { Customer, Source } from "@/lib/customer-directory";
export const pageClass = "mx-auto max-w-6xl space-y-5 px-4 py-6 text-[#193d32] sm:px-6";
export const box = "rounded-2xl border border-[#dce4da] bg-white";
export const primary =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#14654e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#114936]";
export const input = "min-h-10 min-w-0 rounded-lg border bg-white px-3 text-sm";
export const moneyClass = "text-base font-semibold tabular-nums sm:text-xl";
export function fileUrl(key: string, source: Source) {
  return "/admin/customers/" + key + "?source=" + source;
}
export function Labels({ customer: c }: { customer: Customer }) {
  return (
    <span className="inline-flex flex-wrap gap-1.5 text-xs font-medium">
      {c.guest && <span className="rounded-full bg-stone-100 px-2 py-1 text-stone-600">Guest</span>}
      {c.confirmed >= 2 && (
        <span className="rounded-full bg-emerald-50 px-2 py-1 text-emerald-800">Returning</span>
      )}
      {c.vip && (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-amber-900">
          <Star size={12} />
          VIP
        </span>
      )}
      {c.followUp && (
        <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2 py-1 text-orange-900">
          <Flag size={12} />
          Follow-up
        </span>
      )}
    </span>
  );
}
