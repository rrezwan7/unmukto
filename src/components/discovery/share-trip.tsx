"use client";
import { useRef, useState } from "react";
import { Check, Copy, MessageCircle, Share2, X } from "lucide-react";
import { shareUrl } from "@/lib/saved-tours";

export function ShareTrip({
  en,
  title,
  departure,
  date,
}: {
  en: boolean;
  title: string;
  departure?: number;
  date: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [native, setNative] = useState(false);
  const [manual, setManual] = useState(false);
  const t = (bn: string, english: string) => (en ? english : bn);
  const text = departure ? title + " · " + date : title;
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setUrl(shareUrl(location.href, departure));
          setNative(typeof navigator.share === "function");
          setCopied(false);
          setManual(false);
          ref.current?.showModal();
        }}
      >
        <Share2 />
        {t("শেয়ার", "Share")}
      </button>
      <dialog ref={ref} className="share-trip" aria-label={t("ট্যুর শেয়ার করুন", "Share trip")}>
        <div className="between">
          <h2>{t("ট্যুর শেয়ার করুন", "Share trip")}</h2>
          <button
            className="circle"
            aria-label={t("বন্ধ করুন", "Close")}
            onClick={() => ref.current?.close()}
          >
            <X />
          </button>
        </div>
        <p>{text}</p>
        <a
          href={"https://wa.me/?text=" + encodeURIComponent(text + "\n" + url)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle />
          WhatsApp
        </a>
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              setCopied(true);
            } catch {
              setManual(true);
            }
          }}
        >
          {copied ? <Check /> : <Copy />}
          <span aria-live="polite">
            {copied ? t("কপি হয়েছে", "Copied") : t("লিংক কপি করুন", "Copy link")}
          </span>
        </button>
        {native && (
          <button
            onClick={async () => {
              try {
                await navigator.share({ title, text, url });
                ref.current?.close();
              } catch (e) {
                if (!(e instanceof Error && e.name === "AbortError")) setManual(true);
              }
            }}
          >
            <Share2 />
            {t("আরও অপশন", "More options")}
          </button>
        )}
        {manual && (
          <input aria-label={t("লিংক", "Link")} readOnly value={url} onFocus={(e) => e.target.select()} />
        )}
      </dialog>
    </>
  );
}
