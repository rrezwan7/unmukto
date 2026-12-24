import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-auth";
import { PaymentPolicy } from "../tours/[id]/payment-policy";

export default async function Defaults() {
  await requireAdminPage("owner");
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-5">
      <Link className="text-sm underline" href="/admin/setup">
        ← Setup
      </Link>
      <h1 className="text-2xl font-semibold">Default payment settings</h1>
      <PaymentPolicy />
    </main>
  );
}
