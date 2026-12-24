import {Submit} from "../../admin-tools";
import {logActivity} from "@/lib/staff";
import { revalidatePath } from "next/cache";
import { ActionForm, type ActionMessage } from "@/components/action-form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { requireAdminPage } from "@/lib/admin-auth";
import { lockTour } from "@/lib/tour-editor";
import Link from "next/link";
import { tourPaymentsAvailable } from "@/lib/tour-payment-policy";
import { paymentChannels } from "@/lib/tour-payment-rules";
import { db } from "@/prisma/db";

async function savePolicy(tourId: number, _previous: ActionMessage, form: FormData): Promise<ActionMessage> {
  "use server";
  const actor=await requireAdminPage(tourId ? "manage":"owner");
  const fields = ["minimumDeposit", "cancellationDays", "refundPercent"] as const;
  const amounts = fields.map((field) => {
    const value = form.get(field);
    return typeof value === "string" && /^\d{1,9}$/.test(value) ? Number(value) : -1;
  });
  const [minimumDeposit, cancellationDays, refundPercent] = amounts;
  const channels = paymentChannels.map(({ field }) => String(form.get(field) ?? "").trim());
  if (
    minimumDeposit < 500 ||
    cancellationDays < 0 ||
    cancellationDays > 365 ||
    refundPercent < 0 ||
    refundPercent > 100 ||
    !channels.some(Boolean) ||
    channels.some((value) => value.length > 500)
  ) {
    return {
      error:
        "Enter a deposit of at least ৳500, 0–365 days, a refund of 0–100%, and at least one payment instruction.",
    };
  }
  const [bkash, rocket, nagad, bankTransfer] = channels.map((value) => value || null);
  const policy = { minimumDeposit, cancellationDays, refundPercent, bkash, rocket, nagad, bankTransfer };
  const saved = await db.transaction(async (tx) => {
    if (!tourId) {
      await tx.orm.public.PaymentDefaults.upsert({
        conflictOn: { id: 1 },
        create: { id: 1, ...policy },
        update: policy,
      });
      return true;
    }
    if (!(await lockTour(tx, tourId))) return false;
    await tx.orm.public.Tour.where({ id: tourId }).update({ usePaymentDefaults: false });
    await tx.orm.public.TourPaymentPolicy.upsert({
      conflictOn: { tourId },
      create: { tourId, ...policy },
      update: policy,
    });
    return true;
  });
  if (!saved) return { error: "Could not save payment settings for this tour." };
  await logActivity(actor,"Settings",tourId?"Updated payment policy for tour #"+tourId:"Updated payment defaults");
  revalidatePath("/", "layout");
  return { message: "Payment settings saved for new bookings." };
}

async function inherit(tourId: number) {
  "use server";
  const actor=await requireAdminPage(tourId ? "manage":"owner");
  await db.transaction(async (tx) => {
    if (await lockTour(tx, tourId))
      await tx.orm.public.Tour.where({ id: tourId }).update({ usePaymentDefaults: true });
  });
  await logActivity(actor,"Settings",tourId?"Updated payment policy for tour #"+tourId:"Updated payment defaults");
  revalidatePath("/", "layout");
}

export async function PaymentPolicy({ tourId = 0 }: { tourId?: number }) {
  const operator=await requireAdminPage(tourId?"manage":"owner");
  if (!(await tourPaymentsAvailable())) return null;
  const [tour, defaults, custom] = await Promise.all([
    tourId ? db.orm.public.Tour.where({ id: tourId }).first() : null,
    db.orm.public.PaymentDefaults.where({ id: 1 }).first(),
    tourId ? db.orm.public.TourPaymentPolicy.where({ tourId }).first() : null,
  ]);
  const current = tour?.usePaymentDefaults ? defaults : custom;
  const policy = custom ?? defaults;
  const editor = (
    <ActionForm
      action={savePolicy.bind(null, tourId)}
      submit={tourId ? "Save custom settings" : "Save defaults"}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <label>
          Minimum deposit (BDT)
          <Input
            name="minimumDeposit"
            type="number"
            min={500}
            max={999999999}
            defaultValue={policy?.minimumDeposit ?? 500}
            required
          />
        </label>
        <label>
          Cancellation cutoff (days before departure)
          <Input
            name="cancellationDays"
            type="number"
            min={0}
            max={365}
            defaultValue={policy?.cancellationDays ?? 7}
            required
          />
        </label>
        <label>
          Refund (% of verified payments)
          <Input
            name="refundPercent"
            type="number"
            min={0}
            max={100}
            defaultValue={policy?.refundPercent ?? 100}
            required
          />
        </label>
      </div>
      {paymentChannels.map(({ field, label }) => (
        <label key={field} className="block">
          {label} payment instructions
          <Textarea name={field} defaultValue={policy?.[field] ?? ""} maxLength={500} />
        </label>
      ))}
    </ActionForm>
  );
  return (
    <section id="payments" className="space-y-4 rounded-xl border bg-card p-5 text-sm">
      <h2 className="text-lg font-semibold">Payments and cancellations</h2>
      {tour ? (
        <div className="space-y-2">
          <p className="font-semibold">
            {tour.usePaymentDefaults ? "Using defaults" : "Tour settings"} ·{" "}
            {current
              ? "৳" +
                current.minimumDeposit +
                " deposit · " +
                current.refundPercent +
                "% refund · " +
                current.cancellationDays +
                (current.cancellationDays === 1 ? " day before departure" : " days before departure")
              : "Setup required"}
          </p>
          {current && (
            <p>
              {paymentChannels
                .filter((c) => current[c.field])
                .map((c) => c.label)
                .join(" · ")}
            </p>
          )}
          <div className="flex flex-wrap gap-4 text-emerald-800 underline">
            {operator.role==="owner"&&<Link href="/admin/payment-settings">{defaults ? "View defaults" : "Set up defaults"}</Link>}
            {!tour.usePaymentDefaults && defaults && (
              <form action={inherit.bind(null, tourId)}>
                <Submit label="Use defaults"/>
              </form>
            )}
          </div>
        </div>
      ) : (
        <p>
          New tours use these settings. Changes apply to future bookings on tours using defaults. Existing
          bookings and custom settings stay unchanged.
        </p>
      )}
      <p className="text-muted-foreground">
        Leave a payment method blank to hide it. Customers see these instructions when paying.
      </p>
      {tour ? (
        <details open={!current} key={String(tour.usePaymentDefaults) + Boolean(current)}>
          <summary className="mb-3 cursor-pointer font-semibold">
            {tour.usePaymentDefaults ? "Override for this tour" : "Edit tour settings"}
          </summary>
          {editor}
        </details>
      ) : (
        editor
      )}
    </section>
  );
}
