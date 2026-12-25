"use client";

import { useState } from "react";
import { DownloadFile } from "../admin-tools";
import { Download, Printer } from "lucide-react";
import { methods, periods, statuses, type Filters } from "@/lib/reports/filters";

const input = "block mt-1 min-h-10 w-full min-w-0 rounded-lg border bg-white px-2 text-sm text-[#193d32]";

export function Controls({ f, tours, trips }: {
  f: Filters; tours: [number, string][]; trips: [number, { title: string; tour: number }][];
}) {
  const [tour, setTour] = useState(f.tour);
  const [period, setPeriod] = useState(f.period);
  return (
    <form className="grid grid-cols-2 items-end gap-3 rounded-xl border bg-white p-4 text-xs font-medium text-[#496357] sm:grid-cols-3 lg:grid-cols-4">
      <input type="hidden" name="source" value={f.source} />
      <input type="hidden" name="tab" value={f.tab} />
      {f.tab !== "balances" && <>
        {f.tab === "transactions" && <label>Date by
          <select name="dateBy" className={input} defaultValue={f.byTrip ? "departure" : "activity"}>
            <option value="activity">Transaction</option><option value="departure">Departure</option>
          </select>
        </label>}
        <label>{f.tab !== "transactions" ? "Departure dates" : "Period"}
          <select name="period" className={input} value={period} onChange={e => setPeriod(e.target.value as Filters["period"])}>
            {Object.entries(periods).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        {period === "custom" && <>
          <label>From<input required type="date" name="from" defaultValue={f.from} className={input} /></label>
          <label>Through<input required type="date" name="to" defaultValue={f.to} className={input} /></label>
        </>}
      </>}
      <label>Tour
        <select name="tour" className={input} value={tour} onChange={e => setTour(e.target.value)}>
          <option value="">All tours</option>
          {tours.map(([id,label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <label>Departure
        <select key={tour} name="trip" defaultValue={tour === f.tour ? f.trip : ""} className={input}>
          <option value="">All departures</option>
          {trips.filter(([,t]) => !tour || String(t.tour) === tour).map(([id,t]) => <option key={id} value={id}>{t.title}</option>)}
        </select>
      </label>
      {f.tab === "transactions" && <>
        <label>Method<select name="method" defaultValue={f.method} className={input}>
          <option value="">All methods</option>
          {Object.entries(methods).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <label>Status<select name="status" defaultValue={f.status} className={input}>
          <option value="">All statuses</option>
          {Object.entries(statuses).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
      </>}
      {f.tab !== "tours" && <label className="col-span-2">Search
        <input type="search" name="q" defaultValue={f.q} maxLength={120} className={input}
          placeholder={f.tab === "discounts" ? "Coupon code or offer" : f.tab === "transactions" ? "Name, phone, booking or transaction ID" : "Name, phone or booking"} />
      </label>}
      <div className="flex min-h-10 items-center gap-3">
        <button className="min-h-10 cursor-pointer rounded-lg bg-[#193d32] px-4 text-sm text-white hover:bg-[#275940]">Apply</button>
        <a href={`/admin/reports?source=${f.source}&tab=${f.tab}`} className="underline underline-offset-4">Reset</a>
      </div>
    </form>
  );
}

export function Downloads({ query }: { query: string }) {
  return (
    <details className="relative ml-auto text-sm">
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-lg bg-[#193d32] px-4 font-medium text-white">
        <Download size={16} aria-hidden /> Download
      </summary>
      <div className="absolute right-0 z-10 mt-1 grid w-48 rounded-xl border bg-white p-1 shadow-lg">
        <DownloadFile href={`/admin/reports/download?${query}&format=xlsx`}>Excel (.xlsx)</DownloadFile>
        <DownloadFile href={`/admin/reports/download?${query}&format=pdf`}>PDF document</DownloadFile>
        <a className="flex items-center gap-2 rounded-lg p-3 hover:bg-muted" target="_blank" rel="noopener"
          href={`/admin/reports?${query}&print=1`}><Printer size={15} aria-hidden /> Print all results</a>
      </div>
    </details>
  );
}

export function PrintButton() {
  return <button className="cursor-pointer rounded-lg border px-4 py-2 print:hidden" onClick={() => window.print()}>Print report</button>;
}
