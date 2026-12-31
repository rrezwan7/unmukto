"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/prisma/db";
import { eventData } from "@/lib/staff";
import { requireAdminPage } from "@/lib/admin-auth";
import { getCustomerSession } from "@/customer-auth";
import { bookingIdIsValid } from "@/lib/departure-booking-quote";
import { lockDeparture } from "@/lib/reservation-inventory";
import {
  changesFor,
  current,
  quoteChange,
  unlocked,
  check,
  parseEdit,
  applyChange,
  ChangeError,
} from "@/lib/change-server";
import { activeChanges, reasons, type Entry, type Proposal } from "@/lib/changes";
import { takaMinor } from "@/lib/tour-payment-rules";
import type { ActionMessage } from "@/components/action-form";

export async function saveFee(id: number, _: ActionMessage, f: FormData): Promise<ActionMessage> {
  const user = await requireAdminPage("owner");
  const fee = Number(f.get("fee"));
  if (!bookingIdIsValid(id) || !Number.isInteger(fee) || fee < 0 || fee > 1000000)
    return { error: "Enter a fee between 0 and 1,000,000." };
  await db.transaction(async (tx) => {
    await tx.orm.public.Tour.where({ id }).update({ modificationFee: fee });
    await tx.orm.public.StaffEvent.create(
      eventData(user, "Settings", "Tour #" + id + " · Change fee ৳" + fee),
    );
  });
  revalidatePath("/admin/tours/" + id);
  return { message: "Fee updated" };
}

type Op = "request" | "withdraw" | "accept" | "prepare" | "apply" | "reject" | "refund";
export async function changeBooking(
  id: number,
  source: number,
  key: number,
  rev: number,
  op: Op,
  en: boolean,
  _: ActionMessage,
  f: FormData,
): Promise<ActionMessage> {
  const personal = ["request", "withdraw", "accept"].includes(op);
  const customer = personal ? await getCustomerSession() : null;
  const staff = personal ? null : await requireAdminPage(op === "refund" ? "finance" : "customers");
  if (!bookingIdIsValid(id) || !bookingIdIsValid(source) || (!customer && !staff))
    return { error: "Sign in again." };
  const field = (k: string) => String(f.get(k) ?? "").trim();
  const reason = field("reason"),
    confirmed = field("confirm") === "on";
  const actor = staff?.name ?? "Customer";
  try {
    const message = await db.transaction(async (tx) => {
      const o = tx.orm.public;
      if (customer)
        check(
          await o.CustomerBooking.where({
            bookingId: id,
            customerAccountId: customer.customerAccountId,
          }).first(),
          "Not available.",
        );
      const target =
        op === "prepare" ? Number(field("trip")) : op === "apply" ? Number(field("target")) : source;
      check(bookingIdIsValid(target), "Select a departure.");
      for (const dep of [...new Set([source, target])].sort((a, b) => a - b))
        check(await lockDeparture(tx, dep), "Departure unavailable.");
      const c = await current(id, tx);
      check(c.b.departureId === source, "This booking moved. Refresh and review.");
      const rows = await changesFor(id, tx);
      const open = rows.find((r) => activeChanges.includes(r.state));
      const row = rows.find((r) => r.id === key);
      const outstanding = rows.find((r) => takaMinor(r.refund)! > 0 && !r.refundRef);
      const stale = "This request changed. Refresh and review it.";
      check(key ? row && row.revision === rev && (op === "refund" || row.id === open?.id) : !open, stale);
      const history: Entry[] = row ? JSON.parse(row.history) : [];
      const proposal: Proposal | undefined = row?.proposal ? JSON.parse(row.proposal) : undefined;
      const record = async (
        state: string,
        note: string,
        patch: Partial<{ proposal: string; refund: string; refundRef: string; refundedAt: string }> = {},
      ) => {
        history.push({ actor, at: new Date().toISOString(), state, note });
        const data = { ...patch, history: JSON.stringify(history), state };
        if (row) await o.BookingChange.where({ id: row.id }).update({ ...data, revision: rev + 1 });
        else
          await o.BookingChange.create({
            ...data,
            bookingId: id,
            kind: personal ? field("kind") : "other",
            message: personal ? field("message") : "",
          });
        if (staff)
          await o.StaffEvent.create(
            eventData(
              staff,
              op === "refund" ? "Payments" : "Bookings",
              c.b.bookingNumber + " · Change " + state,
            ),
          );
      };
      if (op === "refund") {
        const reference = field("reference").toUpperCase();
        check(
          row &&
            outstanding?.id === key &&
            confirmed &&
            reference.length >= 3 &&
            reference.length <= 100 &&
            takaMinor(field("amount")) === takaMinor(row.refund),
          "Verify the refund amount, reference and confirmation.",
        );
        check(
          !(await o.BookingChange.where({ refundRef: reference }).first()) &&
            !(await o.BookingPaymentTerms.where({ refundReference: reference }).first()),
          "Refund reference already recorded.",
        );
        await record("Refunded", reference, { refundRef: reference, refundedAt: new Date().toISOString() });
        return "Refund recorded";
      }
      if (op === "withdraw" || op === "reject") {
        check(
          row && confirmed && (personal || (reason.length > 0 && reason.length <= 500)),
          "Confirm the decision and give a reason.",
        );
        await record(personal ? "Withdrawn" : "Rejected", personal ? "" : reason);
        return personal && !en ? "অনুরোধ প্রত্যাহার হয়েছে।" : "Request closed";
      }
      await unlocked(tx, c);
      if (op === "request") {
        check(
          !open && !key && Object.hasOwn(reasons, field("kind")) && field("message").length <= 500,
          "Invalid request.",
        );
        const preferred = Number(field("preferred"));
        let note = "";
        if (preferred) {
          check(bookingIdIsValid(preferred), "Invalid departure.");
          const date = await o.Departure.where({
            id: preferred,
            tourId: c.from.tourId,
            customerVisible: true,
            bookingOpen: true,
          }).first();
          check(
            date && date.id !== source && date.departureDate.epochMilliseconds > Date.now(),
            "Invalid departure.",
          );
          note =
            "Preferred departure #" +
            preferred +
            " · " +
            date.departureDate.toZonedDateTimeISO("Asia/Dhaka").toPlainDate().toString();
        }
        await record("Requested", note);
        return en ? "Request submitted" : "অনুরোধ পাঠানো হয়েছে।";
      }
      if (op === "accept") {
        check(row?.state === "Proposed" && proposal?.increase && confirmed, "Confirm the revised fare.");
        await record("Accepted", "");
        return en ? "Accepted. Waiting for staff approval." : "সম্মতি দেওয়া হয়েছে। অনুমোদনের অপেক্ষায়।";
      }
      check(staff, "Not allowed.");
      if (op === "prepare") {
        const override = field("fee");
        check(!override || staff.role === "owner", "Only the owner can override a fee.");
        const { proposal: p } = await quoteChange(
          tx,
          c,
          parseEdit(f),
          reason,
          override ? Number(override) : null,
        );
        check(!p.financial || !outstanding, "Record the outstanding refund first.");
        await record("Proposed", reason, { proposal: JSON.stringify(p) });
        return "Review the proposed change before applying.";
      }
      check(
        op === "apply" && row && proposal && confirmed && proposal.after.trip === target,
        "Confirm this proposal first.",
      );
      check(
        !proposal.financial || staff.role === "manager" || staff.role === "owner",
        "Manager approval required.",
      );
      check(!proposal.financial || !outstanding, "Record the outstanding refund first.");
      if (proposal.increase)
        check(
          c.b.accountBooking
            ? row.state === "Accepted"
            : field("consent") === "on" && reason.length >= 3 && reason.length <= 500,
          "Customer consent is required.",
        );
      const result = await quoteChange(tx, c, proposal.after, proposal.reason, proposal.fee);
      check(
        result.proposal.version === proposal.version,
        "Pricing, payment, dates or assignments changed. Prepare a fresh proposal.",
      );
      await applyChange(tx, c, result);
      await record("Applied", proposal.increase && !c.b.accountBooking ? "Guest consent · " + reason : "", {
        refund: proposal.refund,
      });
      return "Booking updated";
    });
    revalidatePath("/", "layout");
    return { message };
  } catch (e) {
    if (e instanceof ChangeError)
      return {
        error:
          personal && !en ? "অনুরোধটি প্রক্রিয়া করা যায়নি। তথ্য যাচাই করে আবার চেষ্টা করুন।" : e.message,
      };
    throw e;
  }
}
