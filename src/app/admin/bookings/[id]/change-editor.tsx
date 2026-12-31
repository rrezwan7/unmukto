"use client";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { changeBooking } from "@/app/change-actions";
import type { Details, Person } from "@/lib/changes";
import { input, adminButton } from "./change-styles";
type DateChoice = { id: number; label: string; rooms: { id: number; label: string }[] };
export function ChangeEditor({
  id,
  source,
  change,
  revision,
  initial,
  dates,
  owner,
  fee,
}: {
  id: number;
  source: number;
  change: number;
  revision: number;
  initial: Details;
  dates: DateChoice[];
  owner: boolean;
  fee: number;
}) {
  const [trip, setTrip] = useState(initial.trip);
  const [people, setPeople] = useState(() => initial.people.map((p, i) => ({ ...p, key: i })));
  const [next, setNext] = useState(people.length);
  const rooms = dates.find((d) => d.id === trip)?.rooms ?? [];
  function update(key: number, data: Partial<Person>) {
    setPeople((rows) => rows.map((p) => (p.key === key ? { ...p, ...data } : p)));
  }
  return (
    <details className="rounded-xl border p-4">
      <summary className="cursor-pointer font-semibold text-emerald-800">
        {change ? "Prepare changes" : "Manage booking"}
      </summary>
      <ActionForm
        action={changeBooking.bind(null, id, source, change, revision, "prepare", true)}
        submit="Review changes"
      >
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label>
            Departure
            <select
              className={input}
              name="trip"
              value={trip}
              onChange={(e) => setTrip(Number(e.target.value))}
            >
              {dates.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Room preference
            <select
              className={input}
              key={trip}
              name="room"
              defaultValue={initial.trip === trip ? initial.room : rooms[0]?.id}
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <label>
            Booking contact
            <input className={input} name="name" defaultValue={initial.name} maxLength={100} />
          </label>
          <label>
            Phone
            <input className={input} name="phone" defaultValue={initial.phone} />
          </label>
          <label>
            Email
            <input className={input} type="email" name="email" defaultValue={initial.email} />
          </label>
        </div>
        <h3 className="pt-3 font-semibold">Travellers · {people.length}</h3>
        {people.map((p) => (
          <div key={p.key} className="rounded-xl bg-muted p-3">
            <input type="hidden" name="pid" value={p.id} />
            <div className="grid gap-2 sm:grid-cols-3">
              <label>
                Name
                <input
                  className={input}
                  name="person"
                  required
                  maxLength={100}
                  value={p.name}
                  onChange={(e) => update(p.key, { name: e.target.value })}
                />
              </label>
              <label>
                Mobile
                <input
                  className={input}
                  name="mobile"
                  value={p.phone}
                  onChange={(e) => update(p.key, { phone: e.target.value })}
                />
              </label>
              <label>
                Category
                <select
                  className={input}
                  name="type"
                  value={p.type}
                  onChange={(e) => update(p.key, { type: e.target.value as Person["type"] })}
                >
                  <option value="ADULT">Adult</option>
                  <option value="CHILD">Child</option>
                  <option value="INFANT">Infant</option>
                </select>
              </label>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              {p.id > 0 && (
                <label>
                  <input
                    type="checkbox"
                    name="replace"
                    value={p.id}
                    checked={p.replace}
                    onChange={(e) =>
                      update(p.key, {
                        replace: e.target.checked,
                        ...(e.target.checked ? { name: "", phone: "" } : {}),
                      })
                    }
                  />{" "}
                  Replace traveller
                </label>
              )}
              <button
                type="button"
                className="p-2 text-red-700 disabled:opacity-40"
                disabled={people.length === 1}
                onClick={() => setPeople(people.filter((x) => x.key !== p.key))}
              >
                Remove
              </button>
            </div>
          </div>
        ))}
        <button
          type="button"
          className={adminButton}
          disabled={people.length >= 20}
          onClick={() => {
            setPeople([...people, { key: next, id: 0, type: "ADULT", name: "", phone: "", replace: false }]);
            setNext(next + 1);
          }}
        >
          + Add traveller
        </button>
        <p className="text-xs text-muted-foreground">
          Corrections are free. Date, room, group and replacement changes cost ৳{fee} per change. Existing
          discounts stay fixed. Replacement clears the old traveller’s personal details.
        </p>
        {owner && (
          <label className="block">
            Override fee (optional)
            <input
              name="fee"
              type="number"
              min={0}
              max={1000000}
              className={input}
              placeholder={"Default ৳" + fee}
            />
          </label>
        )}
        <label className="block">
          Reason for change
          <textarea required maxLength={500} name="reason" className={input} />
        </label>
        <p className="text-xs">
          Saving a proposal keeps this booking unchanged. A revised proposal replaces earlier consent.
        </p>
      </ActionForm>
    </details>
  );
}
