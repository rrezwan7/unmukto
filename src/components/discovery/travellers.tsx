import Image from "next/image";
import { BriefcaseBusiness, Compass, Users, CalendarDays, Quote } from "lucide-react";
import { figureNames, type Home } from "@/lib/homepage";
import { local } from "@/lib/website";
import { delivery } from "@/lib/tour-photos";
import { tourName } from "@/lib/discovery";
import { Slider } from "./slider";
import "./travellers.css";

const icons = [BriefcaseBusiness, Compass, Users, CalendarDays];
export function Travellers({
  figures,
  testimonials,
  en,
}: Pick<Home, "figures" | "testimonials"> & { en: boolean }) {
  const stories = testimonials.enabled
    ? testimonials.items.filter((s) => s.enabled && s.name.trim() && local(s.quote, en).trim())
    : [];
  const locale = en ? "en-GB" : "bn-BD";
  return (
    <>
      {figures.enabled && figures.values.some(Boolean) && (
        <dl className="wrap figures" id="figures">
          {figures.values.map((value, i) => {
            if (!value) return null;
            const Icon = icons[i];
            return (
              <div key={i}>
                <dt>
                  <Icon aria-hidden />
                  {figureNames[i][Number(en)]}
                </dt>
                <dd>
                  {parseInt(value, 10).toLocaleString(locale)}
                  {value.endsWith("+") ? "+" : ""}
                </dd>
              </div>
            );
          })}
        </dl>
      )}
      {!!stories.length && (
        <Slider en={en} count={stories.length}>
          {stories.map((story, i) => {
            const month =
              story.month &&
              new Date(story.month + "-01T00:00Z").toLocaleDateString(locale, {
                month: "long",
                year: "numeric",
                timeZone: "Asia/Dhaka",
              });
            const meta = [tourName(story.tour, en), month].filter(Boolean).join(" · ");
            return (
              <figure key={i}>
                <Quote aria-hidden />
                <blockquote>{local(story.quote, en)}</blockquote>
                <figcaption>
                  {story.photo.url ? (
                    <Image unoptimized src={delivery(story.photo.url, 160)} alt="" width={48} height={48} />
                  ) : (
                    <span aria-hidden>{Array.from(story.name.trim())[0]?.toUpperCase()}</span>
                  )}
                  <div>
                    <b>{story.name}</b>
                    {meta && <small>{meta}</small>}
                  </div>
                </figcaption>
              </figure>
            );
          })}
        </Slider>
      )}
    </>
  );
}
