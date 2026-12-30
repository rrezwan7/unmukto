import "server-only";
import { committedSeatCounts } from "@/lib/reservation-inventory";
import { localDepartureDay } from "@/lib/departure-schedule";

import type { Trip } from "./discovery";
import { tourPaymentsAvailable } from "./tour-payment-policy";

export type PublicDestination = {
  id: number;
  name: string;
  description: string | null;
  arrivalTime: string | null;
  departureTime: string | null;
};

export type PublicItinerary = {
  id: number;
  dayNumber: number;
  title: string;
  description: string | null;
  destinations: PublicDestination[];
};

export type PublicRoomOption = {
  id: number;
  roomType: "SHARED" | "COUPLE" | "PRIVATE";
  surcharge: string;
  maxAdults: number | null;
  maxChildren: number | null;
  maxOccupants: number | null;
  description: string | null;
};

export type PublicDeparture = {
  id: number;
  departureDate: string;
  departureTime: string | null;
  returnDate: string | null;
  returnTime: string | null;
  bookingOpen: boolean;
  pricing: {
    adultFare: string;
    childFeeEnabled: boolean;
    childFare: string;
  } | null;
  roomOptions: PublicRoomOption[];
  vehiclesSummary: string[];
  totalCapacity: number;
  availableSeats: number;
  isSoldOut: boolean;
  canWait: boolean;
};

export type PublicTourDetail = {
  tour: {
    id: number;
    title: string;
    slug: string;
    description: string | null;
    coverImage: string | null;
    durationLabel: string;
    coming: boolean;
  };
  itineraries: PublicItinerary[];
  departures: PublicDeparture[];
};

export async function getPublicTours(): Promise<Trip[]> {
  const { db } = await import("@/prisma/db");
  const orm = db.orm.public;
  const [rows, committed, defaults, policies] = await Promise.all([
    db.runtime().query(db.raw.sql`
      SELECT d.id, t.id AS "tourId", t.title, t.slug, t."coverImage" AS cover,
        d."bookingOpen" AS enabled, (t.publication='coming') AS coming, t."usePaymentDefaults" AS inherit,
        to_char(d."departureDate" AT TIME ZONE 'Asia/Dhaka','YYYY-MM-DD') AS date,
        coalesce((d."returnDate" AT TIME ZONE 'Asia/Dhaka')::date -
          (d."departureDate" AT TIME ZONE 'Asia/Dhaka')::date + 1,
          (SELECT count(*)::int FROM "Itinerary" WHERE "tourId"=t.id)) AS days,
        (SELECT coalesce(json_agg(s.name),'[]')::text FROM "Destination" s
          JOIN "Itinerary" i ON i.id=s."itineraryId" WHERE i."tourId"=t.id) AS stops,
        (SELECT count(*)::int FROM "DepartureVehicle" a
          JOIN "Vehicle" v ON v.id=a."vehicleId" AND v."isActive"
          JOIN "Seat" s ON s."seatLayoutId"=v."seatLayoutId" AND s."isAvailable"
          WHERE a."departureId"=d.id AND a."visibleToCustomer") AS capacity,
        EXISTS (SELECT 1 FROM "DepartureRoomOption" r
          WHERE r."departureId"=d.id AND r."isAvailable") AS rooms,
        (p."adultFare" + coalesce((SELECT min(r.surcharge) FROM "DepartureRoomOption" r
          WHERE r."departureId"=d.id AND r."isAvailable"),0))::text AS fare
      FROM "Departure" d JOIN "Tour" t ON t.id=d."tourId"
      LEFT JOIN "DeparturePricing" p ON p."departureId"=d.id
      WHERE t."isActive" AND t.publication IN ('published','coming') AND d."customerVisible" AND d."departureDate">statement_timestamp()
    `.returnsRow({
      id:"pg/int4@1", tourId:"pg/int4@1", title:"pg/text@1", slug:"pg/text@1",
      cover:{codecId:"pg/text@1",nullable:true}, rooms:"pg/bool@1",coming:"pg/bool@1",inherit:"pg/bool@1",enabled:"pg/bool@1", date:"pg/text@1",
      days:"pg/int4@1", stops:"pg/text@1", capacity:"pg/int4@1",
      fare:{codecId:"pg/text@1",nullable:true},
    }).build()),
    committedSeatCounts(),
    orm.PaymentDefaults.where({id:1}).select("minimumDeposit").first(),
    tourPaymentsAvailable().then(ready => ready ? orm.TourPaymentPolicy.select("tourId","minimumDeposit").all() : null),
  ]);
  const deposits = new Map(policies?.map(p=>[p.tourId,p.minimumDeposit]));
  return rows.map(({capacity,rooms,enabled,inherit,stops,fare:raw,...trip})=>{
    const seats = Math.max(0,capacity-(committed.get(trip.id)??0));
    const fare = raw===null ? null : Number(raw);
    const minimum = inherit ? defaults?.minimumDeposit : deposits.get(trip.tourId);
    const ready = !trip.coming && enabled && rooms && fare!==null && (!policies || fare===0 || minimum!==undefined);
    return {
      ...trip, seats, fare, stops:JSON.parse(stops) as string[],
      deposit:ready && fare && minimum ? Math.min(fare,minimum) : null,
      status:trip.coming ? "closed" : capacity>0 && !seats ? "full" : ready && seats>0 ? "open" : "closed",
    };
  });
}

export async function getPublicTourBySlug(
  slug: string, preview = false
): Promise<PublicTourDetail | null> {
  const { db } = await import("@/prisma/db");

  const tour = await db.orm.public.Tour
    .where({ slug })
    .first();

  if (!tour || (!preview && (!tour.isActive || !["published","coming"].includes(tour.publication)))) {
    return null;
  }

  const [itineraries, departures, pricingRecords, roomOptions, allocations, vehicles, seats, committedSeats] =
    await Promise.all([
      db.orm.public.Itinerary.where({ tourId: tour.id })
        .include("destinations", (stops) => stops.orderBy([(stop) => stop.displayOrder.asc(), (stop) => stop.id.asc()]))
        .orderBy((day) => day.dayNumber.asc())
        .all(),
      db.orm.public.Departure.where({ tourId: tour.id }).all(),
      db.orm.public.DeparturePricing.all(),
      db.orm.public.DepartureRoomOption.where({ isAvailable: true }).all(),
      db.orm.public.DepartureVehicle.where({ visibleToCustomer: true }).all(),
      db.orm.public.Vehicle.where({ isActive: true }).all(),
      db.orm.public.Seat.where({ isAvailable: true }).all(),
      committedSeatCounts(),
    ]);

  const now = Date.now();
  const visibleDepartures = departures.filter((d) => (preview || d.customerVisible) && d.departureDate.epochMilliseconds > now);

  const structuredItineraries: PublicItinerary[] = itineraries.map((it) => ({
    id: it.id,
    dayNumber: it.dayNumber,
    title: it.title,
    description: it.description,
    destinations: it.destinations.map((d) => ({
      id: d.id,
      name: d.name,
      description: d.description,
      arrivalTime: d.arrivalTime,
      departureTime: d.departureTime,
    })),
  }));

  // Sort departures chronologically
  visibleDepartures.sort((a, b) => {
    const aTime = a.departureDate.epochNanoseconds;
    const bTime = b.departureDate.epochNanoseconds;
    if (aTime < bTime) return -1;
    if (aTime > bTime) return 1;
    return a.id - b.id;
  });

  const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));

  const seatCountByLayout = new Map<number, number>();
  for (const s of seats) {
    seatCountByLayout.set(
      s.seatLayoutId,
      (seatCountByLayout.get(s.seatLayoutId) ?? 0) + 1
    );
  }

  const pricingByDeparture = new Map(
    pricingRecords.map((p) => [p.departureId, p])
  );

  const roomOptionsByDeparture = new Map<number, typeof roomOptions>();
  for (const ro of roomOptions) {
    const list = roomOptionsByDeparture.get(ro.departureId) ?? [];
    list.push(ro);
    roomOptionsByDeparture.set(ro.departureId, list);
  }

  const allocationsByDeparture = new Map<number, typeof allocations>();
  for (const alloc of allocations) {
    const list = allocationsByDeparture.get(alloc.departureId) ?? [];
    list.push(alloc);
    allocationsByDeparture.set(alloc.departureId, list);
  }

  const structuredDepartures: PublicDeparture[] = visibleDepartures.map((dep) => {
    const pricing = pricingByDeparture.get(dep.id);
    const depRooms = roomOptionsByDeparture.get(dep.id) ?? [];
    depRooms.sort((a, b) => a.displayOrder - b.displayOrder || a.id - b.id);

    const depAllocations = allocationsByDeparture.get(dep.id) ?? [];
    let depCapacity = 0;
    const vehiclesSummary: string[] = [];

    for (const alloc of depAllocations) {
      const v = vehicleMap.get(alloc.vehicleId);
      if (v) {
        const name = alloc.displayName || v.name;
        vehiclesSummary.push(name);
        if (v.seatLayoutId) {
          depCapacity += seatCountByLayout.get(v.seatLayoutId) ?? 0;
        }
      }
    }

    const assignedCount = committedSeats.get(dep.id) ?? 0;
    const availableSeats = Math.max(0, depCapacity - assignedCount);
    const isSoldOut = depCapacity > 0 && availableSeats === 0;

    return {
      id: dep.id,
      departureDate: localDepartureDay(dep.departureDate).toString(),
      departureTime: dep.departureTime,
      returnDate: dep.returnDate ? localDepartureDay(dep.returnDate).toString() : null,
      returnTime: dep.returnTime,
      bookingOpen: !preview && tour.publication === "published" && dep.bookingOpen && availableSeats > 0 && dep.departureDate.epochMilliseconds > Date.now(),
      pricing: pricing
        ? {
            adultFare: pricing.adultFare.toString(),
            childFeeEnabled: pricing.childFeeEnabled,
            childFare: pricing.childFare.toString(),
          }
        : null,
      roomOptions: depRooms.map((r) => ({
        id: r.id,
        roomType: r.roomType,
        surcharge: r.surcharge.toString(),
        maxAdults: r.maxAdults,
        maxChildren: r.maxChildren,
        maxOccupants: r.maxOccupants,
        description: r.description,
      })),
      vehiclesSummary,
      totalCapacity: depCapacity,
      availableSeats,
      isSoldOut,
      canWait: !preview && isSoldOut && tour.publication === "published" && dep.bookingOpen && !!pricing && depRooms.length > 0,
    };
  });

  const daysCount = structuredItineraries.length;
  const durationLabel =
    daysCount > 0
      ? `${daysCount} দিন ${Math.max(1, daysCount - 1)} রাত`
      : "যাত্রার তারিখ অনুযায়ী";

  return {
    tour: {
      id: tour.id,
      title: tour.title,
      slug: tour.slug,
      description: tour.description,
      coverImage: tour.coverImage,
      coming: tour.publication === "coming",
      durationLabel,
    },
    itineraries: structuredItineraries,
    departures: structuredDepartures,
  };
}
