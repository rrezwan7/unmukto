import Link from "next/link";
import { redirect } from "next/navigation";
import { Temporal } from "temporal-polyfill";
import { customerAuth, getCustomerSession } from "@/customer-auth";
import { PublicHeader } from "@/components/public-header";
import { ActionForm } from "@/components/action-form";
import { tourPaymentsAvailable } from "@/lib/tour-payment-policy";
import { cancellationDeadline, depositRequired, paymentChannels, refundFor, takaMinor, takaString } from "@/lib/tour-payment-rules";
import { manageBookingPayment } from "./payment-actions";

export const dynamic = "force-dynamic";

const date = new Intl.DateTimeFormat("bn-BD", { dateStyle: "medium", timeZone: "Asia/Dhaka" });
const deadline = new Intl.DateTimeFormat("bn-BD", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" });
const statusLabels = {
  CONFIRMED: "নিশ্চিত",
  PENDING: "নিশ্চিতকরণের অপেক্ষায়",
  CANCELLED: "বাতিল",
  COMPLETED: "সম্পন্ন",
  REFUNDED: "টাকা ফেরত দেওয়া হয়েছে",
  EXPIRED: "সংরক্ষণের মেয়াদ শেষ",
};

export default async function CustomerBookingsPage() {
  const customer = await getCustomerSession();
  if (!customer) redirect("/account/sign-in");

  const { db } = await import("@/prisma/db");
  const owned = await db.orm.public.CustomerBooking.where({ customerAccountId: customer.customerAccountId })
    .include("booking", (booking) => booking.select("bookingNumber", "status", "totalAmount", "paidAmount", "dueAmount", "holdExpiresAt", "departureId")
      .include("departure", (departure) => departure.select("departureDate")
        .include("tour", (tour) => tour.select("title"))))
    .orderBy((link) => link.bookingId.desc())
    .all();
  const bookingIds = owned.map(({ bookingId }) => bookingId);
  const terms = bookingIds.length && await tourPaymentsAvailable()
    ? await db.orm.public.BookingPaymentTerms.where((row) => row.bookingId.in(bookingIds)).all()
    : [];
  const termsById = new Map(terms.map((row) => [row.bookingId, row]));
  const paymentBookingIds = terms.map(({ bookingId }) => bookingId);
  const payments = paymentBookingIds.length
    ? await db.orm.public.Payment.where((payment) => payment.bookingId.in(paymentBookingIds))
      .select("id", "bookingId", "amount", "method", "status").orderBy((payment) => payment.id.desc()).all()
    : [];

  const now = Temporal.Now.instant().epochMilliseconds;

  return (
    <div lang="bn" className="min-h-screen bg-[#f7f7ee] text-[#193d32]">
      <PublicHeader activePath="/account/bookings" />
      <main className="mx-auto max-w-3xl px-6 py-10">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">আমার বুকিং</h1>
            {customer.user?.email && <p className="mt-2 break-all text-[#526558]">{customer.user.email}</p>}
          </div>
          <form action={async () => {
            "use server";
            if (!await getCustomerSession()) redirect("/account/sign-in");
            await customerAuth.signOut({ redirectTo: "/tours" });
          }}>
            <button type="submit" className="rounded-lg border border-[#cad2c4] px-3 py-2">সাইন আউট</button>
          </form>
        </div>
        {owned.length === 0 ? (
          <p className="mt-8 rounded-lg border border-[#cad2c4] p-4">
            এখনো কোনো বুকিং নেই। <Link href="/tours" className="underline underline-offset-4">ট্যুর দেখুন</Link>
          </p>
        ) : (
          <ul className="mt-8 divide-y divide-[#cad2c4] rounded-lg border border-[#cad2c4] bg-white">
            {owned.map(({ bookingId, booking }) => {
              if (!booking?.departure) return null;
              const expired = booking.status === "PENDING" && booking.holdExpiresAt &&
                booking.holdExpiresAt.epochMilliseconds <= now;
              const status = expired ? "EXPIRED" : booking.status;
              const policy = termsById.get(bookingId);
              const history = payments.filter((payment) => payment.bookingId === bookingId);
              const pendingPayment = history.some((payment) => payment.status === "PENDING");
              const departureMs = booking.departure.departureDate.epochMilliseconds;
              const cancelBefore = policy ? cancellationDeadline(departureMs, policy.cancellationDays) : 0;
              const active = booking.status === "PENDING" || booking.status === "CONFIRMED";
              const due = takaMinor(booking.dueAmount) ?? BigInt(0);
              const minimum = policy && booking.status === "PENDING"
                ? takaString(depositRequired(booking.totalAmount, policy.minimumDeposit)) : booking.dueAmount;
              return (
                <li key={bookingId} id={booking.bookingNumber} className="scroll-mt-8 space-y-1 p-4 text-sm">
                  <h2 className="text-base font-semibold">{booking.departure.tour?.title}</h2>
                  <p>{date.format(booking.departure.departureDate.epochMilliseconds)}</p>
                  <p className="break-all">{booking.bookingNumber} · {statusLabels[status]}</p>
                  <p>মোট ভাড়া ৳{booking.totalAmount}</p>
                  {status === "PENDING" && booking.holdExpiresAt && (
                    <p>আসন সংরক্ষণের সময় {deadline.format(booking.holdExpiresAt.epochMilliseconds)} পর্যন্ত (বাংলাদেশ সময়)।</p>
                  )}
                  {policy && (
                    <div className="space-y-3 border-t pt-3">
                      <p>যাচাই করা পেমেন্ট ৳{booking.paidAmount} · বাকি ৳{booking.dueAmount}</p>
                      {history.length > 0 && <ul>
                        {history.map((payment) => <li key={payment.id}>
                          {paymentChannels.find(({ method }) => method === payment.method)?.label ?? payment.method} · ৳{payment.amount} · {
                            { PENDING: "যাচাই চলছে", APPROVED: "যাচাই হয়েছে", REJECTED: "গ্রহণ করা হয়নি", REFUNDED: "ফেরত দেওয়া হয়েছে" }[payment.status]
                          }
                        </li>)}
                      </ul>}
                      {active && due > BigInt(0) && !pendingPayment && now < departureMs && (
                        <details open>
                          <summary className="cursor-pointer font-semibold">{expired ? "আগে পাঠানো পেমেন্ট জমা দিন" : "পেমেন্টের তথ্য জমা দিন"}</summary>
                          <p className="my-2">{expired
                            ? "সংরক্ষণের সময় শেষ। নতুন করে টাকা পাঠাবেন না। আগে পাঠিয়ে থাকলে যাচাইয়ের জন্য তথ্য দিন।"
                            : `এখন অন্তত ৳${minimum} পরিশোধ করুন। চাইলে পুরো বাকি ভাড়া দিতে পারেন। পরবর্তী বাকি টাকা যাত্রার আগে জমা দিন।`}</p>
                          {!expired && paymentChannels.map(({ field, label }) => policy[field] && (
                            <p key={field} className="mb-2 break-words whitespace-pre-wrap"><strong>{label}</strong> · {policy[field]}</p>
                          ))}
                          <ActionForm action={manageBookingPayment.bind(null, booking.departureId, bookingId, "submit")} submit="যাচাইয়ের জন্য জমা দিন">
                            <label className="block">পেমেন্ট মাধ্যম
                              <select className="ml-2 rounded border p-1" name="method" defaultValue="" required>
                                <option value="" disabled>বেছে নিন</option>
                                {paymentChannels.map(({ field, method, label }) => policy[field] && <option key={method} value={method}>{label}</option>)}
                              </select>
                            </label>
                            <label className="block">পরিমাণ (টাকা)<input className="block rounded border p-2" name="amount" type="number" min={minimum} max={booking.dueAmount} step="0.01" required /></label>
                            <label className="block">ট্রানজ্যাকশন আইডি<input className="block rounded border p-2" name="reference" maxLength={120} required /></label>
                          </ActionForm>
                        </details>
                      )}
                      {active && now < cancelBefore && !pendingPayment && (
                        <details>
                          <summary className="cursor-pointer font-semibold">বুকিং বাতিল করুন</summary>
                          <p className="my-2">{deadline.format(cancelBefore)} (বাংলাদেশ সময়)-এর আগে বাতিল করা যাবে। এখন বাতিল করলে ফেরত ৳{refundFor(booking.paidAmount, policy.refundPercent)}।</p>
                          <ActionForm action={manageBookingPayment.bind(null, booking.departureId, bookingId, "cancel")} submit="বুকিং বাতিল নিশ্চিত করুন" />
                        </details>
                      )}
                      {policy.cancelledAt && policy.refundAmount && (
                        <p>ফেরতের পরিমাণ ৳{policy.refundAmount}{(takaMinor(policy.refundAmount) ?? BigInt(0)) > BigInt(0) &&
                          (policy.refundedAt ? " · ফেরত দেওয়া হয়েছে" : " · ফেরতের অপেক্ষায়")}</p>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}
