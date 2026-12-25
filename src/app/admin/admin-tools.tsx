"use client";
import { useLayoutEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { Sun, Moon } from "lucide-react";

const themeKey = "admin-theme";

export function Appearance() {
  const [dark, setDark] = useState(false);
  useLayoutEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const root = document.querySelector(".admin-shell")!;
    function apply() {
      const saved = localStorage.getItem(themeKey);
      const enabled = saved === "dark" || (saved !== "light" && media.matches);
      root.classList.toggle("dark", enabled);
      setDark(enabled);
    }
    const print = () => root.classList.remove("dark");
    apply();
    media.addEventListener("change", apply);
    window.addEventListener("storage", apply);
    window.addEventListener("beforeprint", print);
    window.addEventListener("afterprint", apply);
    return () => {
      media.removeEventListener("change", apply);
      window.removeEventListener("storage", apply);
      window.removeEventListener("beforeprint", print);
      window.removeEventListener("afterprint", apply);
    };
  }, []);

  return (
    <button
      type="button"
      role="switch"
      aria-label="Dark mode"
      aria-checked={dark}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={(event) => {
        localStorage.setItem(themeKey, dark ? "light" : "dark");
        event.currentTarget.closest(".admin-shell")?.classList.toggle("dark", !dark);
        setDark(!dark);
      }}
      className="inline-flex h-11 items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <span
        className={`flex h-7 w-13 items-center rounded-full p-1 shadow-inner ${dark ? "bg-emerald-600" : "bg-slate-300"}`}
      >
        <span
          className={`grid size-5 place-items-center rounded-full bg-neutral-50 shadow-sm motion-safe:transition-transform ${dark ? "translate-x-6" : ""}`}
        >
          {dark ? (
            <Moon aria-hidden size={14} color="#075943" />
          ) : (
            <Sun aria-hidden size={15} color="#92400e" />
          )}
        </span>
      </span>
    </button>
  );
}
export function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      className="rounded-lg border px-3 py-2 text-sm font-medium"
      disabled={pending}
      aria-busy={pending}
    >
      {pending ? "Working…" : label}
    </button>
  );
}
export function DownloadFile({ href, children }: { href: string; children: React.ReactNode }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  return (
    <>
      <button
        type="button"
        className="rounded-lg px-3 py-2 text-left text-sm font-medium hover:bg-muted"
        disabled={busy}
        aria-busy={busy}
        onClick={async () => {
          if (busy) return;
          setBusy(true);
          setError(false);
          try {
            const res = await fetch(href);
            const name = res.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1];
            if (!res.ok || !name) throw Error();
            const a = document.createElement("a");
            a.href = URL.createObjectURL(await res.blob());
            a.download = name;
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 30000);
          } catch {
            setError(true);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Preparing…" : children}
      </button>
      {error && <small role="alert">Download failed. Try again.</small>}
    </>
  );
}
