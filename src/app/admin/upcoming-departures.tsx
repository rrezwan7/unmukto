import Link from "next/link";
import { CheckCircle2, ChevronRight } from "lucide-react";
import type { upcomingDepartureReadiness } from "@/lib/departure-readiness";
import { takaLabel } from "@/lib/dashboard-summary";
import { adminDate, adminDay } from "./booking-navigation";

function TripLink({ href, label, value }: { href: string; label: string; value: string }) {
  return (
    <Link href={href} className="flex min-h-11 flex-wrap items-center justify-between gap-x-2 rounded-lg bg-[#f6f7f1] px-3 py-2 hover:bg-[#e9efe5]">
      {label}
      <span className="inline-flex items-center gap-1 font-semibold tabular-nums">{value}<ChevronRight size={15} aria-hidden /></span>
    </Link>
  );
}

export function UpcomingDepartures({ departures }: {
  departures: Awaited<ReturnType<typeof upcomingDepartureReadiness>>;
}) {
  return (
    <section aria-labelledby="upcoming-departures" className="min-w-0 rounded-xl border border-[#dce4da] bg-white p-4 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="upcoming-departures" className="scroll-mt-6 text-lg font-semibold">Upcoming departures</h2>
        <p className="text-xs text-[#506459]">Next 7 days</p>
      </div>
      {departures.length === 0 && <p className="mt-4 text-sm text-[#506459]">No trips scheduled in the next 7 days.</p>}
      <ul className="divide-y">
        {departures.map(trip => {
          const href = `/admin/departures/${trip.id}`;
          const balances = href + "?tab=bookings&guestStatus=balances#guest-reservations";
          const date = trip.hasDepartureTime ? adminDate : adminDay;
          return (
            <li key={trip.id} className="space-y-3 py-5 text-sm last:pb-0">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#506459]">{date.format(trip.departure)}</p>
                <h3 className="wrap-anywhere text-base font-semibold"><Link href={href} className="hover:underline">{trip.title}</Link></h3>
                <p>{trip.confirmedBookings
                  ? `${trip.passengers} ${trip.passengers === 1 ? "guest" : "guests"} · ${trip.confirmedBookings} confirmed ${trip.confirmedBookings === 1 ? "booking" : "bookings"}`
                  : "No confirmed bookings"}</p>
              </div>
              <div className="space-y-1.5">
                {trip.seatsRequired > 0 && <TripLink href={href + "?tab=assignments#departure-vehicles"}
                  label="Seats assigned" value={`${trip.seatsAssigned} / ${trip.seatsRequired}`} />}
                {trip.needsHotelStay ? <TripLink href={href + "?tab=setup#departure-hotel-stays"} label="No hotel scheduled" value="Add stay" />
                  : trip.guestsNeedingRooms > 0 && <TripLink href={href + "?tab=assignments#departure-hotel-stays"}
                    label="Guests with rooms at every stay" value={`${trip.guestsWithAllRooms} / ${trip.guestsNeedingRooms}`} />}
                {trip.incompleteStays > 0 && <p className="px-1 text-xs text-amber-900">
                  {trip.incompleteStays} hotel {trip.incompleteStays === 1 ? "stay needs" : "stays need"} room assignments
                </p>}
                {trip.outstanding > 0 && <TripLink href={balances} label="Still to collect" value={takaLabel(trip.outstanding)} />}
                {trip.underReview > 0 && <TripLink href={balances} label="Awaiting verification" value={takaLabel(trip.underReview)} />}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                {trip.ready && <span className="inline-flex items-center gap-1.5 font-medium text-emerald-800"><CheckCircle2 size={16} aria-hidden />Ready to depart</span>}
                {trip.confirmedBookings > 0 && <Link href={href + "?tab=lists"}
                  aria-label={`Passenger lists for ${trip.title} ${date.format(trip.departure)}`}
                  className="inline-flex min-h-10 items-center font-medium underline underline-offset-4">Passenger lists</Link>}
                <Link href={href} aria-label={`Manage trip ${trip.title} ${date.format(trip.departure)}`}
                  className="ml-auto inline-flex min-h-10 items-center rounded-lg border px-3 font-medium hover:bg-[#f6f7f1]">Manage trip</Link>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
