"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function DashboardRefresh() {
  const router = useRouter();
  useEffect(() => {
    function refresh() {
      if (!document.hidden && !document.activeElement?.closest("form, [contenteditable=true]")) {
        router.refresh();
      }
    }
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);
  return null;
}
