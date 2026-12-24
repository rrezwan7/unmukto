import {staffNames} from "@/lib/staff";
import { db } from "@/prisma/db";
import { contactNumber, type Customer, type Source } from "@/lib/customer-directory";
import { pickupFor } from "@/lib/trip-content";
import { takaLabel } from "@/lib/dashboard-summary";
import { adminDate } from "../../booking-navigation";
import { box } from "../shared";
import { Composer } from "./composer";

type Props = { customer: Customer; source: Source };
export async function Messages({
  customer: c,
  source,
  initial,
  kind,
}: { initial: number | null; kind: string } & Props) {
  const bookings = c.bookings
    .filter((b) => b.status === "CONFIRMED")
    .sort(
      (a, b) =>
        Number(b.tab === "upcoming") - Number(a.tab === "upcoming") ||
        Date.parse(a.departure) - Date.parse(b.departure),
    );
  const ids = bookings.map((b) => b.departureId);
  const trips = ids.length
    ? await db.orm.public.Departure.where((d) => d.id.in(ids))
        .select("id")
        .include("pickup", (p) => p.select("pickup", "reportingTime"))
        .include("brief", (b) => b.select("mapUrl"))
        .include("tour", (t) => t.select("id").include("guide", (g) => g.select("pickup", "reportingTime")))
        .all()
    : [];
  const drafts = bookings.map((b) => {
    const d = trips.find((t) => t.id === b.departureId);
    const info = pickupFor(d?.tour?.guide ?? null, d?.pickup ?? undefined);
    return {
      id: b.id,
      title: b.title,
      ref: b.reference,
      date: adminDate.format(new Date(b.departure)),
      phone: contactNumber(b.phone),
      name: b.contact || c.name,
      due: b.outstanding ? takaLabel(b.outstanding) : "",
      pickup: info.pickup ?? "",
      time: info.reportingTime ?? "",
      map: d?.brief?.mapUrl ?? "",
    };
  });
  drafts.push({
    id: 0,
    title: "",
    ref: "",
    date: "",
    phone: contactNumber(c.phone),
    name: c.name,
    due: "",
    pickup: "",
    time: "",
    map: "",
  });
  return <Composer source={source} customer={c.key} initial={initial} kind={kind} trips={drafts} />;
}
export async function History({ customer: c, source }: Props) {
  const authorName=await staffNames();
  const ids = c.bookings.map((b) => b.id);
  const [events, bookings, payments] = await Promise.all([
    db.orm.public.ContactEvent.where({ fileKey: source + ":" + c.key }).all(),
    ids.length
      ? db.orm.public.Booking.where((b) => b.id.in(ids))
          .select("id", "confirmedAt")
          .all()
      : [],
    ids.length
      ? db.orm.public.Payment.where((p) => p.bookingId.in(ids))
          .select("bookingId", "amount", "status", "updatedAt")
          .all()
      : [],
  ]);
  const entries: { time: number; text: string; ref?: string; author?: string }[] = [];
  const ref = (id: number | null) => c.bookings.find((b) => b.id === id)?.reference;
  for (const b of c.bookings)
    entries.push({ time: Date.parse(b.created), text: "Reservation created", ref: b.reference });
  for (const b of bookings)
    if (b.confirmedAt)
      entries.push({ time: b.confirmedAt.epochMilliseconds, text: "Booking confirmed", ref: ref(b.id) });
  const labels = {
    APPROVED: "Payment verified",
    PENDING: "Payment under review",
    REJECTED: "Payment rejected",
    REFUNDED: "Payment returned",
  };
  for (const p of payments)
    entries.push({
      time: Date.parse(p.updatedAt),
      text: labels[p.status] + " · " + takaLabel(p.amount),
      ref: ref(p.bookingId),
    });
  for (const e of events)
    entries.push({
      time: Date.parse(e.createdAt),
      text: e.summary,
      ref: ref(e.bookingId),
      author: authorName(e.author),
    });
  entries.sort((a, b) => b.time - a.time);
  return (
    <section className={box + " space-y-3 p-4 text-sm"}>
      <h2 className="text-base font-semibold">Communication history</h2>
      {!entries.length && <p>No activity yet.</p>}
      <ol className="ml-1 space-y-4 border-l pl-4">{entries.slice(0, 5).map(item)}</ol>
      {entries.length > 5 && (
        <details>
          <summary className="cursor-pointer font-medium text-emerald-800">
            Show earlier activity ({entries.length - 5})
          </summary>
          <ol className="ml-1 mt-3 space-y-4 border-l pl-4">{entries.slice(5).map(item)}</ol>
        </details>
      )}
    </section>
  );
  function item(e: (typeof entries)[number], i: number) {
    return (
      <li key={i} className="relative wrap-anywhere">
        <span
          className={
            "absolute -left-[21px] top-1.5 size-2 rounded-full " +
            (e.author ? "bg-emerald-700" : "bg-stone-300")
          }
        />
        <p>{e.text}</p>
        <p className="text-xs text-muted-foreground">
          {[adminDate.format(e.time), e.ref, e.author].filter(Boolean).join(" · ")}
        </p>
      </li>
    );
  }
}
