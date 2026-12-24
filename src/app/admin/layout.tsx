import {roleName} from "@/lib/staff-policy";
import { BrandLogo } from "@/components/brand-logo";
import Link from "next/link";
import { signOut } from "@/auth";
import { requireAdminPage } from "@/lib/admin-auth";
import { Button } from "@/components/ui/button";
import { AdminNav } from "./admin-nav";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user=await requireAdminPage("staff");

  return (
    <div className="font-[family-name:var(--font-geist-sans)]">
      <header className="border-b bg-background print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-3 py-3 sm:gap-4 sm:px-6 sm:py-4">
          <Link
            href="/admin"
            className="flex items-center gap-2 font-semibold tracking-tight"
          >
            <BrandLogo size={40} />
            Unmukto admin
            {process.env.UNMUKTO_DEMO === "true" && <span className="rounded bg-amber-100 px-2 py-1 text-xs text-amber-950">Demo</span>}
          </Link>

          <AdminNav role={user.role} />

          <form
            className="ml-auto"
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/login" });
            }}
          >
            <span className="mr-2 text-xs text-emerald-800">{roleName(user.role)}</span><Button type="submit" variant="outline" size="sm">
              Sign out
            </Button>
          </form>
        </div>
      </header>

      {children}
    </div>
  );
}
