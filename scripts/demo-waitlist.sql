-- The launcher wraps this in one transaction. Do not seed the hosted database.
SET LOCAL TIME ZONE 'Asia/Dhaka';
DO $$
DECLARE
  dep int; k int; n int; people int; target int; bid int; who text; travel timestamptz;
  sale timestamptz; a record; wid int; booked timestamptz;
BEGIN
  IF (current_database() <> 'unmukto_demo' AND current_database() !~ '^unmukto_phase3m_[0-9]+$')
    OR current_user <> 'unmukto_demo' OR inet_server_addr() IS DISTINCT FROM '127.0.0.1'::inet
    OR inet_server_port() <> 55492 THEN RAISE EXCEPTION 'Local demo database required'; END IF;
  PERFORM pg_advisory_xact_lock(39023,23);
  IF EXISTS(SELECT FROM "Booking" WHERE "reservationKey"='demo-wait-11') THEN RETURN; END IF;
  SELECT "departureId","createdAt" INTO target,booked FROM "Booking" WHERE "bookingNumber"='UM-DEMO-C304';
  IF target IS NULL THEN RETURN; END IF;
  FOR k IN 1..2 LOOP
    travel:=(current_date+21+7*k)+time '07:00';
    INSERT INTO "Departure" ("tourId","departureDate","departureTime","returnDate","returnTime","customerVisible","bookingOpen","updatedAt")
      SELECT "tourId",travel,'07:00',travel+interval '61 hours','20:00',true,true,now() FROM "Departure" WHERE id=target RETURNING id INTO dep;
    INSERT INTO "DeparturePricing" ("departureId","adultFare","childFare","childFeeEnabled","updatedAt") VALUES(dep,4350,2800,true,now());
    INSERT INTO "DepartureRoomOption" ("departureId","roomType",surcharge,"displayOrder","maxOccupants","updatedAt","isAvailable")
      SELECT dep,"roomType",surcharge,"displayOrder","maxOccupants",now(),true FROM "DepartureRoomOption" WHERE "departureId"=target;
    INSERT INTO "DepartureVehicle" ("departureId","vehicleId","displayName","displayOrder","visibleToCustomer","updatedAt")
      SELECT dep,"vehicleId",'Hill shuttle',1,true,now() FROM "DepartureVehicle" WHERE "departureId"=3 LIMIT 1;
    FOR n IN 1..3 LOOP
      people:=CASE WHEN n=3 AND k=2 THEN 2 ELSE 4 END;
      who:=(ARRAY['Samiha Alam','Rashed Kabir','Tahsin Khan','Mita Roy','Hasan Ahmed','Lamia Noor'])[(k-1)*3+n];
      sale:=now()-interval '10 days'+n*interval '6 hours';
      INSERT INTO "Booking" ("departureId","bookingNumber","reservationKey","guestContactName","guestContactPhone",status,"totalAmount","paidAmount","dueAmount","adultFareAtBooking","confirmedAt","createdAt","updatedAt")
      VALUES(dep,'UM-DEMO-W'||k||n,'demo-wait-'||k||n,who,'010000005'||k||n,'CONFIRMED',4350*people,4350*people,0,4350,sale,sale,sale) RETURNING id INTO bid;
      INSERT INTO "Passenger" ("bookingId",name,"passengerType","updatedAt")
        SELECT bid,CASE WHEN j=1 THEN who ELSE (ARRAY['Nazia Haque','Farid Ali','Anika Sen','Tariq Rahman','Mahi Islam','Moin Hasan','Nusrat Saha','Rifat Hossain','Zoya Karim'])[(n-1)*3+j-1] END,'ADULT',sale FROM generate_series(1,people) j;
      INSERT INTO "Payment" ("bookingId",amount,method,status,"referenceNumber","manualVerificationKey","paymentDate","createdAt","updatedAt")
        VALUES(bid,4350*people,'BKASH','APPROVED','DEMO-W'||k||n,'BKASH:DEMO-W'||k||n,sale,sale,sale);
    END LOOP;
    FOR a IN SELECT c.*,x.* FROM (VALUES(1,102,2),(1,103,3),(1,107,1),(2,101,2),(2,105,1),(2,110,4),(2,111,2),(2,112,2))
      x(trip,profile,guests) JOIN "CustomerAccount" c ON c."googleSubject"='demo-profile-'||x.profile WHERE x.trip=k LOOP
      INSERT INTO "WaitRequest" ("departureId","customerAccountId",name,phone,email,seats,demo,"joinedAt",withdrawn)
        VALUES(dep,a.id,a.name,'01000000'||a.profile,a.email,a.guests,true,now()-interval '7 days'+(a.profile-100)*interval '5 hours',a.profile=112) RETURNING id INTO wid;
      IF a.profile IN (103,105,111) THEN
        INSERT INTO "WaitContact" ("requestId",author,channel,note,"createdAt")
        VALUES(wid,'Nusrat Jahan','No answer','Try again after office hours.',now()-interval '2 days');
      END IF;
      IF a.profile IN (103,105) THEN
        INSERT INTO "WaitContact" ("requestId",author,channel,note,"createdAt")
        VALUES(wid,'Nusrat Jahan','Phone',CASE WHEN k=1 THEN 'Family can travel on either weekend.' ELSE 'Checking leave approval. Will call back this evening.' END,now()-interval '1 day');
      END IF;
    END LOOP;
  END LOOP;
  INSERT INTO "WaitRequest" ("departureId","customerAccountId",name,phone,email,seats,demo,"joinedAt")
    SELECT target,id,name,'01000000101',email,2,true,booked-interval '2 days' FROM "CustomerAccount" WHERE "googleSubject"='demo-profile-101' RETURNING id INTO wid;
  INSERT INTO "WaitContact" ("requestId",author,channel,note,"createdAt")
    VALUES(wid,'Nusrat Jahan','WhatsApp','Shared the booking page for two newly available seats.',booked-interval '3 hours');
  INSERT INTO "WaitRequest" ("departureId","customerAccountId",name,phone,email,seats,demo,"joinedAt")
    SELECT d."departureId",c.id,c.name,'01000000103',c.email,2,true,now()-interval '1 day' FROM "Booking" d CROSS JOIN "CustomerAccount" c
    WHERE d."bookingNumber"='UM-DEMO-114' AND c."googleSubject"='demo-profile-103';
END $$;
