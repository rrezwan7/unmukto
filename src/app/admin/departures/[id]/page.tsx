import { GuideEditor } from "../../guide-editor";
import { Boarding } from "./boarding";
import PassengerLists from "./passenger-lists";
import Link from "next/link";
import { notFound } from "next/navigation";
import { WaitList } from "../../waitlist";
import { requireAdminPage } from "@/lib/admin-auth";
import { isDatabaseId } from "@/lib/tour-editor";
import { departureHasHistory } from "@/lib/departure-editor";
import { scheduleFields } from "@/lib/departure-schedule";
import { checkoutLodgingSetting } from "@/lib/booking-room-holds";
import { lodgingHoldSchemaAvailable } from "@/lib/room-inventory";
import { db } from "@/prisma/db";
import { adminLink } from "../../booking-navigation";
import PricingForm from "./pricing-form";
import RoomOptionsForm from "./room-options-form";
import DepartureVehicles from "./departure-vehicles";
import DepartureHotelStays from "./departure-hotel-stays";
import { DuplicateForm } from "../../duplicate-form";
import GuestReservations from "./guest-reservations";
import DepartureSettingsForm from "./departure-settings-form";
import LodgingHoldSettings from "./lodging-hold-settings";
import { LegacyAssignmentLink } from "./legacy-assignment-link";

const tabs = [
  { value: "bookings", label: "Bookings" },
  { value: "waitlist", label: "Waitlist" },
  { value: "assignments", label: "Assignments" },
  { value: "lists", label: "Passenger lists" },
  { value: "setup", label: "Setup" },
] as const;

export default async function DepartureDetailsPage({ params, searchParams }: PageProps<"/admin/departures/[id]">) {

  const departureId = Number((await params).id);
  if (!isDatabaseId(departureId)) notFound();

  const user=await requireAdminPage("assign",departureId);
  const manager=user.role==="manager"||user.role==="owner";
  const coordinator=user.role==="coordinator";
  const visible=tabs.filter(t=>manager||t.value==="lists"||t.value==="assignments"||(!coordinator&&(t.value==="bookings"||t.value==="waitlist")));
  const [departure, query] = await Promise.all([
    db.orm.public.Departure.where({ id: departureId }).include("tour", (tour) => tour.select("title")).first(),
    searchParams,
  ]);
  if (!departure) notFound();

  const { guestStatus, guestPage, assignmentBooking } = query;
  const assignmentId = typeof assignmentBooking === "string" ? Number(assignmentBooking) : 0;
  const tab = visible.find(({ value }) => value === query.tab)?.value ??
    (coordinator || isDatabaseId(assignmentId) ? "assignments" : "bookings");
  const href = `/admin/departures/${departureId}`;
  const schedule = scheduleFields(departure);
  if (tab === "lists" && query.boarding === "1") {
    return (
      <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6">
        <Link href={href + "?tab=lists"} className="text-sm text-emerald-800 hover:underline print:hidden">
          ← Passenger lists
        </Link>
        <h1 className="mt-2 text-xl font-semibold">{departure.tour?.title ?? "Departure"}</h1>
        <p className="text-sm text-muted-foreground">
          {schedule.departureDate}{schedule.departureTime && " · " + schedule.departureTime} · Bangladesh time
        </p>
        <Boarding key={departureId} id={departureId} manager={manager} />
      </main>
    );
  }
  const bookingsQuery = new URLSearchParams({ tab: "bookings" });
  if (typeof guestStatus === "string") bookingsQuery.set("guestStatus", guestStatus);
  if (typeof guestPage === "string") bookingsQuery.set("guestPage", guestPage);
  const assignmentsQuery = new URLSearchParams(bookingsQuery);
  assignmentsQuery.set("tab", "assignments");
  const allAssignments = `${href}?${assignmentsQuery}`;

  const selectedBooking = tab === "assignments" && isDatabaseId(assignmentId) ? await db.orm.public.Booking
    .where({ id: assignmentId, departureId, status: "CONFIRMED" }).select("id", "bookingNumber").first() : null;
  const [pricing, hasHistory, lodging] = tab === "setup" ? await Promise.all([
    db.orm.public.DeparturePricing.where({ departureId }).first(),
    departureHasHistory(departureId),
    checkoutLodgingSetting(departureId),
  ]) : [null, false, null] as const;

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      {query.tab === undefined && <LegacyAssignmentLink />}
      <header className="space-y-2">
        <Link href={manager?"/admin/departures":"/admin"} className="text-sm text-muted-foreground hover:underline print:hidden">← {manager?"Back to departures":"Dashboard"}</Link>
        <h1 className="text-2xl font-semibold">{departure.tour?.title ?? "Departure"}</h1>
        <p className="text-sm text-muted-foreground">
          {schedule.departureDate}{schedule.departureTime && ` at ${schedule.departureTime} (Bangladesh time)`}
        </p>
        {manager && <Link className="inline-block text-sm underline print:hidden" href={"/admin/tours/"+departure.tourId}>Tour launch checklist</Link>}
      </header>
      {manager && <div className="mt-3"><DuplicateForm tourId={departure.tourId} departureId={departureId}/></div>}
      {coordinator && <details className="mt-4 print:hidden"><summary className="cursor-pointer font-semibold">Trip instructions</summary><GuideEditor id={departureId} departure /></details>}

      <nav aria-label="Departure sections" className="mt-4 grid grid-cols-2 gap-1.5 border-b pb-3 sm:flex sm:flex-wrap print:hidden">
        {visible.map(({ value, label }) => {
          const query = new URLSearchParams(bookingsQuery);
          query.set("tab", value);
          if (value === "assignments" && selectedBooking) query.set("assignmentBooking", String(selectedBooking.id));
          return <Link key={value} href={`${href}?${query}`} aria-current={tab === value ? "page" : undefined}
            className={`${adminLink} ${tab === value ? "border-foreground bg-muted" : ""}`}>{label}</Link>;
        })}
        {(manager||coordinator)&&<Link href={href+"/review"} className={adminLink}>{manager?"Trip review":"Trip notes"}</Link>}
        {(manager||coordinator)&&<Link href={href+"/expenses"} className={adminLink}>{coordinator?"Submit expense":"Expenses"}</Link>}
      </nav>

      {tab === "waitlist" && <WaitList id={departureId} />}
      {tab === "lists" && <>
        <Link className="mt-4 inline-flex rounded-lg bg-[#14654e] px-4 py-2 text-sm font-semibold text-white print:hidden"
          href={href + "?tab=lists&boarding=1"}>Passenger check-in</Link>
        <PassengerLists departureId={departureId} trip={`${departure.tour?.title ?? "Departure"} · ${schedule.departureDate}`} />
      </>}

      {tab === "bookings" && <GuestReservations lodgingAvailable={await lodgingHoldSchemaAvailable()}
        departureId={departureId} requestedStatus={guestStatus} requestedPage={guestPage} />}

      {tab === "assignments" && (
        <>
          {selectedBooking && <p className="mt-4 text-sm">
            Assignments for <strong>{selectedBooking.bookingNumber}</strong>.{" "}
            <Link className="underline" href={allAssignments}>Show all bookings</Link>
          </p>}
          <nav aria-label="Jump to assignments" className="mt-4 flex flex-wrap gap-4 text-sm underline underline-offset-4">
            <a href="#departure-vehicles">Bus seats</a>
            <a href="#departure-hotel-stays">Hotel rooms</a>
          </nav>
          <section id="departure-vehicles" aria-label="Bus seat assignments" className="scroll-mt-4">
            <DepartureVehicles key={`seat-assignments-${departureId}-${selectedBooking?.id ?? "all"}`}
              departureId={departureId} bookingId={selectedBooking?.id} canManage={manager} mode="assignments" />
          </section>
          <section id="departure-hotel-stays" aria-label="Hotel room assignments" className="scroll-mt-4">
            <DepartureHotelStays key={`room-assignments-${departureId}-${selectedBooking?.id ?? "all"}`}
              departureId={departureId} bookingId={selectedBooking?.id} canManage={manager} mode="assignments" />
          </section>
        </>
      )}

      {lodging && (
        <div className="mt-5">
          <DepartureSettingsForm id={departureId} initialSchedule={schedule} initialUpdatedAt={departure.updatedAt}
            initialVisible={departure.customerVisible} initialOpen={departure.bookingOpen} hasHistory={hasHistory} />
          {lodging.available && <LodgingHoldSettings key={`lodging-${departureId}`} departureId={departureId} initialEnabled={lodging.enabled} />}
          <GuideEditor id={departureId} departure />
          <div id="pricing"><PricingForm key={departureId} departureId={departureId} initialPricing={pricing && {
            adultFare: pricing.adultFare, childFare: pricing.childFare, childFeeEnabled: pricing.childFeeEnabled,
          }} /></div>
          <div id="rooms"><RoomOptionsForm key={`rooms-${departureId}`} departureId={departureId} /></div>
          <section id="departure-vehicles" aria-label="Vehicle setup" className="scroll-mt-4">
            <DepartureVehicles key={`vehicle-setup-${departureId}`} departureId={departureId} mode="setup" />
          </section>
          <section id="departure-hotel-stays" aria-label="Hotel stay setup" className="scroll-mt-4">
            <DepartureHotelStays key={`hotel-setup-${departureId}`} departureId={departureId} mode="setup" />
          </section>
        </div>
      )}
    </main>
  );
}
