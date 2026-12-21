-- Synthetic accounts are confined to the demo launcher and isolated test database.
SET LOCAL TIME ZONE 'Asia/Dhaka';
DO $$
DECLARE
  r record;
  customer_id integer;
  dep_id integer;
  booking_id integer;
  travel timestamptz;
  booked timestamptz;
  total integer;
  file_key text;
BEGIN
  IF (current_database() <> 'unmukto_demo' AND current_database() !~ '^unmukto_phase3m_[0-9]+$')
    OR current_user <> 'unmukto_demo' OR inet_server_addr() IS DISTINCT FROM '127.0.0.1'::inet
    OR inet_server_port() <> 55492 THEN
    RAISE EXCEPTION 'Local demo database required';
  END IF;
  PERFORM pg_advisory_xact_lock(39019, 17);
  IF EXISTS (SELECT FROM "CustomerAccount" WHERE "googleSubject" LIKE 'demo-profile-%') THEN RETURN; END IF;
  IF NOT EXISTS (SELECT FROM "Booking" WHERE "bookingNumber"='UM-DEMO-101' AND "reservationKey"='demo-101') THEN RETURN; END IF;

  -- Use only the exact fixture reservations. Never infer ownership from contact details.
  FOR r IN SELECT b.*,substring(b."bookingNumber" from 9)::int AS n
    FROM "Booking" b WHERE b."customerId" IS NULL AND b."bookingNumber" IN ('UM-DEMO-101','UM-DEMO-102','UM-DEMO-103',
      'UM-DEMO-105','UM-DEMO-107','UM-DEMO-110','UM-DEMO-111','UM-DEMO-112')
    AND b."reservationKey"='demo-'||substring(b."bookingNumber" from 9)
    AND NOT EXISTS(SELECT FROM "CustomerBooking" cb WHERE cb."bookingId"=b.id)
    ORDER BY b.id
  LOOP
    INSERT INTO "CustomerAccount" ("googleSubject",name,email,"createdAt","updatedAt")
    VALUES ('demo-profile-'||r.n,r."guestContactName",r."guestContactEmail",
      now()-interval '180 days',now()) RETURNING id INTO customer_id;
    INSERT INTO "CustomerBooking" ("bookingId","customerAccountId") VALUES(r.id,customer_id);
    file_key := 'demo:account-'||customer_id;
    INSERT INTO "CustomerFile" (key,vip,"followUp") VALUES (file_key,r.n IN (101,102),r.n IN (101,103,110));
    IF r.n IN (101,102,103,110) THEN
      INSERT INTO "CustomerNote" ("fileKey",author,body,"createdAt") VALUES (file_key,'demo',
        CASE r.n WHEN 101 THEN 'Travels with family. Prefers nearby seats and a pickup reminder the evening before departure.'
          WHEN 102 THEN 'সামনের দিকের আসন পছন্দ করেন।'
          WHEN 103 THEN 'Follow up about the remaining balance before departure.'
          ELSE 'Check refund status before contacting the traveller.' END,now()-interval '1 day');
    END IF;
  END LOOP;

  -- Historical trips have their own hidden dates. Use the existing future departure for one family.
  FOR r IN SELECT * FROM (VALUES
    (101,1,'coxs-bazar',-126,2,3400,200,6600,'COMPLETED'),
    (101,2,'sreemangal',-68,1,2800,0,2800,'COMPLETED'),
    (101,3,'sajek-hills',-36,1,3200,0,1000,'CANCELLED'),
    (101,4,'sajek-hills',0,2,1200,0,1000,'CONFIRMED'),
    (102,5,'sajek-hills',-80,1,3500,0,3500,'COMPLETED'),
    (105,6,'sreemangal',-56,2,2100,0,4200,'COMPLETED'),
    (111,7,'coxs-bazar',-110,2,4200,300,8100,'COMPLETED')
  ) x(n,seq,slug,offset_days,guests,fare,saving,paid,state)
  LOOP
    SELECT id INTO customer_id FROM "CustomerAccount" WHERE "googleSubject"='demo-profile-'||r.n;
    IF customer_id IS NULL THEN CONTINUE; END IF;
    total := r.fare*r.guests-r.saving;
    IF r.offset_days=0 THEN
      SELECT d.id INTO dep_id FROM "Departure" d JOIN "Tour" t ON t.id=d."tourId"
        JOIN "DeparturePricing" p ON p."departureId"=d.id
        WHERE t.slug=r.slug AND d."departureDate">now() AND p."adultFare"=r.fare AND d."bookingOpen"
        AND (SELECT count(*) FROM "DepartureVehicle" dv JOIN "Vehicle" v ON v.id=dv."vehicleId"
          JOIN "Seat" s ON s."seatLayoutId"=v."seatLayoutId" WHERE dv."departureId"=d.id AND dv."visibleToCustomer"
          AND v."isActive" AND s."isAvailable") >= r.guests + (SELECT count(*) FROM "Booking" b
          JOIN "Passenger" p ON b.id=p."bookingId" WHERE b."departureId"=d.id)
        ORDER BY d."departureDate" DESC LIMIT 1;
      IF dep_id IS NULL THEN CONTINUE; END IF;
      booked:=now()-interval '5 hours';
    ELSE
      travel:=date_trunc('day',now())+r.offset_days*interval '1 day'+interval '7 hours';
      booked:=travel-interval '18 days';
      INSERT INTO "Departure" ("tourId","departureDate","returnDate","departureTime","bookingOpen","customerVisible","updatedAt")
        SELECT id,travel,travel+interval '2 days','07:00',false,false,booked FROM "Tour" WHERE slug=r.slug RETURNING id INTO dep_id;
      IF dep_id IS NULL THEN CONTINUE; END IF;
      INSERT INTO "DeparturePricing" ("departureId","adultFare") VALUES(dep_id,r.fare);
    END IF;
    INSERT INTO "Booking" ("bookingNumber","departureId","guestContactName","guestContactPhone","guestContactEmail",
      "reservationKey",status,"totalAmount","paidAmount","dueAmount","adultFareAtBooking","confirmedAt","createdAt","updatedAt","roomOptionId")
      SELECT 'UM-DEMO-C30'||r.seq,dep_id,name,'01000000'||r.n,email,'demo-profile-trip-'||r.seq,r.state,total,r.paid,
        CASE WHEN r.state='CANCELLED' THEN 0 ELSE total-r.paid END,r.fare,booked+interval '1 hour',booked,booked+interval '1 hour',
        (SELECT id FROM "DepartureRoomOption" WHERE "departureId"=dep_id AND "roomType"='SHARED' LIMIT 1)
      FROM "CustomerAccount" WHERE id=customer_id RETURNING id INTO booking_id;
    INSERT INTO "CustomerBooking" ("bookingId","customerAccountId") VALUES(booking_id,customer_id);
    INSERT INTO "Passenger" ("bookingId",name,"passengerType","updatedAt")
      SELECT booking_id,name,'ADULT',booked FROM "CustomerAccount" WHERE id=customer_id;
    IF r.guests=2 THEN
      INSERT INTO "Passenger" ("bookingId",name,"passengerType","updatedAt") VALUES(booking_id,
        CASE r.n WHEN 101 THEN 'Faisal Rahman' WHEN 105 THEN 'Maliha Karim' ELSE 'Sara Noor' END,'ADULT',booked);
    END IF;
    INSERT INTO "Payment" ("bookingId",amount,method,status,"referenceNumber","manualVerificationKey","paymentDate","createdAt","updatedAt")
      VALUES(booking_id,r.paid,'BKASH','APPROVED','DEMO-M'||r.seq,'BKASH:DEMO-M'||r.seq,booked+interval '1 hour',booked,booked+interval '1 hour');
    INSERT INTO "BookingPaymentTerms" ("bookingId","minimumDeposit","cancellationDays","refundPercent",bkash)
      VALUES(booking_id,500,7,60,'Local demonstration only');
    IF r.state='CANCELLED' THEN
      UPDATE "BookingPaymentTerms" SET "cancelledAt"=booked+interval '3 days',"refundAmount"=600,
        "refundedAt"=booked+interval '4 days',"refundReference"='DEMO-RM'||r.seq WHERE "bookingId"=booking_id;
    END IF;
    IF r.saving>0 THEN
      INSERT INTO "BookingDiscount" ("bookingId",original,amount,rule) VALUES(booking_id,total+r.saving,r.saving,
        json_build_object('adults',2,'amount',r.saving/2)::text);
    END IF;
  END LOOP;
END $$;
