"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function AdminNav() {
  const pathname = usePathname();
  const active = pathname === "/admin" ? "/admin" :
    pathname.startsWith("/admin/customers") ? "/admin/customers" :
    pathname.startsWith("/admin/reports") ? "/admin/reports" :
    pathname.startsWith("/admin/bookings") ? "/admin/bookings" : "/admin/setup";
  return (
    <nav aria-label="Admin navigation" className="order-last flex w-full flex-wrap items-center gap-1 sm:order-none sm:w-auto">
      {[
        { href: "/admin", label: "Dashboard" },
        { href: "/admin/bookings", label: "Bookings" },
        { href: "/admin/customers", label: "Customers" },
        { href: "/admin/reports", label: "Reports" },
        { href: "/admin/setup", label: "Setup" },
      ].map(({ href, label }) => (
        <Link key={href} href={href} aria-current={active === href ? (pathname === href ? "page" : "location") : undefined}
          className={`rounded-md px-2 py-2 text-sm sm:px-3 font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring ${active === href ? "bg-muted text-foreground" : "text-muted-foreground"}`}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
