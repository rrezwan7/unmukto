"use client";
import Link from "next/link";
import { X, ArrowRight } from "lucide-react";
import { useSyncExternalStore, useState } from "react";

const subscribe = () => () => {};
export function Notice({
  message,
  label,
  href,
  version,
  en,
  preview,
}: {
  message: string;
  label: string;
  href: string;
  version: string;
  en: boolean;
  preview: boolean;
}) {
  const [closed, setClosed] = useState(false);
  const dismissed = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return !preview && localStorage.getItem("unmukto-notice") === version;
      } catch {
        return false;
      }
    },
    () => false,
  );
  if (dismissed || closed) return null;
  return (
    <div className="announcement">
      <div className="wrap row">
        <div>
          {message}{" "}
          <Link href={href}>
            {label}
            <ArrowRight />
          </Link>
        </div>
        <button
          type="button"
          aria-label={en ? "Dismiss announcement" : "ঘোষণা বন্ধ করুন"}
          onClick={() => {
            setClosed(true);
            try {
              if (!preview) localStorage.setItem("unmukto-notice", version);
            } catch {}
          }}
        >
          <X />
        </button>
      </div>
    </div>
  );
}
