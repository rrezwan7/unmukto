"use server";
import { db } from "@/prisma/db";
import { getCustomerSession } from "@/customer-auth";
import { isDatabaseId } from "@/lib/tour-editor";
import { requireAdminPage } from "@/lib/admin-auth";
import { eventData } from "@/lib/staff";
import { demo } from "@/lib/reports/source";
import { lockDeparture, transportSeatCapacity, committedSeatCounts } from "@/lib/reservation-inventory";
import { requests } from "@/lib/waitlist-server";
import { channels, waitPhone } from "@/lib/waitlist";
import { revalidatePath } from "next/cache";
import type { ActionMessage } from "@/components/action-form";

function refresh(id: number) {
  for (const path of ["/account/bookings", "/admin", "/admin/departures/" + id, "/admin/reports"])
    revalidatePath(path);
}
export async function joinWait(
  id: number,
  en: boolean,
  _: ActionMessage,
  f: FormData,
): Promise<ActionMessage> {
  const customer = await getCustomerSession();
  if (!customer || !isDatabaseId(id)) return { error: en ? "Sign in again." : "আবার সাইন ইন করুন।" };
  const owner = customer.customerAccountId;
  const name = String(f.get("name") ?? "").trim(),
    email = String(f.get("email") ?? "").trim(),
    phone = waitPhone(String(f.get("phone") ?? "")),
    seats = Number(f.get("seats"));
  if (
    !phone ||
    !name ||
    name.length > 90 ||
    email.length > 160 ||
    (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) ||
    !Number.isInteger(seats) ||
    seats < 1 ||
    seats > 20
  )
    return {
      error: en
        ? "Check your name, Bangladesh mobile number, group size and email."
        : "নাম, মোবাইল নম্বর, যাত্রীর সংখ্যা ও ইমেইল যাচাই করুন।",
    };
  const result = await db.transaction(async (tx) => {
    const unavailable = {
      error: en ? "Availability changed. Refresh to check this date." : "আসনের তথ্য বদলেছে। আবার দেখুন।",
    };
    if (!(await lockDeparture(tx, id))) return unavailable;
    const [trip] = await tx.query(
      db.raw.sql`
 SELECT lower(t.slug) LIKE ${demo.tour} AS demo FROM "Departure" d JOIN "Tour" t ON t.id=d."tourId"
 WHERE d.id=${id}::int AND t."isActive" AND t.publication='published' AND d."customerVisible" AND d."bookingOpen"
 AND d."departureDate">statement_timestamp() AND EXISTS(SELECT FROM "DeparturePricing" p WHERE p."departureId"=d.id)
 AND EXISTS(SELECT FROM "DepartureRoomOption" r WHERE r."departureId"=d.id AND r."isAvailable")
 `
        .returnsRow({ demo: "pg/bool@1" })
        .build(),
    );
    if (!trip) return unavailable;
    const capacity = await transportSeatCapacity(id, tx);
    if (!capacity || capacity > ((await committedSeatCounts(id, tx)).get(id) ?? 0)) return unavailable;
    if (seats > capacity)
      return { error: en ? "Your group exceeds this departure’s capacity." : "এই যাত্রায় এত আসন নেই।" };
    const [conflict] = await tx.query(
      db.raw.sql`
 SELECT 1::int AS found WHERE EXISTS(SELECT FROM "WaitRequest" WHERE "departureId"=${id}::int AND NOT withdrawn AND ("customerAccountId"=${owner}::int OR phone=${phone}))
 OR EXISTS(SELECT FROM "Booking" h JOIN "CustomerBooking" c ON c."bookingId"=h.id WHERE c."customerAccountId"=${owner}::int AND h."departureId"=${id}::int AND
 (h.status IN ('CONFIRMED','COMPLETED') OR (h.status='PENDING' AND (h."holdExpiresAt" IS NULL OR h."holdExpiresAt">statement_timestamp() OR EXISTS(SELECT FROM "Payment" p WHERE p."bookingId"=h.id AND p.status='PENDING')))))
 `
        .returnsRow({ found: "pg/int4@1" })
        .build(),
    );
    if (conflict)
      return {
        error: en
          ? "A request or booking already exists. Check My Trips."
          : "অনুরোধ বা বুকিং ইতিমধ্যে আছে। আমার ভ্রমণ দেখুন।",
      };
    const table = tx.orm.public.WaitRequest;
    const old = await table.where({ departureId: id, customerAccountId: owner }).first();
    const data = {
      name,
      email,
      phone,
      seats,
      withdrawn: false,
      demo: demo.sandbox || trip.demo,
      joinedAt: new Date().toISOString(),
    };
    if (old) await table.where({ id: old.id }).update(data);
    else await table.create({ ...data, departureId: id, customerAccountId: owner });
    return {
      message: en
        ? "You’re on the waitlist. No seats are reserved."
        : "অপেক্ষার তালিকায় যুক্ত হয়েছেন। আসন সংরক্ষিত নয়।",
    };
  });
  refresh(id);
  return result;
}
export async function leaveWait(
  id: number,
  key: number,
  joined: string,
  en: boolean,
  _: ActionMessage,
  f: FormData,
): Promise<ActionMessage> {
  const customer = await getCustomerSession();
  const failed = { error: en ? "Refresh My Trips and try again." : "আবার চেষ্টা করুন।" };
  if (!customer || !isDatabaseId(id) || !isDatabaseId(key) || f.get("confirm") !== "on") return failed;
  const result = await db.transaction(async (tx) => {
    if (!(await lockDeparture(tx, id))) return failed;
    const [row] = await requests(id, customer.customerAccountId, tx);
    if (!row || row.id !== key || row.joined !== joined || row.booking || row.withdrawn) return failed;
    await tx.orm.public.WaitRequest.where({ id: key }).update({ withdrawn: true });
    return { message: en ? "Request removed." : "অনুরোধ সরানো হয়েছে।" };
  });
  refresh(id);
  return result;
}
export async function recordContact(
  id: number,
  key: number,
  joined: string,
  _: ActionMessage,
  f: FormData,
): Promise<ActionMessage> {
  const user = await requireAdminPage("customers");
  const note = String(f.get("note") ?? "").trim(),
    channel = String(f.get("channel"));
  if (!isDatabaseId(id) || !isDatabaseId(key) || !channels.some((c) => c === channel) || note.length > 500)
    return { error: "Check the contact method and note." };
  const result = await db.transaction(async (tx) => {
    if (!(await lockDeparture(tx, id))) return { error: "Departure unavailable." };
    const row = (await requests(id, 0, tx)).find((r) => r.id === key);
    if (!row || row.joined !== joined || !["Waiting", "Contacted"].includes(row.state))
      return { error: "Request changed. Reload the list." };
    await tx.orm.public.WaitContact.create({ requestId: key, author: user.name, channel, note });
    await tx.orm.public.StaffEvent.create(
      eventData(user, "Waitlist", "Departure #" + id + " · Request #" + key + " · " + channel),
    );
    return { message: "Contact recorded" };
  });
  refresh(id);
  return result;
}
