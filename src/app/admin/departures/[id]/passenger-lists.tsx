import { db } from "@/prisma/db";
import { localDepartureDay } from "@/lib/departure-schedule";
import { passengerNeedsSeat } from "@/lib/seat-eligibility";
import ListViewer from "./list-viewer";

export default async function PassengerLists({ departureId, trip }: { departureId: number; trip: string }) {
  const [bookings, fleet, stays] = await Promise.all([
    db.orm.public.Booking.where({departureId}).where(b=>b.status.in(["CONFIRMED","COMPLETED"]))
      .select("bookingNumber", "guestContactPhone", "childFeeEnabledAtBooking", "roomOptionId")
      .include("customer", customer => customer.select("phone"))
      .include("passengers", guests => guests.select("id", "name", "phone", "passengerType")
        .include("seatAssignment", assignment => assignment.select("departureId", "vehicleId")
          .include("seat", seat => seat.select("seatNumber", "rowNumber", "columnNumber")))
        .include("roomAssignments", rooms => rooms.select("hotelStayId")
          .include("room", room => room.select("roomNumber"))))
      .orderBy(booking => booking.id.asc()).all(),
    db.orm.public.DepartureVehicle.where({ departureId }).select("vehicleId", "displayName")
      .include("vehicle", vehicle => vehicle.select("name", "registrationNumber"))
      .orderBy([bus => bus.displayOrder.asc(), bus => bus.id.asc()]).all(),
    db.orm.public.HotelStay.where({ departureId }).select("id", "checkInDate", "checkOutDate")
      .include("hotel", hotel => hotel.select("name"))
      .orderBy([stay => stay.checkInDate.asc(), stay => stay.id.asc()]).all(),
  ]);

  const guests = bookings.flatMap(booking => booking.passengers.map(person => {
    const seat = person.seatAssignment?.departureId === departureId ? person.seatAssignment : null;
    return {
      id: person.id, name: person.name, type: person.passengerType, reference: booking.bookingNumber,
      phone: person.phone || booking.guestContactPhone || booking.customer?.phone || "",
      contactOnly: !person.phone,
      needsSeat: passengerNeedsSeat(person.passengerType, booking.childFeeEnabledAtBooking),
      vehicleId: seat?.vehicleId, seat: seat?.seat?.seatNumber,
      row: seat?.seat?.rowNumber, column: seat?.seat?.columnNumber,
      lodging: booking.roomOptionId !== null,
      rooms: Object.fromEntries(person.roomAssignments.map(a => [a.hotelStayId, a.room?.roomNumber])),
    };
  }));

  return <ListViewer key={departureId} trip={trip} guests={guests}
    buses={fleet.map(bus => ({
      id: bus.vehicleId,
      label: [bus.displayName || bus.vehicle?.name, bus.vehicle?.registrationNumber].filter(Boolean).join(" · ") || `Vehicle ${bus.vehicleId}`,
    }))}
    stays={stays.map(stay => ({
      id: stay.id,
      label: `${stay.hotel?.name ?? "Hotel"} · ${localDepartureDay(stay.checkInDate)} – ${localDepartureDay(stay.checkOutDate)}`,
    }))} />;
}
