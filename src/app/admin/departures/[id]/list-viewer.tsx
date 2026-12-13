"use client";

import { useState } from "react";
import { Printer, Search } from "lucide-react";
import { passengerGroups, type Guest, type Group, type View } from "@/lib/passenger-lists";
import styles from "./lists.module.css";

const views: View[] = ["Passengers", "Bus seats", "Hotel rooms"];
const missing = <span className="font-medium text-amber-800 print:text-black">Unassigned</span>;

function PassengerRow({ guest, view, group, buses, stays }: {
  guest: Guest; view: View; group: Group; buses: Group[]; stays: Group[];
}) {
  const bus = buses.find(b => b.id === guest.vehicleId);
  return (
    <tr>
      {view === "Bus seats" && <td data-label="Seat">{guest.seat || missing}</td>}
      {view === "Hotel rooms" && <td data-label="Room">{guest.rooms[group.id] || missing}</td>}
      <td data-label="Passenger">
        <strong>{guest.name}</strong>
        {guest.type !== "ADULT" && <span> · {guest.type === "CHILD" ? "Child" : "Infant"}</span>}
        <small className="block text-muted-foreground">{guest.reference}</small>
      </td>
      {view !== "Hotel rooms" && <td data-label="Phone">
        {guest.phone || "—"}
        {guest.phone && guest.contactOnly && <small className="block text-muted-foreground">Booking contact</small>}
      </td>}
      {view === "Passengers" && <>
        <td data-label="Bus seat">{guest.seat ? <><strong>{guest.seat}</strong> · {bus?.label}</>
          : guest.needsSeat ? missing : "No seat required"}</td>
        <td data-label="Hotel rooms">{!guest.lodging ? "Not requested" : !stays.length ? "Stay not scheduled" :
          stays.map((stay, index) => <div key={stay.id}>
            {stays.length > 1 && <span>Stay {index + 1} · </span>}
            {guest.rooms[stay.id] || missing}
          </div>)}</td>
      </>}
    </tr>
  );
}

export default function ListViewer({ guests, buses, stays, trip }: { trip: string; guests: Guest[]; buses: Group[]; stays: Group[] }) {
  const [view, setView] = useState<View>("Passengers");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(0);
  const [gaps, setGaps] = useState(false);
  const groups = passengerGroups(guests, buses, stays, view, selected, search, gaps).filter(g => g.people.length);
  const count = new Set(groups.flatMap(g => g.people.map(person => person.id))).size;
  const byBus = view === "Bus seats";
  const byHotel = view === "Hotel rooms";
  function reset() {
    setSelected(0);
    setGaps(false);
    setSearch("");
  }
  if (!guests.length) return <p className="my-6 rounded-xl border p-6">No confirmed passengers for this departure yet.</p>;

  return (
    <section className="my-4 space-y-3 sm:space-y-4 print:my-2" aria-label="Passenger lists">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex w-full gap-1 rounded-xl bg-[#eff3eb] p-1 sm:w-fit" role="group" aria-label="List type">
          {views.map(option => <button key={option} type="button" aria-pressed={view === option}
            onClick={() => { if (view !== option) { setView(option); reset(); } }}
            className="min-h-10 grow cursor-pointer rounded-lg px-1 text-xs min-[365px]:text-sm sm:px-2.5 font-medium text-[#193d32] aria-pressed:bg-[#193d32] aria-pressed:text-white">
            {option}
          </button>)}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-sm print:hidden">
        <label className="flex min-h-11 min-w-0 grow items-center gap-2 rounded-lg border px-3 focus-within:ring-2">
          <Search size={16} aria-hidden />
          <input type="search" className="min-w-0 grow outline-none" value={search} onChange={e => setSearch(e.target.value)}
            aria-label="Find passenger" placeholder="Name, phone or booking reference" />
        </label>
        {(byBus || byHotel) && <select className="min-h-11 max-w-full rounded-lg border px-3" aria-label={byBus ? "Vehicle" : "Hotel stay"}
          value={selected} onChange={e => { setSelected(Number(e.target.value)); setGaps(false); }}>
          <option value={0}>{byBus ? "All vehicles" : "All stays"}</option>
          {(byBus ? buses : stays).map(item => <option value={item.id} key={item.id}>{item.label}</option>)}
          {byBus && <option value={-1}>Seat not assigned</option>}
        </select>}
        {!byBus && <label className="inline-flex min-h-10 items-center gap-2">
          <input type="checkbox" checked={gaps} onChange={e => setGaps(e.target.checked)} />
          Missing assignments
        </label>}
        {(search || selected !== 0 || gaps) && <button type="button" className="min-h-10 underline" onClick={reset}>Clear filters</button>}
      </div>
      <div className="flex items-center justify-between gap-2">
        <h2 aria-live="polite" className="text-sm font-medium print:text-base">
          {count} confirmed {count === 1 ? "passenger" : "passengers"}
          {(selected !== 0 || search || gaps) && " · Filtered list"}
        </h2>
        <button type="button" onClick={() => window.print()} disabled={!count}
          className="inline-flex min-h-10 shrink-0 print:hidden cursor-pointer items-center gap-2 rounded-lg border px-4 text-sm font-medium hover:bg-muted disabled:opacity-50">
          <Printer size={16} aria-hidden />Print list
        </button>
      </div>
      {view === "Passengers" && stays.length > 0 && <ol className="text-sm text-muted-foreground print:text-xs">
        {stays.map((stay, index) => <li key={stay.id}>Stay {index + 1} · {stay.label}</li>)}
      </ol>}
      {!count && <p className="rounded-xl border p-6 text-sm">No passengers match this view.</p>}
      {groups.map(group => <div key={group.id} className={styles.group}>
        <table className={styles.list}>
          <thead>
            <tr className={styles.printTitle}><th colSpan={byBus ? 3 : byHotel ? 2 : 4}>
              Unmukto · {trip} · {view}{(selected !== 0 || search || gaps) && " · Filtered"}
            </th></tr>
            {view !== "Passengers" && <tr><th colSpan={byBus ? 3 : 2} className="bg-[#e9f0e7] text-[#193d32]">
              {group.label} · {group.people.length} {group.people.length === 1 ? "guest" : "guests"}
            </th></tr>}
            <tr className={styles.columns}>
              {(byBus || byHotel) && <th scope="col">{byBus ? "Seat" : "Room"}</th>}
              <th scope="col">Passenger</th>
              {!byHotel && <th scope="col">Phone</th>}
              {view === "Passengers" && <><th scope="col">Bus seat</th><th scope="col">Hotel rooms</th></>}
            </tr>
          </thead>
          <tbody>{group.people.map(guest => <PassengerRow key={guest.id} guest={guest} view={view} group={group} buses={buses} stays={stays} />)}</tbody>
        </table>
      </div>)}
    </section>
  );
}
