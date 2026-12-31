import { Temporal } from "temporal-polyfill";
import { getPublicTours } from "@/lib/catalog";
import { ActionForm } from "@/components/action-form";
import { changeBooking } from "./change-actions";
import { changesFor, current, dateLabel } from "@/lib/change-server";
import { reasons, activeChanges, type Proposal, type Entry } from "@/lib/changes";
import { db } from "@/prisma/db";
import { ChangeEditor } from "./admin/bookings/[id]/change-editor";
import { input } from "./admin/bookings/[id]/change-styles";
import type { Operator } from "@/lib/staff-policy";
import { dashboardFormat } from "@/lib/customer-bookings";
import { getCustomerSession } from "@/customer-auth";
import { takaMinor } from "@/lib/tour-payment-rules";
import Link from "next/link";
const names: Record<string, string> = {
  Requested: "অনুরোধ করা হয়েছে",
  Proposed: "প্রস্তাবিত",
  Accepted: "সম্মতি দেওয়া হয়েছে",
  Applied: "পরিবর্তিত",
  Rejected: "প্রত্যাখ্যাত",
  Withdrawn: "প্রত্যাহার",
  Refunded: "ফেরত দেওয়া হয়েছে",
};
function Comparison({ p, en, admin }: { p: Proposal; en: boolean; admin: boolean }) {
  const fmt = dashboardFormat(en);
  const label = (a: string, b: string) => (en ? a : b);
  return (
    <div className="my-3 space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        {[p.before, p.after].map((data, i) => (
          <div className="space-y-1 rounded-xl bg-muted p-3 wrap-anywhere" key={i}>
            <strong>{i ? label("Revised", "পরিবর্তিত") : label("Original", "আগের")}</strong>
            <p>
              {i ? p.afterDate : p.beforeDate} · {i ? p.afterRoom : p.beforeRoom}
            </p>
            {(admin ||
              p.before.name !== p.after.name ||
              p.before.phone !== p.after.phone ||
              p.before.email !== p.after.email) && (
              <p>
                {data.name} · {data.phone} {data.email}
              </p>
            )}
            {data.people.map((x, j) => (
              <p key={j}>
                {x.name} ·{" "}
                {en ? x.type : { ADULT: "প্রাপ্তবয়স্ক", CHILD: "শিশু", INFANT: "২ বছরের কম" }[x.type]}{" "}
                {x.phone}
              </p>
            ))}
            <strong className="block text-lg">{fmt.money(i ? p.total : p.oldTotal)}</strong>
          </div>
        ))}
      </div>
      <p>
        {label("Paid", "পরিশোধিত")} {fmt.money(p.paid)} ·{" "}
        {label("Change fee included", "পরিবর্তন ফি অন্তর্ভুক্ত")} {fmt.money(String(p.fee))}
      </p>
      <p className="font-semibold text-emerald-800">
        {Number(p.refund) > 0
          ? label("Refund due", "ফেরত প্রাপ্য") + " " + fmt.money(p.refund)
          : label("Remaining balance", "বাকি") + " " + fmt.money(p.due)}{" "}
        · {label("Fare difference", "ভাড়ার পার্থক্য")} {p.increase ? "+" : ""}
        {fmt.money(String(Number(p.total) - Number(p.oldTotal)))}
      </p>
      {p.release && (
        <p className="text-xs">
          {label(
            "Seat and room assignments may change. Availability is checked again at approval.",
            "আসন ও রুম বদলাতে পারে। অনুমোদনের আগে প্রাপ্যতা যাচাই হবে।",
          )}
        </p>
      )}
    </div>
  );
}
export async function ChangeReview({ id, staff, en = true }: { id: number; staff?: Operator; en?: boolean }) {
  const { b, before, from, tour } = await current(id);
  if (
    !staff &&
    (!b.accountBooking ||
      (await getCustomerSession())?.customerAccountId !== b.accountBooking.customerAccountId)
  )
    return null;
  const rows = await changesFor(id);
  const open = rows.find((r) => activeChanges.includes(r.state));
  const pending = rows.find((r) => !r.refundRef && takaMinor(r.refund)! > 0);
  const now = Temporal.Now.instant().epochMilliseconds;
  const edit = b.status === "CONFIRMED" && from.departureDate.epochMilliseconds > now;
  if (!edit && !rows.length) return null;
  const account = staff?.role === "accountant",
    manager = staff?.role === "manager" || staff?.role === "owner";
  const t = (a: string, bn: string) => (en ? a : bn);
  const action = (op: Parameters<typeof changeBooking>[4], r = open) =>
    changeBooking.bind(null, id, b.departureId, r?.id ?? 0, r?.revision ?? 0, op, en);
  const p: Proposal | undefined = open?.proposal ? JSON.parse(open.proposal) : undefined;
  const available = edit && !account ? (await getPublicTours()).filter((r) => r.tourId === tour.id) : [];
  const options =
    edit && !account
      ? (
          await db.orm.public.Departure.where({ tourId: tour.id })
            .include("roomOptions")
            .orderBy((d) => d.departureDate.asc())
            .all()
        )
          .filter(
            (d) =>
              d.id === from.id ||
              (d.customerVisible && d.bookingOpen && d.departureDate.epochMilliseconds > now),
          )
          .map((d) => ({
            id: d.id,
            label:
              dateLabel(d.departureDate) +
              (d.id === from.id
                ? t(" · Current", " · বর্তমান")
                : " · " +
                  dashboardFormat(en).number(available.find((r) => r.id === d.id)?.seats ?? 0) +
                  t(" seats open", "টি আসন খালি")),
            rooms: [
              ...(d.id === from.id && !b.roomOptionId ? [{ id: 0, label: "Current arrangement" }] : []),
              ...d.roomOptions
                .filter((r) => r.isAvailable || r.id === b.roomOptionId)
                .map((r) => ({ id: r.id, label: r.roomType + " · +৳" + r.surcharge })),
            ],
          }))
      : [];
  const confirm = (text: string) => (
    <label className="flex items-start gap-2 py-2">
      <input className="mt-1 size-4 shrink-0" type="checkbox" required name="confirm" />
      {text}
    </label>
  );
  return (
    <section id="changes" className="my-4 space-y-3 rounded-2xl border bg-card p-4 text-sm wrap-anywhere">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{t("Booking changes", "বুকিং পরিবর্তন")}</h2>
        {staff && b.guestContactPhone && (
          <div className="flex gap-3">
            <a className="underline" href={"tel:" + b.guestContactPhone.replace(/[^+\d]/g, "")}>
              Call
            </a>
            <a
              className="underline"
              href={"https://wa.me/" + b.guestContactPhone.replace(/\D/g, "").replace(/^0/, "880")}
              target="_blank"
              rel="noreferrer"
            >
              WhatsApp ↗
            </a>
          </div>
        )}
      </div>
      {pending && (
        <div className="space-y-2 rounded-xl border p-3">
          <strong>
            {t("Adjustment refund pending", "পরিবর্তনের টাকা ফেরত বাকি")} ·{" "}
            {dashboardFormat(en).money(pending.refund)}
          </strong>
          {(manager || account) && (
            <ActionForm action={action("refund", pending)} submit="Record adjustment refund">
              <label>
                Amount already returned (BDT)
                <input required name="amount" className={input} inputMode="decimal" />
              </label>
              <label>
                Refund reference
                <input required name="reference" className={input} />
              </label>
              {confirm("I already sent this refund manually.")}
            </ActionForm>
          )}
        </div>
      )}
      {open && (
        <div className="space-y-2">
          <strong>
            {en ? open.state : names[open.state]} · {reasons[open.kind as keyof typeof reasons]?.[en ? 0 : 1]}
          </strong>
          <p>{open.message}</p>
          {(JSON.parse(open.history) as Entry[])[0]?.state === "Requested" && (
            <p>{JSON.parse(open.history)[0].note}</p>
          )}
          {p && <Comparison p={p} en={en} admin={!!staff} />}
          <p>
            {t(
              "Your original booking stays in place until approval.",
              "অনুমোদনের আগে মূল বুকিং অপরিবর্তিত থাকবে।",
            )}
          </p>
          {!staff && p?.increase && open.state === "Proposed" && (
            <ActionForm
              action={action("accept")}
              submit={t("Accept revised fare", "নতুন ভাড়ায় সম্মতি দিন")}
            >
              {confirm(t("I accept the revised price and balance.", "নতুন ভাড়া ও বাকি টাকায় সম্মত।"))}
            </ActionForm>
          )}
          {!staff && (
            <details>
              <summary className="cursor-pointer">{t("Withdraw request", "অনুরোধ প্রত্যাহার")}</summary>
              <ActionForm action={action("withdraw")} submit={t("Withdraw", "প্রত্যাহার করুন")}>
                {confirm(t("Keep my original booking.", "আগের বুকিং রাখুন।"))}
              </ActionForm>
            </details>
          )}
          {staff &&
            p &&
            edit &&
            !account &&
            (p.financial && !manager ? (
              <p>Manager approval required.</p>
            ) : p.increase && b.accountBooking && open.state !== "Accepted" ? (
              <p>Awaiting customer acceptance in My Trips.</p>
            ) : (
              <ActionForm action={action("apply")} submit="Confirm changes">
                <input name="target" type="hidden" value={p.after.trip} />
                {p.increase && !b.accountBooking && (
                  <>
                    <label>
                      <input name="consent" type="checkbox" required /> Guest accepted the new fare
                    </label>
                    <input
                      className={input}
                      name="reason"
                      placeholder="How and when was consent received?"
                      required
                    />
                  </>
                )}
                {confirm("I checked the revised details, assignments and payment adjustment.")}
              </ActionForm>
            ))}
          {staff && !account && (
            <details>
              <summary className="cursor-pointer">Decline or discard</summary>
              <ActionForm action={action("reject")} submit="Close request">
                <input name="reason" required className={input} placeholder="Reason visible to customer" />
                {confirm("Keep the original booking.")}
              </ActionForm>
            </details>
          )}
        </div>
      )}
      {edit && staff && !account && (
        <ChangeEditor
          key={open?.revision ?? -1}
          id={id}
          initial={p?.after ?? before}
          dates={options}
          change={open?.id ?? 0}
          source={from.id}
          revision={open?.revision ?? 0}
          owner={staff.role === "owner"}
          fee={tour.modificationFee}
        />
      )}
      {edit && !staff && !open && (
        <details>
          <summary className="cursor-pointer font-semibold text-emerald-800">
            {t("Request change", "পরিবর্তনের অনুরোধ")}
          </summary>
          <ActionForm action={action("request")} submit={t("Submit request", "অনুরোধ পাঠান")}>
            <label>
              {t("What would you like to change?", "কী পরিবর্তন করতে চান?")}
              <select name="kind" className={input}>
                {Object.entries(reasons).map(([key, val]) => (
                  <option key={key} value={key}>
                    {val[en ? 0 : 1]}
                  </option>
                ))}
              </select>
            </label>
            <select name="preferred" aria-label={t("Preferred date", "পছন্দের তারিখ")} className={input}>
              <option value="">{t("Preferred date (optional)", "পছন্দের তারিখ (ঐচ্ছিক)")}</option>
              {options
                .filter((d) => d.id !== from.id)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
            </select>
            <textarea
              className={input}
              name="message"
              maxLength={500}
              placeholder={t("Message (optional)", "বার্তা (ঐচ্ছিক)")}
            />
            <p>
              {t(
                "Changes require approval. Your booking stays unchanged for now.",
                "অনুমোদনের আগে বুকিং অপরিবর্তিত থাকবে।",
              )}
            </p>
          </ActionForm>
        </details>
      )}
      {staff && edit && (
        <Link
          className="block underline"
          href={"/admin/departures/" + from.id + "?tab=assignments&assignmentBooking=" + id}
        >
          Review seat and room assignments →
        </Link>
      )}
      {rows.length > 0 && (
        <details>
          <summary className="cursor-pointer">{t("Change history", "পরিবর্তনের ইতিহাস")}</summary>
          {rows.map((r) => (
            <div key={r.id} className="mt-3 border-t pt-2">
              {r.message && <p>{r.message}</p>}
              {(JSON.parse(r.history) as Entry[])
                .slice()
                .reverse()
                .map((e, i) => (
                  <p key={i} className="py-1">
                    {new Date(e.at).toLocaleString(en ? "en-GB" : "bn-BD", {
                      timeZone: "Asia/Dhaka",
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}{" "}
                    · {en ? e.state : names[e.state]} {staff && " · " + e.actor}{" "}
                    {(staff || e.state === "Rejected" || e.state === "Refunded") && e.note}
                  </p>
                ))}
              {!!r.proposal && r.id !== open?.id && (
                <Comparison p={JSON.parse(r.proposal)} en={en} admin={!!staff} />
              )}
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
