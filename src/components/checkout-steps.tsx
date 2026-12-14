import { Check } from "lucide-react";

export function CheckoutSteps({ step, english }: { step: 1 | 2 | 3 | 4; english?: boolean }) {
  const labels = english ? ["Trip", "Guests", "Payment", "Status"] : ["ভ্রমণ", "যাত্রী", "পেমেন্ট", "অবস্থা"];
  return (
    <ol
      aria-label={english ? "Checkout steps" : "বুকিংয়ের ধাপ"}
      className="my-6 flex w-full items-center justify-between gap-1 text-xs sm:text-sm"
    >
      {labels.map((label, index) => (
        <li
          key={label}
          aria-current={index + 1 === step ? "step" : undefined}
          className="flex items-center gap-1 not-last:flex-1 not-last:after:mb-5 not-last:after:h-px not-last:after:flex-1 not-last:after:bg-[#cbdad0] sm:gap-3 sm:not-last:after:mb-0"
        >
          <span
            className={`flex flex-col items-center gap-1 font-medium sm:flex-row sm:gap-2 ${index < step ? "text-[#11644f]" : "text-[#556960]"}`}
          >
            <span
              className={`grid size-8 place-items-center rounded-full font-bold ${index < step ? "bg-[#11644f] text-white" : "bg-[#e8ede7]"}`}
            >
              {index + 1 < step ? (
                <Check size={16} aria-label={english ? "Done" : "সম্পন্ন"} />
              ) : (
                (index + 1).toLocaleString(english ? "en-GB" : "bn-BD")
              )}
            </span>
            {label}
          </span>
        </li>
      ))}
    </ol>
  );
}
