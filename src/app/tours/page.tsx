import type { Metadata } from "next";
import { Discovery } from "@/components/discovery";

export const metadata: Metadata = {
  title: "ট্যুর সমূহ | Unmukto",
  description:
    "উন্মুক্তর সাথে বাংলাদেশের পথে নতুন গল্প। আমাদের আসন্ন ট্যুর আয়োজন, যাত্রার তারিখ ও আসন বিস্তারিত জানুন।",
  openGraph: {
    title: "ট্যুর সমূহ — Unmukto",
    description: "খোলা পথে, নতুন গল্পে। আসন্ন ভ্রমণ আয়োজন দেখুন।",
    locale: "bn_BD",
    type: "website",
  },
};

export const dynamic = "force-dynamic";

export default async function ToursCatalogPage({ searchParams }: PageProps<"/tours">) {
  return <Discovery params={await searchParams} />;
}
