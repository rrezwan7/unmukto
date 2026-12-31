import "server-only";
import { db } from "@/prisma/db";

export function ownedBookings(customerAccountId: number, bookingId?: number) {
  return db.orm.public.CustomerBooking.where(bookingId === undefined ? { customerAccountId } : { customerAccountId, bookingId })
    .include("booking", (booking) => booking.select("changeFees", "bookingNumber", "status", "totalAmount", "paidAmount", "dueAmount", "holdExpiresAt", "departureId", "childFeeEnabledAtBooking", "roomOptionId")
      .include("discount", (d) => d.select("couponCode", "original", "amount"))
      .include("passengers", passengers => passengers.select("id", "name", "passengerType")
        .include("seatAssignment", seat => seat.select("departureId")
          .include("seat", row => row.select("seatNumber"))
          .include("departureVehicle", allocation => allocation.select("visibleToCustomer", "displayName")
            .include("vehicle", vehicle => vehicle.select("name"))))
        .include("roomAssignments", rooms => rooms.select("hotelStayId")
          .include("room", room => room.select("roomNumber"))))
      .include("departure", (departure) => departure.select("tourId", "departureDate", "departureTime", "returnDate", "returnTime")
        .include("hotelStays", stays => stays.select("id", "checkInDate")
          .include("hotel", hotel => hotel.select("name")).orderBy(stay => stay.checkInDate.asc()))
        .include("tour", (tour) => tour.select("title", "coverImage", "slug"))))
    .orderBy((link) => link.bookingId.desc())
    .all();
}
