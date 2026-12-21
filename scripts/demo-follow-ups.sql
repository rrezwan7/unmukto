-- Local fixtures only. Re-running the launcher must preserve completed reminders and staff edits.
SET LOCAL TIME ZONE 'Asia/Dhaka';
DO $$
DECLARE r record; dep integer;
BEGIN
  IF (current_database() <> 'unmukto_demo' AND current_database() !~ '^unmukto_phase3m_[0-9]+$')
    OR current_user <> 'unmukto_demo' OR inet_server_addr() IS DISTINCT FROM '127.0.0.1'::inet
    OR inet_server_port() <> 55492 THEN
    RAISE EXCEPTION 'Local demo database required';
  END IF;
  PERFORM pg_advisory_xact_lock(39019,18);
  IF EXISTS(SELECT FROM "ContactEvent" WHERE author='demo') THEN RETURN; END IF;
  FOR r IN SELECT f.key,b.id,x.* FROM (VALUES
    (101,-2,'Confirm the family pickup point and seats together.','Meeting point marked as sent · Bangla'),
    (102,12,'যাত্রার আগে সামনের আসন ও রিপোর্টিং সময় জানিয়ে দিন।','Booking confirmation marked as sent · Bangla'),
    (103,-1,'Check whether the remaining ৳1,200 has been transferred.','Payment reminder marked as sent · English'),
    (105,26,'Call back about bringing a small suitcase on the coach.','Booking confirmation marked as sent · English'),
    (110,5,'Check the refund record before calling the customer.','Customer called about the refund timeline')
  ) x(n,hours,topic,summary)
  JOIN "CustomerAccount" a ON a."googleSubject"='demo-profile-'||x.n
  JOIN "CustomerFile" f ON f.key='demo:account-'||a.id
  JOIN "CustomerBooking" cb ON cb."customerAccountId"=a.id
  JOIN "Booking" b ON b.id=cb."bookingId" AND b."bookingNumber"='UM-DEMO-'||x.n AND b."reservationKey"='demo-'||x.n
  LOOP
    INSERT INTO "CustomerReminder" ("fileKey",body,"dueAt") VALUES
      (r.key,r.topic,date_trunc('hour',now())+r.hours*interval '1 hour');
    INSERT INTO "ContactEvent" ("fileKey",author,summary,"bookingId","createdAt") VALUES
      (r.key,'demo',r.summary,r.id,now()-interval '4 hours'),
      (r.key,'demo','Scheduled follow-up · '||r.topic,NULL,now()-interval '3 hours');
  END LOOP;
  SELECT "departureId" INTO dep FROM "Booking" WHERE "bookingNumber"='UM-DEMO-101' AND "reservationKey"='demo-101';
  IF dep IS NOT NULL THEN
    INSERT INTO "DeparturePickup" ("departureId",pickup,"reportingTime")
      VALUES(dep,'Kamalapur Railway Station, Dhaka · Main entrance','06:30') ON CONFLICT DO NOTHING;
    INSERT INTO "DepartureBrief" ("departureId","mapUrl",coordinator,phone,packing,instructions)
      VALUES(dep,'https://www.google.com/maps/search/?api=1&query=Kamalapur+Railway+Station+Dhaka',
        'Rafi Ahmed','01000000901','Photo ID, water bottle, warm jacket and comfortable shoes.',
        'Meet beside the main entrance. Show your voucher to the coordinator before boarding.') ON CONFLICT DO NOTHING;
  END IF;
END $$;
