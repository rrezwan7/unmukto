import Link from "next/link";
import { db } from "@/prisma/db";
import type { Role } from "@/lib/staff-policy";
import { box } from "./customers/shared";
export async function ChangeAlerts({ role }: { role: Role }) {
  const rows = await db.runtime().query(
    db.raw.sql`
 SELECT b.id,b."bookingNumber" AS ref,c.state,
 c.refund>0 AND c."refundRef" IS NULL AS refund,
 (b."dueAmount">0 AND NOT EXISTS(SELECT FROM "Payment" WHERE "bookingId"=b.id AND status='PENDING')) AS balance,
 EXISTS(SELECT FROM "Passenger" p WHERE p."bookingId"=b.id AND (
 ((p."passengerType"='ADULT' OR (p."passengerType"='CHILD' AND b."childFeeEnabledAtBooking")) AND NOT EXISTS (SELECT FROM "SeatAssignment" s WHERE s."passengerId"=p.id))
 OR (b."roomOptionId" IS NOT NULL AND EXISTS(SELECT FROM "HotelStay" h WHERE h."departureId"=d.id AND NOT EXISTS(SELECT FROM "RoomAssignment" r WHERE r."hotelStayId"=h.id AND r."passengerId"=p.id))))) AS assign,
 (b.status='CONFIRMED' AND d."departureDate">statement_timestamp()) AS future,
 coalesce((nullif(c.proposal,'')::jsonb->>'increase')::boolean,false) AND EXISTS(SELECT FROM "CustomerBooking" u WHERE u."bookingId"=b.id) AS consent
 FROM "BookingChange" c JOIN "Booking" b ON b.id=c."bookingId" JOIN "Departure" d ON d.id=b."departureId"
 WHERE c.refund>0 AND c."refundRef" IS NULL OR (b.status='CONFIRMED' AND d."departureDate">statement_timestamp() AND c.state NOT IN ('Rejected','Withdrawn'))
 ORDER BY d."departureDate",c.id DESC`
      .returnsRow({
        id: "pg/int4@1",
        ref: "pg/text@1",
        state: "pg/text@1",
        refund: "pg/bool@1",
        assign: "pg/bool@1",
        balance: "pg/bool@1",
        future: "pg/bool@1",
        consent: "pg/bool@1",
      })
      .build(),
  );
  const operations = role !== "accountant",
    finance = role !== "booking";
  const groups = [
    {
      label: "Change requests",
      tasks: rows.filter(
        (r) =>
          operations &&
          r.future &&
          (r.state === "Requested" || r.state === "Accepted" || (r.state === "Proposed" && !r.consent)),
      ),
    },
    {
      label: "Balance after change",
      tasks: rows.filter(
        (r) => finance && r.future && r.balance && ["Applied", "Refunded"].includes(r.state),
      ),
    },
    { label: "Adjustment refunds", tasks: rows.filter((r) => finance && r.refund) },
    {
      label: "Check assignments",
      tasks: rows.filter(
        (r) => operations && r.future && r.assign && ["Applied", "Refunded"].includes(r.state),
      ),
    },
  ].filter((g) => g.tasks.length);
  if (!groups.length) return null;
  return (
    <section className={box + " flex flex-wrap gap-4 p-4 text-sm"}>
      {groups.map(({ label, tasks }) => {
        const unique = [...new Map(tasks.map((t) => [t.id, t])).values()];
        return (
          <details key={label}>
            <summary className="cursor-pointer font-semibold">
              {label} · {unique.length}
            </summary>
            {unique.map((t) => (
              <Link
                className="block py-2 text-emerald-800 underline"
                href={"/admin/bookings/" + t.id + "#changes"}
                key={t.id}
              >
                {t.ref} →
              </Link>
            ))}
          </details>
        );
      })}
    </section>
  );
}
