"use client";

import { useActionState, useId, useRef } from "react";
import { manageBookingPayment } from "./payment-actions";
import { dashboardFormat } from "@/lib/customer-bookings";

export function CancelBooking({ bookingId, departureId, title, reference, refund, deadline, english }: {
  bookingId: number; departureId: number; title: string; reference: string;
  refund: string; deadline: number; english: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const format = dashboardFormat(english);
  const [state, action, pending] = useActionState(manageBookingPayment.bind(null, departureId, bookingId, "cancel"), {});
  return (
    <>
      <button type="button" className="min-h-11 font-semibold text-red-800 underline underline-offset-4"
        onClick={() => dialog.current?.showModal()}>
        {english ? "Cancel booking" : "বুকিং বাতিল করুন"}
      </button>
      <dialog ref={dialog} aria-labelledby={heading} onCancel={event => { if (pending) event.preventDefault(); }}
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white p-6 text-[#193d32] shadow-xl backdrop:bg-black/50">
        <h2 id={heading} className="text-xl font-bold">{english ? "Cancel this booking?" : "এই বুকিং বাতিল করবেন?"}</h2>
        <p className="mt-3 break-words">{title} · {reference}</p>
        <p className="my-3 rounded-xl bg-[#edf2e9] p-3 font-bold">
          {english ? "Estimated refund" : "সম্ভাব্য ফেরত"} · {format.money(refund)}
        </p>
        <p>{english ? "Cancel before" : "বাতিলের শেষ সময়"} {format.deadline(deadline)} ({english ? "Bangladesh time" : "বাংলাদেশ সময়"})</p>
        <p className="mt-2">{english ? "This releases the entire group's seats and rooms. You cannot undo this." : "সবার আসন ও রুম ছেড়ে দেওয়া হবে। একবার বাতিল করলে আর ফিরিয়ে আনা যাবে না।"}</p>
        <form action={action} className="mt-5 grid gap-2">
          <input type="hidden" name="refund" value={refund} />
          <button type="button" autoFocus disabled={pending} className="min-h-12 rounded-xl bg-[#254f3e] px-4 font-semibold text-white"
            onClick={() => dialog.current?.close()}>{english ? "Keep booking" : "বুকিং রাখুন"}</button>
          <button type="submit" disabled={pending} className="min-h-12 rounded-xl border border-red-200 px-4 font-semibold text-red-800">
            {pending ? "…" : english ? "Confirm cancellation" : "বুকিং বাতিল নিশ্চিত করুন"}
          </button>
          {state.error && <p role="alert" className="text-red-800">{state.error}</p>}
        </form>
      </dialog>
    </>
  );
}
