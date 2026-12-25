"use client";
import { useLayoutEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { Monitor, Sun, Moon } from "lucide-react";

const icons = { system: Monitor, light: Sun, dark: Moon };
export function Appearance() {
  const [mode, setMode] = useState<keyof typeof icons>("system");
  useLayoutEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const root = document.querySelector(".admin-shell")!;
    function apply() {
      const value = localStorage.getItem("admin-theme");
      const theme = value === "dark" || value === "light" ? value : "system";
      setMode(theme);
      root.classList.toggle("dark", theme === "dark" || (theme === "system" && media.matches));
    }
    const print = () => root.classList.remove("dark");
    apply();
    media.addEventListener("change", apply);
    window.addEventListener("beforeprint", print);
    window.addEventListener("afterprint", apply);
    return () => {
      media.removeEventListener("change", apply);
      window.removeEventListener("beforeprint", print);
      window.removeEventListener("afterprint", apply);
    };
  }, [mode]);
  const Icon = icons[mode];
  return (
    <label className="flex items-center gap-1 rounded-lg border p-1.5 text-xs">
      <Icon size={16} />
      <select
        aria-label="Admin theme"
        value={mode}
        onChange={(e) => {
          localStorage.setItem("admin-theme", e.target.value);
          setMode(e.target.value as keyof typeof icons);
        }}
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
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
