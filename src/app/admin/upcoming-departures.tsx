import Link from "next/link";
import { upcomingDepartureReadiness } from "@/lib/departure-readiness";
import { adminDate, adminLink } from "./booking-navigation";

const localDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" });

export function UpcomingDepartures({ departures }: {
  departures: Awaited<ReturnType<typeof upcomingDepartureReadiness>>;
}) {
  return (
    <section aria-labelledby="upcoming-departures" className="space-y-3 rounded-xl border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="upcoming-departures" className="text-lg font-semibold">Upcoming departures</h2>
        <p className="text-xs text-muted-foreground">Next 7 days · Bangladesh time</p>
      </div>
      {departures.length === 0 ? <p className="text-sm text-muted-foreground">No departures scheduled in the next 7 days.</p> : (
        <ul className="divide-y">
          {departures.map((trip) => {
            const href = `/admin/departures/${trip.id}`;
            const date = trip.hasDepartureTime ? adminDate : localDate;
            const hasWork = trip.seatsToAssign || trip.incompleteStays || trip.needsHotelStay || trip.balancesDue;
            return (
              <li key={trip.id} className="space-y-2 py-3 text-sm">
                <div className="flex flex-wrap items-baseline gap-x-3">
                  <Link href={href} className="font-semibold underline-offset-4 hover:underline">{trip.title}</Link>
                  <span className="text-muted-foreground">{date.format(trip.departure)}</span>
                </div>
                {hasWork ? <div className="flex flex-wrap gap-2">
                  {trip.seatsToAssign > 0 && <Link className={adminLink} href={`${href}?tab=assignments#departure-vehicles`}>
                    {trip.seatsToAssign} {trip.seatsToAssign === 1 ? "seat" : "seats"} to assign
                  </Link>}
                  {trip.incompleteStays > 0 && <Link className={adminLink} href={`${href}?tab=assignments#departure-hotel-stays`}>
                    {trip.incompleteStays} incomplete hotel {trip.incompleteStays === 1 ? "stay" : "stays"}
                  </Link>}
                  {trip.needsHotelStay && <Link className={adminLink} href={`${href}?tab=setup#departure-hotel-stays`}>Schedule a hotel stay</Link>}
                  {trip.balancesDue > 0 && <Link className={adminLink} href={`${href}?tab=bookings&guestStatus=balances#guest-reservations`}>
                    {trip.balancesDue} {trip.balancesDue === 1 ? "balance" : "balances"} due
                  </Link>}
                </div> : <p className="text-muted-foreground">{trip.confirmedBookings ? "Assignments complete and balances settled." : "No confirmed bookings."}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
