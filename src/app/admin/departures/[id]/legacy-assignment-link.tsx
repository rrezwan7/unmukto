"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function LegacyAssignmentLink() {
  const router = useRouter();
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.hash !== "#departure-vehicles" && url.hash !== "#departure-hotel-stays") return;
    url.searchParams.set("tab", "assignments");
    router.replace(url.pathname + url.search + url.hash);
  }, [router]);
  return null;
}
