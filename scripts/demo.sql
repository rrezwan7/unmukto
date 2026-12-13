-- Run only through scripts/demo.sh, in one transaction on a fresh demo cluster.
DO $$
BEGIN
  IF current_database() <> 'unmukto_demo' OR current_user <> 'unmukto_demo'
    OR inet_server_addr() IS DISTINCT FROM '127.0.0.1'::inet OR inet_server_port() <> 55492
    OR EXISTS (SELECT FROM "Tour") OR EXISTS (SELECT FROM "Booking") THEN
    RAISE EXCEPTION 'An empty local Unmukto demo database is required';
  END IF;
END $$;
SET LOCAL TIME ZONE 'Asia/Dhaka';
-- Keep the three synthetic active holds available for a half-day demo.
-- Reservations made through checkout still use the normal 15-minute timer.
INSERT INTO "BookingSettings" (id,"guestBookingEnabled") VALUES (1,true);
INSERT INTO "Tour" (title,slug,description,"updatedAt") VALUES
 ('Sajek & Khagrachari','sajek-hills','পাহাড়ে সূর্যোদয়, মেঘ আর ঝরনা। দুই রাতের ভ্রমণ।',now()),
 ('Cox’s Bazar','coxs-bazar','সমুদ্রসৈকত ও মেরিন ড্রাইভ।',now()),
 ('Sreemangal tea trails','sreemangal','চা বাগান আর লাউয়াছড়ার পথে।',now()),
 ('Old Dhaka heritage walk','old-dhaka','পুরান ঢাকার ঐতিহ্যবাহী স্থাপনা ঘুরে দেখা।',now());
INSERT INTO "Itinerary" ("tourId","dayNumber",title,"updatedAt") VALUES
 (1,1,'Khagrachari waterfalls',now()),(1,2,'Sajek sunrise',now()),(1,3,'Return to Dhaka',now()),
 (2,1,'Beach sunset',now()),(2,2,'Marine Drive',now()),(3,1,'Tea gardens',now()),
 (3,2,'Forest walk',now()),(4,1,'Riverside walk',now());
INSERT INTO "Destination" ("itineraryId",name,"displayOrder","updatedAt") VALUES
 (1,'Alutila',1,now()),(1,'Richang Waterfall',2,now()),(2,'Konglak Hill',1,now()),
 (3,'Dhaka',1,now()),(4,'Laboni Beach',1,now()),(5,'Inani Beach',1,now()),
 (6,'Tea Museum',1,now()),(7,'Lawachara',1,now()),(8,'Ahsan Manzil',1,now());
INSERT INTO "TourPaymentPolicy" ("tourId","minimumDeposit","cancellationDays","refundPercent",bkash,nagad,rocket,"bankTransfer")
 SELECT id,500,1,60,'DEMO ONLY • Do not send money','DEMO ONLY • Do not send money',
 'DEMO ONLY • Do not send money','DEMO ONLY • Do not send money' FROM "Tour" WHERE id < 4;

INSERT INTO "Departure" ("tourId","departureDate","departureTime","returnDate","returnTime","updatedAt")
 SELECT tour, current_date + days + time '07:00','07:00',current_date + days + nights + time '20:00','20:00',now()
 FROM (VALUES (1,2,2),(2,5,1),(3,6,1),(4,1,0),(1,14,2),(2,22,1)) t(tour,days,nights);
INSERT INTO "DeparturePricing" ("departureId","adultFare","childFeeEnabled","childFare")
 SELECT id,CASE "tourId" WHEN 4 THEN 0 ELSE 1200 END, "tourId" <> 4,CASE "tourId" WHEN 4 THEN 0 ELSE 600 END FROM "Departure";
INSERT INTO "DepartureRoomOption" ("departureId","roomType","maxOccupants","displayOrder")
 SELECT id,'SHARED',4,1 FROM "Departure" WHERE id<>4 ORDER BY id;
INSERT INTO "DepartureRoomOption" ("departureId","roomType","maxOccupants",surcharge,"displayOrder")
 SELECT id,'COUPLE',2,500,2 FROM "Departure" WHERE id<>4;
INSERT INTO "SeatLayout" (name,"updatedAt") VALUES ('Tour coach · 24 seats',now()),('Mini coach · 12 seats',now());
INSERT INTO "Seat" ("seatLayoutId","seatNumber","rowNumber","columnNumber","isAvailable","updatedAt")
 SELECT l.id,chr(64+r)||c,r,c,NOT (r=6 AND c=4),now()
 FROM "SeatLayout" l CROSS JOIN LATERAL generate_series(1,CASE l.id WHEN 1 THEN 6 ELSE 3 END) r
 CROSS JOIN generate_series(1,4) c ORDER BY l.id,r,c;
INSERT INTO "Vehicle" (name,type,"registrationNumber","seatLayoutId","isActive","updatedAt") VALUES
 ('Meghna','COACH','DEMO-101',1,true,now()),('Padma','COACH','DEMO-102',1,true,now()),
 ('Surma','MINIBUS','DEMO-103',2,true,now()),('Reserve coach','COACH','DEMO-104',1,false,now());
INSERT INTO "DepartureVehicle" ("departureId","vehicleId","visibleToCustomer","displayName","displayOrder","updatedAt")
 SELECT d,v,true,CASE v WHEN 1 THEN 'Bus A · Meghna' WHEN 2 THEN 'Bus B · Padma' ELSE 'Mini · Surma' END,v,now()
 FROM (VALUES (1,1),(1,2),(2,1),(3,3),(4,3),(5,2),(6,1)) x(d,v);

INSERT INTO "Hotel" (name,location,"updatedAt") VALUES ('Hill Garden','Khagrachari',now()),
 ('Cloud House','Sajek',now()),('Sea Breeze','Cox’s Bazar',now()),('Tea Lodge','Sreemangal',now());
INSERT INTO "Room" ("hotelId","roomNumber","roomType",capacity,"updatedAt")
 SELECT h.id,(h.id*100+n)::text,CASE WHEN n=6 THEN 'COUPLE' ELSE 'SHARED' END,CASE WHEN n=6 THEN 2 ELSE 4 END,now()
 FROM "Hotel" h CROSS JOIN generate_series(1,6) n ORDER BY h.id,n;
INSERT INTO "HotelStay" ("departureId","hotelId","checkInDate","checkOutDate","updatedAt")
 SELECT d.id,h,d."departureDate"::date+night,d."departureDate"::date+night+1,now()
 FROM (VALUES (1,1,0),(1,2,1),(2,3,0),(5,1,0),(5,2,1),(6,3,0)) x(dep,h,night)
 JOIN "Departure" d ON d.id=dep ORDER BY d.id,night;
INSERT INTO "RoomAllotment" ("hotelStayId","roomId",places,"updatedAt")
 SELECT s.id,r.id,CASE WHEN r."roomType"='SHARED' THEN r.capacity ELSE 1 END,now()
 FROM "HotelStay" s JOIN "Room" r ON r."hotelId"=s."hotelId";
INSERT INTO "DepartureLodgingSettings" ("departureId","holdsEnabled") SELECT DISTINCT "departureId",true FROM "HotelStay";

-- Synthetic customers and reservation states. The 010 prefix is for sample contacts only.
INSERT INTO "Booking" ("bookingNumber","departureId","guestContactName","guestContactPhone","guestContactEmail",
 "reservationKey",status,"roomOptionId","totalAmount","paidAmount","dueAmount","adultFareAtBooking",
 "childFeeEnabledAtBooking","childFareAtBooking","holdExpiresAt","confirmedAt","createdAt")
 SELECT 'UM-DEMO-'||n,dep,guest,'01000000'||n,'guest'||n||'@example.test','demo-'||n,state,
 (SELECT id FROM "DepartureRoomOption" WHERE "departureId"=dep AND "roomType"='SHARED'),fare,paid,
 CASE WHEN state='CANCELLED' THEN 0 ELSE fare-paid END,CASE WHEN dep=4 THEN 0 ELSE 1200 END,
 dep<>4,CASE WHEN dep=4 THEN 0 ELSE 600 END,
 CASE WHEN state='PENDING' THEN now()+ttl*interval '1 minute' END,
 CASE WHEN paid>0 THEN now()-interval '1 day' END,now()-interval '2 days'
 FROM (VALUES
 (101,1,'Farhana Rahman','CONFIRMED',3000,2500,0),
 (102,1,'আরিফ হাসান','CONFIRMED',2400,2400,0),
 (103,1,'Tania Akter','CONFIRMED',2400,1200,0),
 (104,1,'Samir Khan','CONFIRMED',1200,1200,0),
 (105,2,'Nadia Karim','CONFIRMED',2400,2400,0),
 (106,3,'Imran Ahmed','CONFIRMED',1200,500,0),
 (107,1,'Sadia Islam','PENDING',1200,0,720),
 (108,2,'Rafi Chowdhury','PENDING',1200,0,-8),
 (109,4,'Ruma Das','PENDING',0,0,720),
 (110,2,'Nila Begum','CANCELLED',1200,1200,0),
 (111,3,'Salman Noor','CANCELLED',1200,1200,0),
 (112,5,'Zara Ali','PENDING',1200,0,720),
 (113,5,'Raihan Kabir','PENDING',1200,0,-10),
 (114,6,'Sami Haque','PENDING',1200,0,-15),
 (115,4,'Nusrat Roy','CANCELLED',0,0,0)
 ) x(n,dep,guest,state,fare,paid,ttl) ORDER BY n;
INSERT INTO "BookingPaymentTerms" ("bookingId","minimumDeposit","cancellationDays","refundPercent",bkash,nagad,rocket,"bankTransfer")
 SELECT b.id,t."minimumDeposit",t."cancellationDays",t."refundPercent",t.bkash,t.nagad,t.rocket,t."bankTransfer"
 FROM "Booking" b JOIN "Departure" d ON d.id=b."departureId" JOIN "TourPaymentPolicy" t ON t."tourId"=d."tourId";
UPDATE "BookingPaymentTerms" SET "cancelledAt"=now()-interval '2 hours',"refundAmount"=720 WHERE "bookingId" IN (10,11);
UPDATE "BookingPaymentTerms" SET "refundedAt"=now()-interval '1 hour',"refundReference"='DEMO-R111' WHERE "bookingId"=11;
INSERT INTO "ReservationRelease" ("bookingId",reason,"adminGithubId") VALUES (15,'Demo duplicate reservation','demo-admin');
INSERT INTO "Passenger" ("bookingId",name,phone,"passengerType","updatedAt")
 SELECT id,"guestContactName","guestContactPhone",'ADULT',now() FROM "Booking" ORDER BY id;
INSERT INTO "Passenger" ("bookingId",name,"passengerType","updatedAt") VALUES
 (1,'Adnan Rahman','ADULT',now()),(1,'মীরা রহমান','CHILD',now()),(2,'Maliha Hasan','ADULT',now()),
 (2,'Rayyan Hasan','INFANT',now()),(3,'Tahmid Akter','ADULT',now()),(5,'Rafi Karim','ADULT',now());
INSERT INTO "SeatAssignment" ("passengerId","departureId","vehicleId","seatId","updatedAt")
 SELECT p,b."departureId",v,seat,now() FROM (VALUES
 (1,1,1),(16,1,2),(17,1,3),(2,2,1),(18,2,2),(3,2,3),(4,1,5),(5,1,1),(21,1,2),(6,3,25)) x(p,v,seat)
 JOIN "Passenger" g ON g.id=p JOIN "Booking" b ON b.id=g."bookingId";
INSERT INTO "RoomAssignment" ("passengerId","hotelStayId","roomId","updatedAt")
 SELECT p,stay,room,now() FROM (VALUES
 (1,1,1),(16,1,1),(17,1,1),(2,1,2),(18,1,2),(19,1,2),(3,1,3),(20,1,3),(4,1,4),
 (1,2,7),(16,2,7),(17,2,7),(2,2,8),(18,2,8),(19,2,8),(3,2,9),(5,3,13),(21,3,13)) x(p,stay,room);
INSERT INTO "BookingRoomHold" ("bookingId","hotelStayId","roomId",places) VALUES (7,1,5,1),(7,2,11,1),(12,4,1,1),(12,5,7,1);
INSERT INTO "Payment" ("bookingId",amount,method,status,"referenceNumber","manualVerificationKey","paymentDate","updatedAt")
 SELECT id,"paidAmount",'BKASH','APPROVED','PAID'||id,'BKASH:PAID'||id,now()-interval '1 day',now()
 FROM "Booking" WHERE "paidAmount">0;
INSERT INTO "Payment" ("bookingId",amount,method,status,"referenceNumber","createdAt","updatedAt") VALUES
 (1,500,'BANK_TRANSFER','PENDING','DEMO101',now()-interval '12 minutes',now()),
 (7,500,'BKASH','PENDING','DEMO107',now()-interval '2 minutes',now()),
 (8,1200,'NAGAD','PENDING','DEMO108',now()-interval '21 minutes',now()),
 (13,500,'ROCKET','REJECTED','DEMO113',now()-interval '1 hour',now()),
 (14,500,'BKASH','REFUNDED','DEMO114',now()-interval '1 hour',now());
