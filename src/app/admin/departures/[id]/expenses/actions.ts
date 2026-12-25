"use server";
import { revalidatePath } from "next/cache";
import sharp from "sharp";
import { Temporal } from "temporal-polyfill";
import { db } from "@/prisma/db";
import { requireAdminPage } from "@/lib/admin-auth";
import { allows } from "@/lib/staff-policy";
import { eventData } from "@/lib/staff";
import { lockDeparture } from "@/lib/reservation-inventory";
import { isDatabaseId } from "@/lib/tour-editor";
import { dataSource, ledgers, today, type Source } from "@/lib/reports/ledgers";
import { blockers, snapshot, zero } from "@/lib/reports/profit";
import { takaMinor, takaString } from "@/lib/tour-payment-rules";
import type { ActionMessage } from "@/components/action-form";

class Invalid extends Error {}
function check(ok: unknown, msg = "Action unavailable. Refresh the page and try again."): asserts ok {
  if (!ok) throw new Invalid(msg);
}
function field(f: FormData, key: string, max = 120, required = false) {
  const value = String(f.get(key) ?? "").trim();
  check(value.length <= max && (!required || value), "Check " + key + " and try again.");
  return value;
}
function amount(value: string, allowZero = false) {
  const n = takaMinor(value);
  check(
    value.length <= 13 && n !== null && (allowZero || n > zero),
    "Enter a valid BDT amount with up to two decimals.",
  );
  return n;
}
function day(value: string) {
  check(
    /^\d{4}-\d\d-\d\d$/.test(value) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().slice(0, 10) === value,
    "Choose a valid date.",
  );
  return value;
}
function budget(f: FormData) {
  const guests = Number(f.get("guests"));
  check(Number.isInteger(guests) && guests > 0 && guests <= 10000, "Enter the expected passenger count.");
  const names = f.getAll("line"),
    rates = f.getAll("rate"),
    basis = f.getAll("basis");
  check(
    names.length > 0 && names.length <= 40 && rates.length === names.length && basis.length === names.length,
  );
  const lines = names.map((item, i) => {
    const name = String(item).trim();
    check(name && name.length <= 80, "Give each budget item a name.");
    return { name, amount: takaString(amount(String(rates[i]), true)), perPerson: basis[i] === "person" };
  });
  return JSON.stringify({ guests, fare: takaString(amount(field(f, "fare"))), lines });
}
async function proof(file: FormDataEntryValue | null) {
  if (!(file instanceof File) || !file.size) return;
  check(file.size <= 750000, "Use a receipt smaller than 750 KB.");
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 24000000 });
    if (!["jpeg", "webp", "png"].includes((await image.metadata()).format ?? "")) throw Error();
    return (
      await image
        .rotate()
        .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
        .webp()
        .toBuffer()
    ).toString("base64");
  } catch {
    throw new Invalid("Use a valid JPG, PNG or WebP receipt.");
  }
}
export async function save(
  id: number,
  source: Source,
  revision: number,
  action: string,
  expenseId: number,
  _: ActionMessage,
  f: FormData,
): Promise<ActionMessage> {
  const user = await requireAdminPage("staff");
  const finance = allows(user, "finance");
  const coordinator = user.role === "coordinator" && allows(user, "trip", id);
  if (!isDatabaseId(id) || source !== dataSource(source) || (!finance && !(coordinator && action === "add")))
    return { error: "Access denied." };
  try {
    const receipt = ["add", "edit"].includes(action) ? await proof(f.get("receipt")) : undefined;
    await db.transaction(async (tx) => {
      check(await lockDeparture(tx, id));
      const [l] = await ledgers(source, id, tx);
      check(l && (!coordinator || l.demo === (source === "demo")));
      check((l.book?.revision ?? 0) === revision, "This trip changed. Refresh before saving again.");
      check(Boolean(l.book?.closed) === (action === "reopen"));
      const demo = source === "demo";
      const ledgerId = l.book?.id ?? (await tx.orm.public.TripLedger.create({ departureId: id, demo })).id;
      const ledger = tx.orm.public.TripLedger.where({ id: ledgerId });
      let details = "";
      const old = l.expenses.find((e) => e.id === expenseId);
      if (action === "budget") {
        await ledger.update({ budget: budget(f) });
      } else if (action === "close") {
        check(user.role === "accountant" || user.role === "owner");
        check(
          l.finish < today() && !blockers(l.totals, l.pending) && f.get("confirm"),
          "Finish the trip and settle all balances before closing.",
        );
        await ledger.update({
          closedAt: Temporal.Now.instant().toString(),
          closedBy: user.name,
          snapshot: snapshot(l.totals),
        });
      } else if (action === "reopen") {
        check(user.role === "owner");
        details = field(f, "reason", 160, true);
        await ledger.update({ closedAt: null, closedBy: null, snapshot: null });
      } else if (action === "add" || action === "edit") {
        check(action === "add" || old?.state === "approved");
        const total = amount(field(f, "amount")),
          mode = field(f, "mode");
        check(["paid", "partial", "unpaid"].includes(mode));
        const paid = mode === "paid" ? total : mode === "unpaid" ? zero : amount(field(f, "paid"));
        check(mode !== "partial" || paid < total, "Partial payment must be less than the expense.");
        const spentOn = day(field(f, "spentOn")),
          dueOn = paid < total ? day(field(f, "dueOn")) : "";
        check(
          spentOn <= today() && (!dueOn || dueOn >= spentOn),
          "Use an expense date up to today and a due date on or after it.",
        );
        const data = {
          category: field(f, "category", 60, true),
          description: field(f, "description", 160, true),
          amount: takaString(total),
          paid: takaString(paid),
          spentOn,
          dueOn,
          vendor: field(f, "vendor", 100, paid < total),
          notes: field(f, "notes", 500),
          ...(receipt ? { receipt } : {}),
        };
        if (action === "edit") await tx.orm.public.TripExpense.where({ id: expenseId }).update(data);
        else
          expenseId = (
            await tx.orm.public.TripExpense.create({
              ...data,
              author: user.name,
              ledgerId,
              state: finance ? "approved" : "pending",
            })
          ).id;
        details = (old ? old.amount + " paid " + old.paid + " → " : "") + data.amount + " paid " + data.paid;
      } else {
        check(old);
        const item = tx.orm.public.TripExpense.where({ id: expenseId });
        if (action === "settle") {
          check(old.state === "approved" && amount(old.paid, true) < amount(old.amount));
          await item.update({ paid: old.amount, dueOn: "" });
        } else {
          check(
            (old.state === "pending" && ["approve", "reject"].includes(action)) ||
              (old.state === "approved" && action === "void"),
          );
          if (action !== "approve") details = field(f, "reason", 160, true);
          await item.update({
            state: action === "approve" ? "approved" : action === "void" ? "void" : "rejected",
            ...(details ? { notes: old.notes + " · " + details } : {}),
          });
        }
      }
      await ledger.update({ revision: revision + 1 });
      await tx.orm.public.StaffEvent.create({
        ...eventData(
          user,
          "Expenses",
          "Departure #" + id + " · " + action + (expenseId ? " #" + expenseId : "") + " " + details,
        ),
        demo,
      });
    });
    revalidatePath("/admin", "layout");
    return { message: finance ? "Saved" : "Submitted for approval" };
  } catch (e) {
    if (e instanceof Invalid) return { error: e.message };
    console.error("Expense update failed", e instanceof Error ? e.name : "error");
    return { error: "Could not save. Please try again." };
  }
}
