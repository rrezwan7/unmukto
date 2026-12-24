import {requireAdminPage} from "@/lib/admin-auth";
import { releasedCouponNote } from "@/lib/offers-server";
import { bookingBalance, takaLabel } from "@/lib/dashboard-summary";
import { BookingStatus } from "../../booking-status";
import Link from "next/link";
import { Temporal } from "temporal-polyfill";
import { or } from "@prisma/orm-postgres/orm-client";
import { db } from "@/prisma/db";
import { localDepartureDay } from "@/lib/departure-schedule";
import { passengerNeedsSeat } from "@/lib/reservation-inventory";
import { confirmGuestBooking } from "./confirm-guest-booking";
import ManualConfirmationForm from "./manual-confirmation-form";
import { reservationReleaseAvailable } from "@/lib/reservation-release";
import { releaseReservation } from "./release-reservation";
import ReservationReleaseForm from "./reservation-release-form";
import { ActionForm } from "@/components/action-form";
import { Input } from "@/components/ui/input";
import { tourPaymentsAvailable } from "@/lib/tour-payment-policy";
import { takaMinor } from "@/lib/tour-payment-rules";
import { reviewPayment } from "./review-payment";

const filters = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "balances", label: "Balances due" },
  { value: "expired", label: "Expired" },
  { value: "cancelled", label: "Cancelled" },
] as const;

const pageSize = 25;
const deadlineFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});
const roomLabels = { SHARED: "Shared", COUPLE: "Couple", PRIVATE: "Private" };
const passengerLabels = { ADULT: "Adult", CHILD: "Child", INFANT: "Infant" };

async function loadReservations(departureId: number, filter: string, page: number, bookingId?: number) {
  const now = Temporal.Now.instant();
  const departureBookings = db.orm.public.Booking.where({ departureId });
  let query = bookingId ? departureBookings.where({ id: bookingId }) : departureBookings;

  switch (filter) {
    case "pending":
      query = query.where({ status: "PENDING" })
        .where((booking) => or(booking.holdExpiresAt.isNull(), booking.holdExpiresAt.gt(now)));
      break;
    case "expired":
      query = query.where({ status: "PENDING" }).where((booking) => booking.holdExpiresAt.lte(now));
      break;
    case "confirmed":
      query = query.where({ status: "CONFIRMED" });
      break;
    case "balances":
      query = query.where({ status: "CONFIRMED" }).where((booking) => booking.dueAmount.gt("0"));
      break;
    case "cancelled":
      query = query.where({ status: "CANCELLED" });
      break;
  }

  const bookings = await query
    .select("id", "bookingNumber", "status", "guestContactName", "guestContactPhone",
      "guestContactEmail", "totalAmount", "paidAmount", "dueAmount", "holdExpiresAt", "confirmedAt", "confirmedByGithubId",
      "childFeeEnabledAtBooking", "roomOptionId", "reservationKey", "customerId")
    .include("discount", (d) => d.select("couponCode", "original", "amount"))
    .include("customer", (customer) => customer.select("name", "phone", "email"))
    .include("roomOption", (room) => room.select("roomType"))
    .include("passengers", (passengers) => passengers.select("id", "name", "passengerType")
      .include("seatAssignment", (assignment) => assignment.select("departureId"))
      .include("roomAssignments", (assignments) => assignments.select("hotelStayId"))
      .orderBy((passenger) => passenger.id.asc()))
    .orderBy((booking) => booking.id.desc())
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize)
    .all();

  const currentPage = bookings.slice(0, pageSize);
  const scheduledStays = currentPage.some((booking) => booking.status === "CONFIRMED" && booking.roomOptionId !== null)
    ? await db.orm.public.HotelStay.where({ departureId }).select("id", "checkInDate", "checkOutDate")
      .include("hotel", (hotel) => hotel.select("name"))
      .orderBy([(stay) => stay.checkInDate.asc(), (stay) => stay.id.asc()]).all()
    : [];
  const stays = scheduledStays.map((stay) => ({
    id: stay.id,
    hotel: stay.hotel?.name ?? "Hotel stay",
    checkIn: localDepartureDay(stay.checkInDate).toString(),
    checkOut: localDepartureDay(stay.checkOutDate).toString(),
  }));

  return {
    hasNextPage: bookings.length > pageSize,
    bookings: currentPage.map((booking) => {
      const expired = booking.status === "PENDING" && booking.holdExpiresAt !== null &&
        Temporal.Instant.compare(booking.holdExpiresAt, now) <= 0;
      return {
        ...booking,
        reviewStatus: expired ? "EXPIRED" : booking.status,
        progress: booking.status === "CONFIRMED" ? assignmentProgress(booking, stays, departureId) : null,
      };
    }),
  };
}

type ReservationPassenger = {
  passengerType: string;
  seatAssignment: { departureId: number } | null;
  roomAssignments: { hotelStayId: number }[];
};

type ReservationStay = {
  id: number;
  hotel: string;
  checkIn: string;
  checkOut: string;
};

function assignmentProgress(booking: {
  childFeeEnabledAtBooking: boolean;
  roomOptionId: number | null;
  passengers: ReservationPassenger[];
}, stays: ReservationStay[], departureId: number) {
  const seatPassengers = booking.passengers.filter((passenger) =>
    passengerNeedsSeat(passenger.passengerType, booking.childFeeEnabledAtBooking));
  const assignedSeats = seatPassengers.filter((passenger) => passenger.seatAssignment?.departureId === departureId).length;

  if (booking.roomOptionId === null) {
    return { assignedSeats, requiredSeats: seatPassengers.length, roomProgress: null };
  }

  const roomAssignments = new Map<number, number>();
  for (const passenger of booking.passengers) {
    for (const { hotelStayId } of passenger.roomAssignments) {
      roomAssignments.set(hotelStayId, (roomAssignments.get(hotelStayId) ?? 0) + 1);
    }
  }

  return {
    assignedSeats,
    requiredSeats: seatPassengers.length,
    roomProgress: {
      passengers: booking.passengers.length,
      stays: stays.map((stay) => ({
        ...stay,
        assigned: roomAssignments.get(stay.id) ?? 0,
      })),
    },
  };
}

type AssignmentProgress = ReturnType<typeof assignmentProgress>;

function AssignmentSummary({ progress }: { progress: AssignmentProgress }) {
  const { assignedSeats, requiredSeats, roomProgress } = progress;
  const completed = roomProgress?.stays.filter((stay) => stay.assigned === roomProgress.passengers).length;
  const rooms = roomProgress ? "No hotel stays scheduled" : "No room requested";

  return (
    <span className="ml-2 inline-flex flex-wrap gap-x-3 text-xs font-normal text-muted-foreground">
      <span>{requiredSeats ? `Bus seats ${assignedSeats} of ${requiredSeats}` : "No bus seats required"}</span>
      <span>{roomProgress?.stays.length ? `Hotel stays ${completed} of ${roomProgress.stays.length} complete` : rooms}</span>
    </span>
  );
}

function RoomAssignmentsByStay({ progress }: { progress: AssignmentProgress["roomProgress"] }) {
  if (!progress?.stays.length) return null;
  return (
    <div>
      <h3 className="font-medium">Room assignments by stay</h3>
      <ul className="mt-1 grid gap-1">
        {progress.stays.map((stay) => (
          <li key={stay.id}>
            {stay.hotel} <span className="text-muted-foreground">· {stay.checkIn} to {stay.checkOut}</span>
            <span> · {stay.assigned} of {progress.passengers} passengers assigned</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ReleaseRecord({ release }: { release: { reason: string; adminGithubId: string; releasedAt: string } | undefined }) {
  if (!release) return null;
  const time = Temporal.Instant.from(release.releasedAt);
  return (
    <dl className="mt-4 space-y-1 rounded-md border p-3">
      <dt className="font-semibold">Unpaid hold released</dt>
      <dd><time dateTime={release.releasedAt}>{deadlineFormat.format(time.epochMilliseconds)}</time> (Bangladesh time)</dd>
      <dd>Operator {release.adminGithubId}</dd>
      <dd className="wrap-anywhere whitespace-pre-wrap">{release.reason}</dd>
    </dl>
  );
}

export default async function GuestReservations({
  departureId,
  requestedStatus,
  requestedPage,
  lodgingAvailable,
  bookingId,
}: {
  departureId: number;
  requestedStatus?: string | string[];
  requestedPage?: string | string[];
  lodgingAvailable: boolean;
  bookingId?: number;
}) {
  const operator=await requireAdminPage("bookings");
  const finance=operator.role!=="booking", operations=operator.role!=="accountant";
  const status = filters.find(({ value }) => value === requestedStatus)?.value ?? "all";
  const pageNumber = typeof requestedPage === "string" ? Number(requestedPage) : 1;
  const page = Number.isSafeInteger(pageNumber) && pageNumber >= 1 && pageNumber <= 1_000_000
    ? pageNumber : 1;
  const [{ bookings, hasNextPage }, canRelease, canReviewPayments] = await Promise.all([
    loadReservations(departureId, status, page, bookingId),
    reservationReleaseAvailable(),
    tourPaymentsAvailable(),
  ]);
  const bookingIds = bookings.map(({ id }) => id);
  const paymentTerms = canReviewPayments && bookingIds.length
    ? await db.orm.public.BookingPaymentTerms.where((terms) => terms.bookingId.in(bookingIds)).all()
    : [];
  const termsById = new Map(paymentTerms.map((terms) => [terms.bookingId, terms]));
  const paymentIds = paymentTerms.map(({ bookingId }) => bookingId);
  const payments = paymentIds.length
    ? await db.orm.public.Payment.where((payment) => payment.bookingId.in(paymentIds)).orderBy((payment) => payment.id.desc()).all()
    : [];
  const cancelledIds = bookings.filter((booking) => booking.status === "CANCELLED").map((booking) => booking.id);
  const releases = canRelease && cancelledIds.length
    ? await db.orm.public.ReservationRelease.where((release) => release.bookingId.in(cancelledIds)).all()
    : [];
  const releaseByBooking = new Map(releases.map((release) => [release.bookingId, release]));
  const pendingIds = bookings.filter((booking) => booking.reviewStatus === "PENDING").map((booking) => booking.id);
  const heldRooms = lodgingAvailable && pendingIds.length > 0
    ? await db.orm.public.BookingRoomHold.where((hold) => hold.bookingId.in(pendingIds)).select("bookingId").all()
    : [];
  const bookingsWithHeldRooms = new Set(heldRooms.map((hold) => hold.bookingId));
  const href = (filter: typeof status, pageNumber = 1) =>
    `/admin/departures/${departureId}?tab=bookings&guestStatus=${filter}&guestPage=${pageNumber}#guest-reservations`;
  const assignmentHref = (bookingId: number, section: string) =>
    `/admin/departures/${departureId}?tab=assignments&guestStatus=${status}&guestPage=${page}&assignmentBooking=${bookingId}#${section}`;
  const staysHref = `/admin/departures/${departureId}?tab=assignments&guestStatus=${status}&guestPage=${page}#departure-hotel-stays`;

  return (
    <section id="guest-reservations" className="my-6 scroll-mt-4 rounded-lg border p-6" aria-labelledby="guest-reservations-heading">
      <h2 id="guest-reservations-heading" className="text-lg font-semibold">Reservations</h2>
      {!bookingId && <nav aria-label="Filter reservations" className="mt-3 flex flex-wrap gap-1.5">
        {filters.map(({ value, label }) => (
          <Link
            key={value}
            href={href(value)}
            aria-current={status === value ? "page" : undefined}
            className={`rounded-md border px-2.5 py-1.5 text-sm ${status === value
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border hover:bg-muted"}`}
          >
            {label}
          </Link>
        ))}
      </nav>}

      {bookings.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No reservations in this view.</p>
      ) : (
        <ul className="mt-4 divide-y">
          {bookings.map((booking) => {
            const terms = termsById.get(booking.id);
            const history = payments.filter((payment) => payment.bookingId === booking.id);
            const pending = history.find((payment) => payment.status === "PENDING");
            const balance = status === "balances"
              ? bookingBalance(booking.dueAmount, history.filter(payment => payment.status === "PENDING")) : null;
            const webReservation = Boolean(booking.reservationKey) && booking.customerId === null;
            return (
            <li key={booking.id} className="py-3 text-sm">
              <details open={bookingId ? true : undefined}>
                <summary className="cursor-pointer rounded-sm font-medium focus-visible:outline-ring">
                  {booking.bookingNumber}{" "}
                  <BookingStatus status={booking.reviewStatus} paymentPending={Boolean(pending)} />
                  {balance && (
                    <span className="mt-1 block text-sm">
                      Still to collect {takaLabel(balance.outstanding)}
                      {balance.underReview > 0 && ` · Awaiting verification ${takaLabel(balance.underReview)}`}
                    </span>
                  )}
                  {booking.progress && <AssignmentSummary progress={booking.progress} />}
                </summary>
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  <dl className="grid gap-2">
                    <div>
                      <dt className="text-muted-foreground">Contact</dt>
                      <dd>{booking.guestContactName ?? booking.customer?.name}</dd>
                      <dd>{booking.guestContactPhone ?? booking.customer?.phone}</dd>
                      <dd className="wrap-anywhere">{booking.guestContactEmail ?? booking.customer?.email}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Requested room</dt>
                      <dd>{booking.roomOption ? roomLabels[booking.roomOption.roomType] : "None recorded"}</dd>
                      {bookingsWithHeldRooms.has(booking.id) && <dd>Rooms held at checkout for every stay</dd>}
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Quoted total / paid</dt>
                      <dd>৳{booking.totalAmount} / ৳{booking.paidAmount}</dd>
                      {booking.discount && <dd className="text-emerald-700">৳{booking.discount.original} − ৳{booking.discount.amount} · {booking.discount.couponCode ?? "Group discount"}</dd>}
                      {(takaMinor(booking.dueAmount) ?? BigInt(0)) > BigInt(0) && <dd>Balance due ৳{booking.dueAmount}</dd>}
                    </div>
                    {(booking.reviewStatus === "PENDING" || booking.reviewStatus === "EXPIRED") && booking.holdExpiresAt && (
                      <div>
                        <dt className="text-muted-foreground">Hold deadline (Bangladesh time)</dt>
                        <dd><time dateTime={booking.holdExpiresAt.toString()}>{deadlineFormat.format(booking.holdExpiresAt.epochMilliseconds)}</time></dd>
                      </div>
                    )}
                    {booking.confirmedAt && (
                      <div>
                        <dt className="text-muted-foreground">Manually confirmed (Bangladesh time)</dt>
                        <dd><time dateTime={booking.confirmedAt.toString()}>{deadlineFormat.format(booking.confirmedAt.epochMilliseconds)}</time></dd>
                        {booking.confirmedByGithubId && <dd>Operator {booking.confirmedByGithubId}</dd>}
                      </div>
                    )}
                  </dl>
                  <div>
                    <h3 className="font-medium">Passengers ({booking.passengers.length})</h3>
                    <ul className="mt-1 grid gap-1">
                      {booking.passengers.map((passenger) => (
                        <li className="wrap-anywhere" key={passenger.id}>
                          {passenger.name} <span className="text-muted-foreground">· {passengerLabels[passenger.passengerType]}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                {operations && webReservation && booking.reviewStatus === "PENDING" && booking.holdExpiresAt && ((!terms && finance) || takaMinor(booking.totalAmount) === BigInt(0)) && (
                  <ManualConfirmationForm
                    confirm={confirmGuestBooking.bind(null, departureId, booking.id)}
                    total={booking.totalAmount}
                    hasRoomRequest={booking.roomOption !== null}
                    staysHref={staysHref}
                  />
                )}
                {operations && webReservation && canRelease && !history.length && booking.reviewStatus === "PENDING" && booking.holdExpiresAt && /^0+(?:\.0+)?$/.test(booking.paidAmount) && (
                  <ReservationReleaseForm release={releaseReservation.bind(null, departureId, booking.id)} />
                )}
                {operations && webReservation && canRelease && booking.holdExpiresAt && booking.reviewStatus === "PENDING" && history.length > 0 && (
                  <p className="mt-4 rounded-md border bg-muted p-3">
                    This hold cannot be released because the booking has payment history.
                    {pending && " Review the pending payment below."}
                  </p>
                )}
                {webReservation && booking.reviewStatus === "EXPIRED" && (
                  <p className="mt-4 text-muted-foreground">
                    The hold has expired. There are no seats or rooms to release.
                  </p>
                )}
                <ReleaseRecord release={releaseByBooking.get(booking.id)} />
                {finance && history.length > 0 && (
                  <div className="mt-3 space-y-2 rounded-md border p-3">
                    <h3 className="font-semibold">Payment history</h3>
                    <ul className="space-y-1">
                      {history.map((payment) => <li key={payment.id} className="break-all">
                        {payment.method} · ৳{payment.amount} · {payment.referenceNumber} · {payment.status}
                        {payment.notes && <p>{payment.notes}</p>}
                      </li>)}
                    </ul>
                    {pending && <ActionForm key={pending.id} action={reviewPayment.bind(null, departureId, booking.id, pending.id)} submit="Record payment decision">
                      {pending.notes !== releasedCouponNote && <p>{booking.reviewStatus === "EXPIRED" ? "The hold expired. Approval rechecks availability." : "Match the amount and transaction ID against your merchant or bank record."}</p>}
                      <label className="block">Decision
                        <select className="ml-2 rounded border p-1" name="decision" defaultValue="" required>
                          <option value="" disabled>Select decision</option>
                          {pending.notes !== releasedCouponNote && <option value="approve">Verify payment</option>}
                          <option value="reject">Reject unmatched submission</option>
                          <option value="returned">Record a full return already sent</option>
                        </select>
                      </label>
                      <label className="block">Verified amount (BDT)<Input name="paymentAmount" inputMode="decimal" /></label>
                      <label className="block">Verified transaction ID<Input name="paymentReference" maxLength={120} /></label>
                      {booking.roomOption && booking.status === "PENDING" && (
                        <div className="space-y-1">
                          {operations && <a className="underline" href={staysHref}>Review scheduled stays</a>}
                          <label className="flex gap-2"><input type="checkbox" name="lodgingVerified" />I verified lodging is available for every stay.</label>
                        </div>
                      )}
                      <label className="block">Refund reference (for returned transfers)<Input name="refundReference" maxLength={120} /></label>
                    </ActionForm>}
                  </div>
                )}
                {finance && terms?.refundAmount && (takaMinor(terms.refundAmount) ?? BigInt(0)) > BigInt(0) && (
                  <div className="mt-3 space-y-2 rounded-md border p-3">
                    <h3 className="font-semibold">Cancellation refund · ৳{terms.refundAmount}</h3>
                    {terms.refundedAt ? <p>Refund recorded · {terms.refundReference}</p> :
                      <ActionForm action={reviewPayment.bind(null, departureId, booking.id, null)} submit="Record completed refund">
                        <p>Return the refund through the original payment method, then record it here.</p>
                        <input type="hidden" name="decision" value="refund" />
                        <label className="block">Refunded amount (BDT)<Input name="refundAmount" inputMode="decimal" required /></label>
                        <label className="block">Refund reference<Input name="refundReference" maxLength={120} required /></label>
                      </ActionForm>}
                  </div>
                )}
                {operations && booking.progress && (
                  <div className="mt-4 space-y-3">
                    <RoomAssignmentsByStay progress={booking.progress.roomProgress} />
                    <div className="flex flex-wrap gap-4">
                      <Link className="underline" href={assignmentHref(booking.id, "departure-vehicles")}>Assign bus seats</Link>
                      <Link className="underline" href={assignmentHref(booking.id, "departure-hotel-stays")}>Assign hotel rooms</Link>
                    </div>
                  </div>
                )}
              </details>
            </li>
            );
          })}
        </ul>
      )}

      {(page > 1 || hasNextPage) && (
        <nav className="mt-3 flex flex-wrap items-center gap-4 text-sm" aria-label="Reservation pages">
          {page > 1 && <Link className="underline" href={href(status, page - 1)}>Previous</Link>}
          <span>Page {page}</span>
          {hasNextPage && page < 1_000_000 && <Link className="underline" href={href(status, page + 1)}>Next</Link>}
        </nav>
      )}
    </section>
  );
}
