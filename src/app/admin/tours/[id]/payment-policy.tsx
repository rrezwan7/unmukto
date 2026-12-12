import { revalidatePath } from "next/cache";
import { ActionForm, type ActionMessage } from "@/components/action-form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { requireAdminPage } from "@/lib/admin-auth";
import { lockTour } from "@/lib/tour-editor";
import { tourPaymentPolicy, tourPaymentsAvailable } from "@/lib/tour-payment-policy";
import { paymentChannels } from "@/lib/tour-payment-rules";
import { db } from "@/prisma/db";

async function savePolicy(tourId: number, _previous: ActionMessage, form: FormData): Promise<ActionMessage> {
  "use server";
  await requireAdminPage();
  const fields = ["minimumDeposit", "cancellationDays", "refundPercent"] as const;
  const amounts = fields.map((field) => {
    const value = form.get(field);
    return typeof value === "string" && /^\d{1,9}$/.test(value) ? Number(value) : -1;
  });
  const [minimumDeposit, cancellationDays, refundPercent] = amounts;
  const channels = paymentChannels.map(({ field }) => String(form.get(field) ?? "").trim());
  if (minimumDeposit < 500 || cancellationDays < 0 || cancellationDays > 365 ||
      refundPercent < 0 || refundPercent > 100 ||
      !channels.some(Boolean) || channels.some((value) => value.length > 500)) {
    return { error: "Enter a deposit of at least ৳500, 0–365 days, a refund of 0–100%, and at least one payment instruction." };
  }
  const [bkash, rocket, nagad, bankTransfer] = channels.map((value) => value || null);
  const policy = { minimumDeposit, cancellationDays, refundPercent, bkash, rocket, nagad, bankTransfer };
  const saved = await db.transaction(async (tx) => {
    if (!await tourPaymentsAvailable(tx) || !await lockTour(tx, tourId)) return false;
    await tx.orm.public.TourPaymentPolicy.upsert({
      conflictOn: { tourId }, create: { tourId, ...policy }, update: policy,
    });
    return true;
  });
  if (!saved) return { error: "Could not save payment settings for this tour." };
  revalidatePath(`/admin/tours/${tourId}`);
  return { message: "Payment settings saved for new bookings." };
}

export async function PaymentPolicy({ tourId }: { tourId: number }) {
  if (!await tourPaymentsAvailable()) return null;
  const policy = await tourPaymentPolicy(tourId);
  return (
    <section className="space-y-3 rounded-lg border bg-card p-5">
      <h2 className="text-lg font-semibold">Payments and cancellations</h2>
      <p className="text-sm text-muted-foreground">
        Saving enables manual payments for signed-in customers. Leave a method blank to hide it.
        Customers see these instructions when they pay. Changes apply to new bookings.
      </p>
      <ActionForm action={savePolicy.bind(null, tourId)} submit="Save payment settings">
        <div className="grid gap-3 sm:grid-cols-3">
          <label>Minimum deposit (BDT)<Input name="minimumDeposit" type="number" min={500} max={999999999} defaultValue={policy?.minimumDeposit ?? 500} required /></label>
          <label>Cancellation cutoff (days before departure)<Input name="cancellationDays" type="number" min={0} max={365} defaultValue={policy?.cancellationDays ?? 7} required /></label>
          <label>Refund (% of verified payments)<Input name="refundPercent" type="number" min={0} max={100} defaultValue={policy?.refundPercent ?? 100} required /></label>
        </div>
        {paymentChannels.map(({ field, label }) => (
          <label key={field} className="block">{label} payment instructions
            <Textarea name={field} defaultValue={policy?.[field] ?? ""} maxLength={500} />
          </label>
        ))}
      </ActionForm>
    </section>
  );
}
