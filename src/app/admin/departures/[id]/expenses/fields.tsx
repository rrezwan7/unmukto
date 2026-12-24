"use client";
import { useState } from "react";
import { forecast, money, type Budget } from "@/lib/reports/profit";
import { display } from "@/lib/reports/financial";
import type { Expense } from "@/lib/reports/ledgers";
import { input } from "../../../customers/shared";

const field = input + " block w-full mt-1";
const amount = { type: "number", min: "0.01", step: ".01", required: true, className: field };
export function CostFields({ entry: e, date }: { entry?: Expense; date: string }) {
  const [mode, setMode] = useState(
    !e || money(e.paid) === money(e.amount) ? "paid" : money(e.paid) ? "partial" : "unpaid",
  );
  return (
    <div className="grid gap-4 py-3 sm:grid-cols-2 lg:grid-cols-3">
      <label>
        Category
        <input
          className={field}
          required
          name="category"
          placeholder="Choose or type"
          maxLength={60}
          list="categories"
          defaultValue={e?.category}
        />
      </label>
      <label className="lg:col-span-2">
        Description
        <input
          className={field}
          required
          name="description"
          placeholder="e.g. Return bus tickets"
          maxLength={160}
          defaultValue={e?.description}
        />
      </label>
      <label>
        Expense date
        <input
          className={field}
          type="date"
          name="spentOn"
          required
          max={date}
          defaultValue={e?.spentOn || date}
        />
      </label>
      <label>
        Amount (BDT)
        <input {...amount} name="amount" defaultValue={e?.amount} />
      </label>
      <label>
        Payment status
        <select className={field} name="mode" value={mode} onChange={(event) => setMode(event.target.value)}>
          <option value="paid">Paid</option>
          <option value="partial">Partly paid</option>
          <option value="unpaid">Unpaid</option>
        </select>
      </label>
      <label>
        Vendor{mode === "paid" ? " (optional)" : ""}
        <input
          className={field}
          required={mode !== "paid"}
          name="vendor"
          maxLength={100}
          defaultValue={e?.vendor}
        />
      </label>
      {mode === "partial" && (
        <label>
          Paid so far (BDT)
          <input {...amount} name="paid" defaultValue={e?.paid} />
        </label>
      )}
      {mode !== "paid" && (
        <label>
          Due date
          <input required type="date" className={field} name="dueOn" defaultValue={e?.dueOn} />
        </label>
      )}
      <label>
        Notes (optional)
        <input name="notes" className={field} maxLength={500} defaultValue={e?.notes} />
      </label>
      <label>
        {e?.proof ? "Replace receipt" : "Private receipt"} (optional)
        <input
          name="receipt"
          className="block w-full py-1 file:mr-2 file:rounded file:border file:p-1"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(ev) => {
            const file = ev.target;
            file.setCustomValidity(
              (file.files?.[0]?.size ?? 0) > 750000 ? "Choose an image below 750 KB." : "",
            );
            file.reportValidity();
          }}
        />
        <small>JPG, PNG or WebP up to 750 KB</small>
      </label>
    </div>
  );
}
const empty = { name: "", amount: "", perPerson: false };
export function PlanFields({ initial }: { initial?: Budget }) {
  const [plan, set] = useState(initial ?? { guests: 10, fare: "", lines: [empty] });
  const { lines } = plan;
  const valid =
    Number.isSafeInteger(plan.guests) &&
    plan.guests > 0 &&
    plan.guests <= 10000 &&
    [plan.fare, ...lines.map((l) => l.amount)].every((n) => /^\d{1,12}(\.\d{1,2})?$/.test(n));
  const projection = valid ? forecast(plan) : null;
  return (
    <div className="space-y-4 py-3">
      <div className="grid grid-cols-2 gap-3">
        <label>
          Expected passengers
          <input
            {...amount}
            type="number"
            min="1"
            max="10000"
            step="1"
            name="guests"
            value={plan.guests || ""}
            onChange={(e) => set({ ...plan, guests: Number(e.target.value) })}
          />
        </label>
        <label>
          Average fare (BDT)
          <input
            {...amount}
            name="fare"
            value={plan.fare}
            onChange={(e) => set({ ...plan, fare: e.target.value })}
          />
        </label>
      </div>
      {lines.map((line, i) => {
        const change = (patch: Partial<typeof empty>) =>
          set({ ...plan, lines: lines.map((l, j) => (i === j ? { ...line, ...patch } : l)) });
        return (
          <div key={i} className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[2fr_1fr_1fr_auto]">
            <label>
              Cost item
              <input
                className={field}
                required
                name="line"
                maxLength={80}
                placeholder="e.g. Hotel"
                value={line.name}
                onChange={(e) => change({ name: e.target.value })}
              />
            </label>
            <label>
              Basis
              <select
                className={field}
                name="basis"
                value={line.perPerson ? "person" : "fixed"}
                onChange={(e) => change({ perPerson: e.target.value === "person" })}
              >
                <option value="fixed">Fixed</option>
                <option value="person">Per passenger</option>
              </select>
            </label>
            <label>
              Cost (BDT)
              <input
                {...amount}
                min="0"
                name="rate"
                value={line.amount}
                onChange={(e) => change({ amount: e.target.value })}
              />
            </label>
            <button
              type="button"
              disabled={lines.length === 1}
              className="p-2 text-red-700 disabled:opacity-40"
              onClick={() => set({ ...plan, lines: lines.filter((_, j) => i !== j) })}
            >
              Remove
            </button>
          </div>
        );
      })}
      <button
        type="button"
        className="font-medium text-emerald-800"
        disabled={lines.length >= 40}
        onClick={() => set({ ...plan, lines: [...lines, empty] })}
      >
        + Add cost item
      </button>
      {projection && (
        <p className="rounded-lg bg-muted p-3" aria-live="polite">
          Sales {display(projection.sales)} · Costs {display(projection.cost)} · Profit{" "}
          {display(projection.profit)} ({projection.margin}) · Break-even passengers  {projection.breakEven}
        </p>
      )}
    </div>
  );
}
