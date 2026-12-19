import { notFound } from "next/navigation";
import { InfoPage } from "@/components/website/page";
import { policies, titles } from "@/lib/website";

async function getKey({ params }: PageProps<"/policies/[slug]">) {
  const { slug } = await params;
  const key = policies.find((k) => k === slug);
  if (!key) notFound();
  return key;
}
export async function generateMetadata(props: PageProps<"/policies/[slug]">) {
  return { title: titles[await getKey(props)][1] + " | Unmukto" };
}
export default async function Page(props: PageProps<"/policies/[slug]">) {
  return <InfoPage section={await getKey(props)} />;
}
