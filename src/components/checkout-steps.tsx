import { Check } from "lucide-react";

export function CheckoutSteps({ step }: { step: 1 | 2 | 3 | 4 }) {
  return (
    <ol aria-label="বুকিংয়ের ধাপ" className="my-6 flex gap-1.5 text-xs sm:gap-3 sm:text-sm">
      {["প্যাকেজ", "যাত্রী", "পেমেন্ট", "অবস্থা"].map((label, index) => (
        <li key={label} aria-current={index + 1 === step ? "step" : undefined}
          className={`flex flex-1 items-center justify-center gap-1 border-b-2 pb-3 ${index + 1 === step ? "border-[#b27433] font-bold" : index < step ? "border-[#254f3e]" : "border-[#cad2c4] text-[#61746a]"}`}>
          {index + 1 < step ? <Check size={15} aria-label="সম্পন্ন" /> : (index + 1).toLocaleString("bn-BD")} {label}
        </li>
      ))}
    </ol>
  );
}
