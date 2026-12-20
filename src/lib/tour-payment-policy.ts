import "server-only";
import { db } from "@/prisma/db";
import type { BookingTransaction } from "@/lib/reservation-inventory";

export async function tourPaymentsAvailable(tx?: BookingTransaction) {
  const plan = db.raw.sql`
    SELECT to_regclass('public."BookingPaymentTerms"') IS NOT NULL AS ready
  `.returnsRow({ ready: "pg/bool@1" }).build();
  const [schema] = tx ? await tx.query(plan) : await db.runtime().query(plan);
  return schema.ready;
}

export async function tourPaymentPolicy(tourId: number, tx?: BookingTransaction) {
  const orm = (tx ?? db).orm.public;
  const tour = await orm.Tour.where({ id: tourId }).select("usePaymentDefaults").first();
  if (!tour?.usePaymentDefaults) return orm.TourPaymentPolicy.where({ tourId }).first();
  if (tx) {
    await tx.query(db.raw.sql`SELECT id FROM "PaymentDefaults" WHERE id=1 FOR SHARE`.returnsRow({id:"pg/int4@1"}).build());
  }
  const defaults = await orm.PaymentDefaults.where({ id: 1 }).first();
  if (!defaults) return null;
  const { minimumDeposit, cancellationDays, refundPercent, bkash, rocket, nagad, bankTransfer } = defaults;
  return { tourId, minimumDeposit, cancellationDays, refundPercent, bkash, rocket, nagad, bankTransfer };
}
