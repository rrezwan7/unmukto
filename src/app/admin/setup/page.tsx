import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-auth";

const sections = [
  { title: "Website content", description: "Edit About us, contact details, FAQs and policies.", href: "/admin/content" },
  { title: "Tours", description: "Create tours and edit itineraries, deposits, and cancellation rules.", href: "/admin/tours" },
  { title: "Departures", description: "Schedule trips and set fares, room options, vehicles, and stays.", href: "/admin/departures" },
  { title: "Vehicles", description: "Manage the fleet and vehicle availability.", href: "/admin/vehicles" },
  { title: "Seat layouts", description: "Set up reusable seat labels, positions, and availability.", href: "/admin/seat-layouts" },
  { title: "Hotels and rooms", description: "Manage partner hotels and physical room inventory.", href: "/admin/hotels" },
  { title: "Coupons", description: "Manage coupon codes and automatic group discounts.", href: "/admin/coupons" },
  { title: "Payment settings", description: "Set default payment instructions, deposits and refund rules.", href: "/admin/payment-settings" },
  { title: "Booking settings", description: "Manage global guest booking controls.", href: "/admin/booking-settings" },
];

export default async function AdminSetup() {
  const user=await requireAdminPage();
  const visible = user.role==="owner" ? [...sections,{title:"Team & Permissions",description:"Manage staff, assigned trips and activity history.",href:"/admin/setup/team"}] : sections.filter(s=>!s.href.endsWith("-settings"));
  return (
    <main className="mx-auto max-w-5xl space-y-4 px-4 py-6 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight">Setup</h1>
      <ul className="grid gap-3 sm:grid-cols-2">
        {visible.map(({ title, description, href }) => (
          <li key={href}>
            <Link className="block h-full rounded-xl border bg-card p-4 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring" href={href}>
              <h2 className="font-semibold">{title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{description}</p>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
