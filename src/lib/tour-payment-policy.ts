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
  if (!await tourPaymentsAvailable(tx)) return null;
  return (tx ?? db).orm.public.TourPaymentPolicy.where({ tourId }).first();
}
