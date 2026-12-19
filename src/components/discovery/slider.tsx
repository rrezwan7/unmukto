"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";

export function Slider({ en, count, children }: { en: boolean; count: number; children: ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const [scrollable, setScrollable] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [hover, setHover] = useState(false);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = track.current!;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const resize = new ResizeObserver(() => setScrollable(node.scrollWidth > node.clientWidth + 1));
    resize.observe(node);
    const view = new IntersectionObserver((entries) => setVisible(entries[0].isIntersecting));
    view.observe(node);
    const preference = () => setPlaying(!motion.matches);
    preference();
    motion.addEventListener("change", preference);
    return () => {
      resize.disconnect();
      view.disconnect();
      motion.removeEventListener("change", preference);
    };
  }, [count]);
  function advance(direction: number) {
    const node = track.current!;
    if (node.children.length < 2) return;
    const step =
      node.children[1].getBoundingClientRect().left - node.children[0].getBoundingClientRect().left;
    const end = node.scrollWidth - node.clientWidth;
    const left =
      direction > 0 && node.scrollLeft >= end - 2
        ? 0
        : direction < 0 && node.scrollLeft <= 2
          ? end
          : (Math.round(node.scrollLeft / step) + direction) * step;
    node.scrollTo({ left });
  }
  useEffect(() => {
    if (!playing || !visible || hover || !scrollable) return;
    const timer = setInterval(() => {
      if (!document.hidden) advance(1);
    }, 7000);
    return () => clearInterval(timer);
  }, [playing, visible, hover, scrollable]);
  return (
    <section
      className="wrap testimonials"
      id="testimonials"
      aria-labelledby="story-heading"
      onPointerEnter={(e) => setHover(e.pointerType === "mouse")}
      onPointerLeave={() => setHover(false)}
      onFocus={(e) => {
        if (e.target.matches(":focus-visible")) setPlaying(false);
      }}
    >
      <div className="spread">
        <h2 id="story-heading">{en ? "What our travellers say" : "ভ্রমণকারীদের অভিজ্ঞতা"}</h2>
        {scrollable && (
          <div className="story-controls">
            <button
              aria-label={en ? "Previous testimonial" : "আগের অভিজ্ঞতা"}
              onClick={() => {
                setPlaying(false);
                advance(-1);
              }}
            >
              <ArrowLeft />
            </button>
            <button
              aria-label={
                playing
                  ? en
                    ? "Pause slideshow"
                    : "স্লাইড বন্ধ করুন"
                  : en
                    ? "Play slideshow"
                    : "স্লাইড চালু করুন"
              }
              onClick={() => setPlaying(!playing)}
            >
              {playing ? <Pause /> : <Play />}
            </button>
            <button
              aria-label={en ? "Next testimonial" : "পরের অভিজ্ঞতা"}
              onClick={() => {
                setPlaying(false);
                advance(1);
              }}
            >
              <ArrowRight />
            </button>
          </div>
        )}
      </div>
      <div className="story-track" ref={track} onPointerDown={() => setPlaying(false)}>
        {children}
      </div>
    </section>
  );
}
