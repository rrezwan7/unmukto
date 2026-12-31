"use client";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { roles, type StaffRole } from "@/lib/staff-policy";
import { saveMember } from "./actions";
import { input } from "../../customers/shared";
type Person = {
  id: number;
  revision: number;
  role: StaffRole;
  email: string;
  name: string;
  active: boolean;
  linked: boolean;
  ids: number[];
};
export function Editor({ member, trips }: { member?: Person; trips: { id: number; label: string }[] }) {
  const [role, setRole] = useState<StaffRole>(member?.role ?? "booking");
  const [active, setActive] = useState(member?.active ?? true);
  return (
    <ActionForm
      submit={member ? "Save changes" : "Save member"}
      action={saveMember.bind(null, member?.id ?? 0, member?.revision ?? 0)}
    >
      <div className="grid gap-3 py-3 text-sm sm:grid-cols-3">
        <label>
          Name
          <input
            className={input + " mt-1 block w-full"}
            required
            name="name"
            maxLength={80}
            defaultValue={member?.name}
          />
        </label>
        <label>
          Google email
          <input
            className={input + " mt-1 block w-full read-only:bg-stone-50"}
            type="email"
            required
            name="email"
            maxLength={254}
            readOnly={member?.linked}
            defaultValue={member?.email}
          />
        </label>
        <label>
          Role
          <select
            className={input + " mt-1 block w-full"}
            name="role"
            value={role}
            onChange={(e) => setRole(e.target.value as StaffRole)}
          >
            {Object.entries(roles).map(([key, [label]]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <p className="text-emerald-900 sm:col-span-3">{roles[role][1]}</p>
        {role === "coordinator" && (
          <fieldset className="max-h-56 overflow-auto rounded-xl border p-3 sm:col-span-3">
            <legend>Assigned departures</legend>
            {trips.map((t) => (
              <label className="flex gap-2 py-2" key={t.id}>
                <input
                  type="checkbox"
                  name="departures"
                  value={t.id}
                  defaultChecked={member?.ids.includes(t.id)}
                />
                {t.label}
              </label>
            ))}
            {!trips.length && "No departures available."}
          </fieldset>
        )}
        <label className="flex gap-2 font-medium">
          <input name="active" type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Active
        </label>
        <p className="text-muted-foreground sm:col-span-2">
          {member
            ? "Saving changes ends current staff sessions. Clear Active to revoke access."
            : "Use the exact Google account email. No invitation is sent."}
        </p>
        {role === "owner" && active && (
          <label className="rounded-lg bg-amber-50 p-3 text-amber-950 sm:col-span-3">
            <strong>Confirm full Owner access</strong>
            <span className="mt-1 block">
              This person can grant access to other owners. Retype their Gmail address to confirm.
            </span>
            <input
              className={input + " mt-2 bg-white"}
              name="confirmOwnerEmail"
              type="email"
              required
              autoComplete="off"
              placeholder="name@gmail.com"
            />
          </label>
        )}
      </div>
    </ActionForm>
  );
}
