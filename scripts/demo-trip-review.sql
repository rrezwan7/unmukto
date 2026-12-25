-- Add new hidden sample trips. Leave the original reservation and finance examples intact.
SET LOCAL TIME ZONE 'Asia/Dhaka';
DO $$
DECLARE
  r record; c record; dep integer; booking_id integer; ledger integer;
  travel timestamptz; booked timestamptz; total integer; paid integer;
BEGIN
  IF (current_database() <> 'unmukto_demo' AND current_database() !~ '^unmukto_phase3m_[0-9]+$')
    OR current_user <> 'unmukto_demo' OR inet_server_addr() IS DISTINCT FROM '127.0.0.1'::inet
    OR inet_server_port() <> 55492 THEN
    RAISE EXCEPTION 'Local demo database required';
  END IF;
  PERFORM pg_advisory_xact_lock(39022,22);
  IF NOT EXISTS (SELECT FROM "Booking" WHERE "reservationKey"='demo-return-401')
     AND EXISTS(SELECT FROM "CustomerAccount" WHERE "googleSubject"='demo-profile-101') THEN

  FOR r IN SELECT * FROM (VALUES
    ('sreemangal',6,1850,401), ('coxs-bazar',12,3100,403)
  ) x(slug,days,fare,seq)
  LOOP
    travel:=date_trunc('day',now())-r.days*interval '1 day'+interval '6 hours';
    booked:=travel-interval '15 days';
    INSERT INTO "Departure" ("tourId","departureDate","returnDate","departureTime","returnTime","bookingOpen","customerVisible","updatedAt")
      SELECT id,travel,travel+interval '38 hours','06:00','20:00',false,false,booked FROM "Tour" WHERE slug=r.slug RETURNING id INTO dep;
    IF dep IS NULL THEN CONTINUE; END IF;
    INSERT INTO "DeparturePricing" ("departureId","adultFare") VALUES(dep,r.fare);
    FOR c IN SELECT a.*,x.* FROM (VALUES
      (401,101,2),(402,110,1),(403,105,2),(404,111,1)
    ) x(seq,profile,guests) JOIN "CustomerAccount" a ON a."googleSubject"='demo-profile-'||x.profile
    WHERE x.seq IN (r.seq,r.seq+1) ORDER BY x.seq
    LOOP
      total:=r.fare*c.guests;
      paid:=total-CASE WHEN c.seq=403 THEN 700 ELSE 0 END;
      INSERT INTO "Booking" ("bookingNumber","departureId","guestContactName","guestContactPhone","guestContactEmail",
        "reservationKey",status,"totalAmount","paidAmount","dueAmount","adultFareAtBooking","confirmedAt","createdAt","updatedAt")
      VALUES ('UM-DEMO-R'||c.seq,dep,c.name,'01000000'||c.profile,c.email,'demo-return-'||c.seq,'CONFIRMED',
        total,paid,total-paid,r.fare,booked+interval '1 hour',booked,booked+interval '1 hour') RETURNING id INTO booking_id;
      INSERT INTO "CustomerBooking" ("bookingId","customerAccountId") VALUES(booking_id,c.id);
      INSERT INTO "BookingPaymentTerms" ("bookingId","minimumDeposit","cancellationDays","refundPercent",bkash)
        VALUES(booking_id,500,7,60,'Local demonstration only');
      INSERT INTO "Payment" ("bookingId",amount,method,status,"referenceNumber","manualVerificationKey","paymentDate","createdAt","updatedAt")
        VALUES(booking_id,paid,'BKASH','APPROVED','DEMO-R'||c.seq,'BKASH:DEMO-R'||c.seq,booked+interval '1 hour',booked,booked+interval '1 hour');
      INSERT INTO "Passenger" ("bookingId",name,"passengerType","updatedAt") VALUES(booking_id,c.name,'ADULT',booked);
      IF c.guests=2 THEN
        INSERT INTO "Passenger" ("bookingId",name,"passengerType","updatedAt") VALUES(booking_id,
          CASE WHEN c.seq=401 THEN 'Faisal Rahman' ELSE 'Maliha Karim' END,'ADULT',booked);
      END IF;
      IF c.seq<>404 THEN
        INSERT INTO "BoardingEvent" ("departureId","passengerId",state,operator,"createdAt")
          SELECT dep,p.id,CASE WHEN c.seq=402 THEN 'Absent' ELSE 'Boarded' END,'Mehedi Hasan',travel-interval '12 minutes'
          FROM "Passenger" p WHERE "bookingId"=booking_id;
      END IF;
    END LOOP;
    IF r.seq=401 THEN
      INSERT INTO "BoardingEvent" ("departureId",state,operator,"createdAt",snapshot)
        SELECT dep,'Final','Mehedi Hasan',travel,json_agg(json_build_object(
          'id',p.id,'name',p.name,'reference',b."bookingNumber",'type','ADULT','phone','','contactOnly',true,
          'vehicle',0,'bus','','seat','Unassigned','completed',false,'state',e.state,'operator',e.operator,
          'revision',e.id,'at',to_char(e."createdAt",'YYYY-MM-DD HH24:MI')
        ) ORDER BY p.id)::text FROM "BoardingEvent" e JOIN "Passenger" p ON p.id=e."passengerId"
        JOIN "Booking" b ON b.id=p."bookingId" WHERE e."departureId"=dep;
    END IF;
    INSERT INTO "TripLedger" ("departureId",demo) VALUES(dep,true) RETURNING id INTO ledger;
    INSERT INTO "TripExpense" ("ledgerId",category,description,amount,paid,vendor,"spentOn","dueOn",notes,state,author)
      SELECT ledger,x.cat,x.descr,x.amount,x.paid,x.vendor,travel::date::text,
        CASE WHEN x.amount>x.paid THEN (current_date+2)::text ELSE '' END,'Local demo',x.state,'Mehedi Hasan'
      FROM (VALUES
        (401,'Transport','Shared microbus fares',1800,1800,'Sylhet Road Link','approved'),
        (401,'Accommodation','Twin room',1450,1450,'Tea Garden Lodge','approved'),
        (401,'Food','Lunch and trail snacks',620,620,'Lemon Leaf Kitchen','approved'),
        (403,'Transport','Return coach tickets',3900,3900,'Bengal Coach Service','approved'),
        (403,'Accommodation','Two nights at Kolatoli',3200,2400,'Coastal Inn','approved'),
        (403,'Food','Group breakfasts',750,750,'Bay Kitchen','pending')
      ) x(seq,cat,descr,amount,paid,vendor,state) WHERE x.seq=r.seq;
    INSERT INTO "TripLog" ("departureId",kind,author,detail,"createdAt") VALUES
      (dep,'What went well','Mehedi Hasan',CASE WHEN r.seq=401 THEN 'The early start gave the group a quiet hour on the tea trail.' ELSE 'Coach arrived on time and the hotel stored luggage before check-in.' END,travel+interval '40 hours'),
      (dep,'Next trip','Tanvir Ahmed',CASE WHEN r.seq=401 THEN 'Reserve the afternoon jeep before the weekend rush.' ELSE 'Ask the hotel to send a single itemised invoice for both nights.' END,travel+interval '43 hours');
  END LOOP;
  INSERT INTO "TripLog" ("departureId",kind,author,detail,"createdAt")
    SELECT b."departureId",'Cancelled','Tanvir Ahmed','Hill road closure. All travellers notified and refund recorded.',d."departureDate"-interval '7 days'
    FROM "Booking" b JOIN "Departure" d ON d.id=b."departureId"
    WHERE b."bookingNumber"='UM-DEMO-C303' AND b.status='CANCELLED';
  INSERT INTO "TripLog" ("departureId",kind,author,detail,"changedBookings","createdAt")
    SELECT b."departureId",'Completed','Tanvir Ahmed','',json_build_array(b.id)::text,d."returnDate"+interval '1 day'
    FROM "Booking" b JOIN "Departure" d ON d.id=b."departureId"
    WHERE b."bookingNumber"='UM-DEMO-C301' AND b.status='COMPLETED';
  INSERT INTO "StaffEvent" (name,actor,category,summary,demo,"createdAt")
    SELECT l.author,'staff:'||s.id,'Trip review','Departure #'||l."departureId"||' · '||l.kind,true,l."createdAt"
    FROM "TripLog" l JOIN "StaffMember" s ON s.demo AND s.name=l.author WHERE l.kind IN ('Completed','Cancelled','Next trip','What went well')
    AND l."departureId" IN (SELECT "departureId" FROM "Booking" WHERE "bookingNumber" IN ('UM-DEMO-C301','UM-DEMO-C303','UM-DEMO-R401','UM-DEMO-R403'));
  END IF;
  -- A bank transfer submitted before departure is still awaiting verification.
  INSERT INTO "Payment" ("bookingId",amount,method,status,"referenceNumber","createdAt","updatedAt")
    SELECT b.id,700,'BANK_TRANSFER','PENDING','DEMO-BAL403',d."departureDate"-interval '2 hours',d."departureDate"-interval '2 hours'
    FROM "Booking" b JOIN "Departure" d ON d.id=b."departureId"
    WHERE b."reservationKey"='demo-return-403' AND b."dueAmount"=700
      AND NOT EXISTS (SELECT FROM "Payment" WHERE "bookingId"=b.id AND (status='PENDING' OR "referenceNumber"='DEMO-BAL403'));
END $$;
