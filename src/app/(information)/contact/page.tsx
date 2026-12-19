import { InfoPage } from "@/components/website/page";
import { titles } from "@/lib/website";
export const metadata = { title: titles["contact"][1] + " | Unmukto" };
export default function Page() {
  return <InfoPage section="contact" />;
}
