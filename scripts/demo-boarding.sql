-- Sample boarding in progress for Sajek and a closed Cox's Bazar trip.
SET LOCAL TIME ZONE 'Asia/Dhaka';
DO $$
DECLARE sample record; coordinator integer;
BEGIN
  IF (current_database() <> 'unmukto_demo' AND current_database() !~ '^unmukto_phase3m_[0-9]+$')
    OR current_user <> 'unmukto_demo' OR inet_server_addr() IS DISTINCT FROM '127.0.0.1'::inet
    OR inet_server_port() <> 55492 THEN
    RAISE EXCEPTION 'Local demo database required';
  END IF;
  PERFORM pg_advisory_xact_lock(39021,21);
  SELECT id INTO coordinator FROM "StaffMember" WHERE demo AND name='Mehedi Hasan' LIMIT 1;
  FOR sample IN
    SELECT d.id, d."departureDate" AS start, b."bookingNumber"='UM-DEMO-C301' AS history
    FROM "Departure" d JOIN "Booking" b ON d.id=b."departureId"
    WHERE b."bookingNumber" IN ('UM-DEMO-101','UM-DEMO-C301')
    AND NOT EXISTS (SELECT FROM "BoardingEvent" e WHERE e."departureId"=d.id)
  LOOP
    INSERT INTO "BoardingEvent" ("departureId","passengerId",state,operator,"createdAt")
    SELECT sample.id,p.id,CASE WHEN b."bookingNumber"='UM-DEMO-104' THEN 'Absent' ELSE 'Boarded' END,
      'Mehedi Hasan',least(now()-interval '15 min',sample.start) - interval '28 min'
        + row_number() OVER (ORDER BY b."bookingNumber",p.id)*interval '3 min'
    FROM "Booking" b JOIN "Passenger" p ON p."bookingId"=b.id
    WHERE b."departureId"=sample.id AND b.status IN ('CONFIRMED','COMPLETED')
      AND b."bookingNumber" IN ('UM-DEMO-101','UM-DEMO-102','UM-DEMO-104','UM-DEMO-C301');
    IF sample.history THEN
      INSERT INTO "BoardingEvent" ("departureId",state,operator,"createdAt",snapshot)
      SELECT sample.id,'Final','Mehedi Hasan',sample.start,json_agg(json_build_object(
        'id',p.id,'name',p.name,'reference',b."bookingNumber",'type',p."passengerType",
        'phone','','contactOnly',true,'vehicle',0,'bus','','seat','Unassigned','completed',true,
        'state',e.state,'operator',e.operator,'revision',e.id,'at',to_char(e."createdAt",'YYYY-MM-DD HH24:MI')
      ) ORDER BY p.id)::text
      FROM "BoardingEvent" e JOIN "Passenger" p ON p.id=e."passengerId" JOIN "Booking" b ON b.id=p."bookingId"
      WHERE e."departureId"=sample.id HAVING count(*)>0;
    END IF;
    INSERT INTO "StaffEvent" (name,actor,category,summary,demo,"createdAt")
    SELECT e.operator,'staff:'||coordinator,'Attendance','Departure #'||sample.id||' · '||
      coalesce('Passenger #'||e."passengerId"||' · ','')||e.state,true,e."createdAt"
    FROM "BoardingEvent" e WHERE e."departureId"=sample.id AND coordinator IS NOT NULL;
  END LOOP;
END $$;
