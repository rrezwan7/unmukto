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
  await requireAdminPage();

  return (
    <>
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-6 py-4">
          <Link
            href="/admin"
            className="font-semibold tracking-tight"
          >
            Unmukto admin
          </Link>

          <AdminNav />

          <form
            className="ml-auto"
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/login" });
            }}
          >
            <Button type="submit" variant="outline" size="sm">
              Sign out
            </Button>
          </form>
        </div>
      </header>

      {children}
    </>
  );
}
