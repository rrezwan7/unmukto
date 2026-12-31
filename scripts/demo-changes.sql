-- Local review fixtures. Run only through demo.sh with -1.
SET LOCAL TIME ZONE 'Asia/Dhaka';
DO $$
DECLARE
  src int; dest int; vehicle int; dates int[]; n int; room int; trip int;
  sale timestamptz; travel timestamptz; r record; bid int; amount int; paid int;
  prev int; newdata jsonb; olddata jsonb; proposal jsonb; events jsonb; target int;
BEGIN
  IF (current_database() <> 'unmukto_demo' AND current_database() !~ '^unmukto_phase3m_[0-9]+$')
    OR current_user <> 'unmukto_demo' OR inet_server_addr() IS DISTINCT FROM '127.0.0.1'::inet
    OR inet_server_port() <> 55492 THEN RAISE EXCEPTION 'Local demo database required'; END IF;
  PERFORM pg_advisory_xact_lock(39024,24);
  IF EXISTS(SELECT FROM "Booking" WHERE "reservationKey"='demo-change-1') THEN RETURN; END IF;
  SELECT "departureId" INTO src FROM "Booking" WHERE "reservationKey"='demo-wait-11';
  IF src IS NULL THEN RETURN; END IF;
  SELECT "vehicleId" INTO vehicle FROM "DepartureVehicle" WHERE "departureId"=src LIMIT 1;
  FOR n IN 1..2 LOOP
    travel:=(current_date+42+7*n)+time '07:00';
    INSERT INTO "Departure" ("tourId","departureDate","departureTime","returnDate","returnTime","customerVisible","bookingOpen","updatedAt")
      SELECT "tourId",travel,'07:00',travel+interval '61 hours','20:00',true,true,now() FROM "Departure" WHERE id=src RETURNING id INTO dest;
    dates:=array_append(dates,dest);
    INSERT INTO "DeparturePricing" ("departureId","adultFare","childFare","childFeeEnabled","updatedAt") VALUES(dest,3250+n*600,2000,true,now());
    INSERT INTO "DepartureRoomOption" ("departureId","roomType",surcharge,"displayOrder","maxOccupants","updatedAt","isAvailable")
      SELECT dest,"roomType",surcharge,"displayOrder","maxOccupants",now(),true FROM "DepartureRoomOption" WHERE "departureId"=src;
    INSERT INTO "DepartureVehicle" ("departureId","vehicleId","displayName","displayOrder","visibleToCustomer","updatedAt")
      VALUES(dest,vehicle,'Sajek express',1,true,now());
  END LOOP;
  FOR r IN SELECT c.*,x.* FROM (VALUES
    (1,101,'date','Requested','Could we move to the following weekend? My sister has an exam.','Rima Rahman'),
    (2,102,'date','Applied','Moved to the later weekend after leave was approved.','Ishrat Hasan'),
    (3,103,'date','Applied','Moved to the lower fare departure.','Rana Ahmed'),
    (4,105,'room','Applied','Upgraded from shared to couple accommodation.','Arif Karim'),
    (5,107,'party','Applied','Sister travelling instead of a friend.','Raisa Islam'),
    (6,110,'date','Rejected','The requested shuttle was already full.','Samir Begum'),
    (7,111,'date','Applied','Moved to the earlier date. Difference returned by bank transfer.','Shuvo Noor')
  ) x(seq,profile,kind,state,reason,companion) JOIN "CustomerAccount" c ON c."googleSubject"='demo-profile-'||x.profile ORDER BY seq LOOP
    n:=r.seq;
    trip:=CASE WHEN n IN (2,4,6) THEN dates[2] ELSE dates[1] END;
    target:=CASE WHEN n IN (2,3,7) THEN CASE WHEN trip=dates[2] THEN dates[1] ELSE dates[2] END WHEN n=6 THEN src ELSE trip END;
    amount:=CASE WHEN trip=dates[2] THEN 8900 ELSE 7700 END+CASE WHEN n=4 THEN 500 ELSE 0 END;
    prev:=CASE WHEN n=2 THEN 7700 WHEN n IN (3,4,7) THEN 8900 ELSE amount END;
    paid:=least(prev,amount);
    sale:=now()-interval '9 days'+n*interval '3 hours';
    SELECT id INTO room FROM "DepartureRoomOption" WHERE "departureId"=trip AND "roomType"=CASE WHEN n=4 THEN 'COUPLE' ELSE 'SHARED' END;
    INSERT INTO "Booking" ("departureId","bookingNumber","reservationKey","guestContactName","guestContactPhone","guestContactEmail",status,"roomOptionId","totalAmount","paidAmount","dueAmount","adultFareAtBooking","childFareAtBooking","childFeeEnabledAtBooking","roomSurchargeAtBooking","confirmedAt","createdAt","updatedAt")
      VALUES(trip,'UM-DEMO-T50'||n,'demo-change-'||n,r.name,'01000000'||r.profile,r.email,'CONFIRMED',room,amount,paid,amount-paid,CASE WHEN trip=dates[2] THEN 4450 ELSE 3850 END,2000,true,CASE WHEN n=4 THEN 500 ELSE 0 END,sale,sale,sale) RETURNING id INTO bid;
    INSERT INTO "CustomerBooking" ("bookingId","customerAccountId") VALUES(bid,r.id);
    INSERT INTO "BookingPaymentTerms" ("bookingId","minimumDeposit","cancellationDays","refundPercent",bkash)
      VALUES(bid,500,7,60,'Local demo only');
    INSERT INTO "Passenger" ("bookingId",name,"passengerType","updatedAt") VALUES(bid,r.name,'ADULT',sale),(bid,r.companion,'ADULT',sale);
    INSERT INTO "Payment" ("bookingId",amount,method,status,"referenceNumber","manualVerificationKey","paymentDate","createdAt","updatedAt")
      VALUES(bid,prev,'BKASH','APPROVED','DEMO-T50'||n,'BKASH:DEMO-T50'||n,sale,sale,sale);
    SELECT jsonb_build_object('trip',trip,'room',room,'name',r.name,'phone','01000000'||r.profile,'email',r.email,
      'people',jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'phone','','type','ADULT','replace',false) ORDER BY p.id))
      INTO newdata FROM "Passenger" p WHERE "bookingId"=bid;
    olddata:=newdata||jsonb_build_object('trip',target,'room',(SELECT id FROM "DepartureRoomOption" WHERE "departureId"=target AND "roomType"='SHARED'));
    IF n=5 THEN olddata:=jsonb_set(olddata,'{people,1,name}','"Mim Akter"'); END IF;
    proposal:=jsonb_build_object('before',olddata,'after',newdata,'reason',r.reason,'oldTotal',prev::text,'paid',prev::text,'due',(amount-paid)::text,'total',amount::text,'refund',(prev-paid)::text,'increase',amount>prev,'fee',0,'release',n<>5,
      'beforeDate',(SELECT to_char("departureDate",'DD Mon YYYY HH24:MI') FROM "Departure" WHERE id=target),
      'afterDate',(SELECT to_char("departureDate",'DD Mon YYYY HH24:MI') FROM "Departure" WHERE id=trip),
      'beforeRoom','SHARED','afterRoom',CASE WHEN n=4 THEN 'COUPLE' ELSE 'SHARED' END);
    events:=jsonb_build_array(jsonb_build_object('actor','Customer','state','Requested','note',CASE WHEN n=1 THEN 'Preferred departure #'||dates[2] ELSE '' END,'at',sale+interval '6 days'));
    IF n IN (2,4) THEN events:=events||jsonb_build_array(jsonb_build_object('actor','Customer','state','Accepted','note','','at',sale+interval '6 days 2 hours')); END IF;
    IF n<>1 THEN events:=events||jsonb_build_array(jsonb_build_object('actor','Nusrat Jahan','state',r.state,'note',r.reason,'at',sale+interval '6 days 4 hours')); END IF;
    IF n=7 THEN events:=events||jsonb_build_array(jsonb_build_object('actor','Tanvir Ahmed','state','Refunded','note','DEMO-RETURN-507','at',sale+interval '7 days')); END IF;
    INSERT INTO "BookingChange" ("bookingId",kind,message,state,proposal,history,refund,"refundRef","refundedAt","createdAt","updatedAt")
      VALUES(bid,r.kind,r.reason,CASE WHEN n=7 THEN 'Refunded' ELSE r.state END,CASE WHEN n IN (1,6) THEN '' ELSE proposal::text END,events::text,prev-paid,CASE WHEN n=7 THEN 'DEMO-RETURN-507' END,CASE WHEN n=7 THEN sale+interval '7 days' END,sale+interval '6 days',sale+interval '6 days 4 hours');
  END LOOP;
END $$;
