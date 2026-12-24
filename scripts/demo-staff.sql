-- Synthetic staff are never eligible for sign-in.
SET LOCAL TIME ZONE 'Asia/Dhaka';
DO $$
DECLARE r record; member_id integer;
BEGIN
  IF (current_database() <> 'unmukto_demo' AND current_database() !~ '^unmukto_phase3m_[0-9]+$')
    OR current_user <> 'unmukto_demo' OR inet_server_addr() IS DISTINCT FROM '127.0.0.1'::inet
    OR inet_server_port() <> 55492 THEN
    RAISE EXCEPTION 'Local demo database required';
  END IF;
  PERFORM pg_advisory_xact_lock(39019,19);
  IF EXISTS(SELECT FROM "StaffMember" WHERE demo) THEN RETURN; END IF;
  FOR r IN SELECT * FROM (VALUES
    ('Tanvir Ahmed','tanvir','manager',true,4,'Tours','Updated pickup instructions for Sajek','Website','Published a winter travel banner'),
    ('Nusrat Jahan','nusrat','booking',true,2,'Customers','Scheduled a callback for Farhana Rahman','Bookings','Released an unpaid reservation for Cox’s Bazar'),
    ('Mehedi Hasan','mehedi','coordinator',true,3,'Assignments','Assigned seats A1 and A2 on Bus A','Assignments','Assigned room 101 at Hill Garden'),
    ('Sabrina Islam','sabrina','accountant',true,5,'Payments','Verified a ৳500 bKash deposit','Payments','Recorded a ৳600 cancellation refund'),
    ('Rumana Akter','rumana','booking',false,168,'Customers','Confirmed the family pickup point','Bookings','Confirmed a free Old Dhaka reservation')
  ) x(name,handle,role,active,hours,category,summary,other,previous)
  LOOP
    INSERT INTO "StaffMember" (name,email,role,active,demo,"lastLogin")
      VALUES(r.name,r.handle||'@example.test',r.role,r.active,true,now()-r.hours*interval '1 hour') RETURNING id INTO member_id;
    IF r.role='coordinator' THEN
      INSERT INTO "StaffDeparture" ("memberId","departureId")
        SELECT DISTINCT member_id,"departureId" FROM "Booking"
        WHERE "bookingNumber" IN ('UM-DEMO-101','UM-DEMO-112','UM-DEMO-114');
    END IF;
    INSERT INTO "StaffEvent" (actor,name,category,summary,demo,"createdAt") VALUES
      ('staff:'||member_id,r.name,'Sign-in','Signed in with Google',true,now()-r.hours*interval '1 hour'),
      ('staff:'||member_id,r.name,r.category,r.summary,true,now()-r.hours*interval '1 hour'+interval '45 minutes'),
      ('staff:'||member_id,r.name,r.other,r.previous,true,now()-(r.hours+24)*interval '1 hour');
  END LOOP;
END $$;
