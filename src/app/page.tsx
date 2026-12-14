import type { Metadata } from "next";
import { Discovery } from "@/components/discovery";

export const metadata: Metadata = {
  title: "Unmukto | ভ্রমণের নতুন গল্প",
  description:
    "উন্মুক্তর সাথে বাংলাদেশের পাহাড়, জল আর সবুজের পথে নতুন ভ্রমণের গল্প। আমাদের আসন্ন ট্যুর আয়োজনের খবর জানুন।",
  openGraph: {
    title: "Unmukto — ভ্রমণের নতুন গল্প",
    description: "চেনা গণ্ডির বাইরে, নতুন পথের খোঁজে।",
    locale: "bn_BD",
    type: "website",
  },
};

export const dynamic = "force-dynamic";

export default function Home() {
  return <Discovery home />;
}
