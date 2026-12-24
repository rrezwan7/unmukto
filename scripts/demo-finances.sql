-- Local training data. Always resolve departures by stable demo references.
SET LOCAL TIME ZONE 'Asia/Dhaka';
DO $$
DECLARE r record; ledger integer; incurred date;
BEGIN
  IF (current_database() <> 'unmukto_demo' AND current_database() !~ '^unmukto_phase3m_[0-9]+$')
    OR current_user <> 'unmukto_demo' OR inet_server_addr() IS DISTINCT FROM '127.0.0.1'::inet
    OR inet_server_port() <> 55492 THEN
    RAISE EXCEPTION 'Local demo database required';
  END IF;
  PERFORM pg_advisory_xact_lock(39020,20);
  FOR r IN SELECT d.id, d."departureDate"::date AS day, x.*
    FROM (VALUES
    -- reference, passengers, average fare, fixed and variable budget, actuals
    ('C301',3,2200,2300,920,2100,1800,810,0),
    ('C302',2,1400,1100,750,1250,990,510,0),
    ('C305',2,1750,1700,810,2100,1350,680,0),
    ('C306',3,1400,1600,810,1500,1200,720,0),
    ('C307',4,2100,2450,950,2400,2400,980,0),
    ('101',12,1200,4200,520,3400,2200,920,1400),
    ('105',16,1200,5300,650,1250,850,0,0),
    ('106',10,1200,3200,490,800,450,0,0),
    ('C304',18,1200,5400,590,0,0,0,0),
    ('114',22,1200,7200,640,0,0,0,0)
    ) x(ref,guests,fare,fixed,variable,bus,hotel,meals,balance)
    JOIN "Booking" b ON b."bookingNumber"='UM-DEMO-'||x.ref
    JOIN "Departure" d ON d.id=b."departureId"
  LOOP
    INSERT INTO "TripLedger" ("departureId",demo,budget)
    VALUES(r.id,true,json_build_object('guests',r.guests,'fare',r.fare::text,'lines',json_build_array(
      json_build_object('name','Transport and local guide','perPerson',false,'amount',r.fixed::text),
      json_build_object('name','Rooms and meals','perPerson',true,'amount',r.variable::text)
    ))::text) ON CONFLICT DO NOTHING RETURNING id INTO ledger;
    IF ledger IS NULL THEN CONTINUE; END IF;
    incurred:=least(current_date-3,r.day-2);
    INSERT INTO "TripExpense" ("ledgerId",category,description,amount,paid,vendor,"spentOn","dueOn",notes,state,author)
    SELECT ledger,c.category,c.description,c.cost,c.paid,c.vendor,incurred::text,
      CASE WHEN c.cost>c.paid THEN (incurred+2)::text ELSE '' END,
      'Demo · '||r.ref,c.state,CASE WHEN c.state='pending' THEN 'Mehedi Hasan' ELSE 'Sabrina Islam' END
    FROM (VALUES
      ('Transport',CASE WHEN r.day>current_date THEN 'Bus reservation deposit' ELSE 'Return coach tickets' END,r.bus,r.bus,'Bengal Coach Service','approved'),
      ('Accommodation','Group room block',r.hotel,r.hotel-r.balance,'Green View Inn','approved'),
      ('Food','Breakfast and packed lunches',r.meals,r.meals,'Shapla Kitchen','approved'),
      ('Guide','Sunrise walk and trail guide',CASE WHEN r.ref='101' THEN 450 ELSE 0 END,450,'Hill Trails','pending')
    ) c(category,description,cost,paid,vendor,state)
    WHERE c.cost>0;
  END LOOP;
END $$;
