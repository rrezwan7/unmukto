import { passengerNeedsSeat } from "./seat-eligibility";
import { takaMinor, takaString } from "./tour-payment-rules";

type ConfirmedBooking = {
  dueAmount: string;
  payments: { amount: string }[]; // Pending submissions only.
  childFeeEnabledAtBooking: boolean;
  roomOptionId: number | null;
  passengers: {
    passengerType: string;
    seatAssignment: { departureId: number } | null;
    roomAssignments: { hotelStayId: number }[];
  }[];
};

// Split each booking before summing so one transfer never covers another guest's balance.
export function bookingBalance(dueAmount: string, pending: { amount: string }[]) {
  const due = takaMinor(dueAmount) ?? BigInt(0);
  const underReview = pending.reduce((sum, p) => sum + (takaMinor(p.amount) ?? BigInt(0)), BigInt(0));
  return { outstanding: due > underReview ? due - underReview : BigInt(0), underReview };
}

export function summarizeTrip(trip: {
  id: number;
  hotelStays: { id: number }[];
  bookings: ConfirmedBooking[];
}) {
  let passengers = 0, seatsRequired = 0, seatsAssigned = 0;
  let guestsNeedingRooms = 0, guestsWithAllRooms = 0;
  let outstanding = BigInt(0), underReview = BigInt(0);
  const incompleteStays = new Set<number>();

  for (const booking of trip.bookings) {
    const balance = bookingBalance(booking.dueAmount, booking.payments);
    outstanding += balance.outstanding;
    underReview += balance.underReview;

    for (const guest of booking.passengers) {
      passengers++;
      if (passengerNeedsSeat(guest.passengerType, booking.childFeeEnabledAtBooking)) {
        seatsRequired++;
        if (guest.seatAssignment?.departureId === trip.id) seatsAssigned++;
      }
      if (booking.roomOptionId === null) continue;
      guestsNeedingRooms++;
      const assigned = new Set(guest.roomAssignments.map((room) => room.hotelStayId));
      let complete = trip.hotelStays.length > 0;
      for (const stay of trip.hotelStays) {
        if (!assigned.has(stay.id)) {
          incompleteStays.add(stay.id);
          complete = false;
        }
      }
      if (complete) guestsWithAllRooms++;
    }
  }

  const confirmedBookings = trip.bookings.length;
  const ready = passengers > 0 && seatsAssigned === seatsRequired && guestsWithAllRooms === guestsNeedingRooms
    && !outstanding && !underReview;
  return {
    passengers, confirmedBookings, seatsAssigned, seatsRequired, guestsNeedingRooms, guestsWithAllRooms,
    needsHotelStay: guestsNeedingRooms > 0 && !trip.hotelStays.length,
    incompleteStays: incompleteStays.size, outstanding, underReview, ready,
  };
}

const numbers = new Intl.NumberFormat("en-GB");

export function takaLabel(value: string | bigint) {
  const [whole, cents] = takaString(typeof value === "bigint" ? value : takaMinor(value) ?? BigInt(0)).split(".");
  return "৳" + numbers.format(BigInt(whole)) + (cents === "00" ? "" : "." + cents);
}

export function waitingTime(since: Date, now: number) {
  const minutes = Math.floor((now - since.getTime()) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return minutes + " min ago";
  if (minutes < 1440) return Math.floor(minutes / 60) + " hr ago";
  const days = Math.floor(minutes / 1440);
  return days + (days === 1 ? " day ago" : " days ago");
}
