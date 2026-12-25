"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { emptyCoupon, couponStatus, type Coupon, type GroupOffer } from "@/lib/discounts";
import { saveOffer } from "./actions";

type Row = {
  code: string;
  settings: Coupon;
  revision: number;
  archived: boolean;
  real: number;
  demo: number;
};
type Props = {
  tours: { id: number; title: string }[];
  coupons: Row[];
  groups: { tourId: number; revision: number; settings: GroupOffer }[];
  today: string;
  initial: number;
};
const btn = "rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-50";
const primary =
  "rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50";
const card = "space-y-4 rounded-xl border bg-card p-4 sm:p-6";
const grid = "grid gap-4 sm:grid-cols-2";
const fields =
  "text-sm [&_label]:grid [&_label]:gap-1.5 [&_label]:font-medium [&_input]:min-w-0 [&_input]:rounded-lg [&_input]:border [&_input]:p-2 [&_select]:min-w-0 [&_select]:rounded-lg [&_select]:border [&_select]:p-2 [&_input]:accent-emerald-800";
const tick = "!flex items-center";
function number(
  label: string,
  name: string,
  value: number | null,
  required = false,
  max = 99999999,
  min = 1,
) {
  return (
    <label>
      {label}
      <input
        type="number"
        name={name}
        min={min}
        max={max}
        required={required}
        defaultValue={value || ""}
        placeholder={required ? "" : "Optional"}
      />
    </label>
  );
}

export function Manager({ initial, coupons, tours, groups, today }: Props) {
  const router = useRouter();
  const [group, setGroup] = useState(!!initial);
  const [tour, setTour] = useState(initial || tours[0]?.id);
  const [edit, setEdit] = useState<Row | null>();
  const [archive, setArchive] = useState(false);
  const [message, setMessage] = useState("");
  const [changing, setChanging] = useState("");
  const [pending, start] = useTransition();
  const current = groups.find((g) => g.tourId === tour);
  function save(item: Parameters<typeof saveOffer>[0], target = "") {
    setChanging(target);
    setMessage("");
    start(async () => {
      try {
        const error = await saveOffer(item);
        if (error) return setMessage(error);
        setEdit(undefined);
        setMessage("Saved. Existing bookings keep their prices.");
        router.refresh();
      } catch {
        setMessage("Could not save. Refresh and try again.");
      }
    });
  }
  const visible = coupons.filter((r) => r.archived === archive);
  return (
    <div className={"space-y-4 " + fields}>
      <div className="flex flex-wrap gap-2">
        {["Coupons", "Group discounts"].map((label, i) => (
          <button
            key={label}
            disabled={pending}
            aria-pressed={group === !!i}
            className={group === !!i ? primary : btn}
            onClick={() => {
              setGroup(!!i);
              setEdit(undefined);
              setMessage("");
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="text-muted-foreground">
        Only the best discount applies to passenger fares. Room charges stay the same.
      </p>
      {group ? (
        <section className={card}>
          <label>
            Tour
            <select
              value={tour}
              onChange={(e) => {
                setTour(Number(e.target.value));
                setMessage("");
              }}
            >
              {tours.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </label>
          {tour ? (
            <Tiers
              key={tour + "-" + current?.revision}
              initial={current?.settings}
              pending={pending}
              save={(settings) =>
                save({ type: "group", revision: current?.revision ?? 0, settings, tourId: tour })
              }
            />
          ) : (
            <p>Create a tour first.</p>
          )}
        </section>
      ) : edit !== undefined ? (
        <Editor
          row={edit}
          tours={tours}
          pending={pending}
          cancel={() => {
            setEdit(undefined);
            setMessage("");
          }}
          save={save}
        />
      ) : (
        <>
          <div className="flex flex-wrap justify-between gap-2">
            <button className={btn} onClick={() => setArchive(!archive)}>
              {archive ? "Back to coupons" : "Archived"}
            </button>
            <button
              className={primary}
              onClick={() => {
                setArchive(false);
                setEdit(null);
                setMessage("");
              }}
            >
              + New coupon
            </button>
          </div>
          <p>
            Uses include active holds, payments under review and redeemed bookings. Demo and real limits are
            counted separately.
          </p>
          {!visible.length && <p className={card}>No {archive ? "archived " : ""}coupons yet.</p>}
          {visible.map((r) => {
            const c = r.settings;
            const change = (archive: boolean) =>
              save({
                type: "coupon",
                settings: archive ? c : { ...c, active: !c.active },
                code: r.code,
                revision: r.revision,
                archive,
              }, (archive ? "archive" : "toggle") + r.code);
            return (
              <section
                key={r.code}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-4"
              >
                <div className="min-w-0 space-y-1">
                  <h2 className="break-all font-bold">
                    {r.code} · {c.kind === "fixed" ? "৳" + c.value : c.value + "%"} off
                  </h2>
                  <p>
                    {c.listed ? "Public" : "Private"} ·{" "}
                    {c.tours.length ? c.tours.length + " selected" : "All tours"}
                    {c.end && " · Ends " + c.end}
                  </p>
                  <p className="text-muted-foreground">
                    {[
                      ["Real", r.real],
                      ["Demo", r.demo],
                    ].map(([label, count]) => (
                      <span key={label} className="mr-4 inline-block">
                        {label} {count}
                        {c.limit ? "/" + c.limit : ""} ·{" "}
                        {archive ? "Archived" : couponStatus(c, today, Number(count))}
                      </span>
                    ))}
                  </p>
                </div>
                {!archive && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      disabled={pending}
                      className={btn}
                      onClick={() => {
                        setEdit(r);
                        setMessage("");
                      }}
                    >
                      Edit
                    </button>
                    <button disabled={pending} aria-busy={pending && changing === "toggle"+r.code} className={btn} onClick={() => change(false)}>
                      {c.active ? "Disable" : "Enable"}
                    </button>
                    <button
                      className={btn}
                      disabled={pending}
                      aria-busy={pending && changing === "archive"+r.code}
                      onClick={() =>
                        confirm("Permanently archive " + r.code + "? This code cannot be used again.") &&
                        change(true)
                      }
                    >
                      Archive
                    </button>
                  </div>
                )}
              </section>
            );
          })}
        </>
      )}
      {message && (
        <p className="rounded-lg bg-muted p-3" role="status">
          {message}
        </p>
      )}
    </div>
  );
}

function Editor({
  row,
  tours,
  pending,
  cancel,
  save,
}: {
  row: Row | null;
  tours: Props["tours"];
  pending: boolean;
  cancel: () => void;
  save: (i: Parameters<typeof saveOffer>[0]) => void;
}) {
  const c = row?.settings ?? emptyCoupon;
  const [kind, setKind] = useState(c.kind);
  const [specific, setSpecific] = useState(!!c.tours.length);
  const [warning, setWarning] = useState("");
  return (
    <form
      className={card}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const optional = (name: string) => Number(f.get(name)) || null;
        const ids = f.getAll("tour").map(Number);
        if (specific && !ids.length) return setWarning("Select at least one tour.");
        setWarning("");
        save({
          type: "coupon",
          code: String(f.get("code")),
          revision: row?.revision ?? 0,
          archive: false,
          settings: {
            kind,
            value: Number(f.get("value")),
            cap: optional("cap"),
            minimum: optional("minimum"),
            start: String(f.get("start")),
            end: String(f.get("end")),
            limit: optional("limit"),
            perCustomer: optional("perCustomer"),
            tours: ids,
            active: f.has("active"),
            listed: f.has("listed"),
          },
        });
      }}
    >
      <h2 className="text-lg font-semibold">{row ? "Edit coupon" : "New coupon"}</h2>
      <div className={grid}>
        <label>
          Code
          <input
            name="code"
            className="uppercase"
            defaultValue={row?.code}
            readOnly={!!row}
            placeholder="TRAVEL10"
            required
            pattern="[a-zA-Z0-9][a-zA-Z0-9_\-]{2,29}"
            title="3–30 letters, numbers, underscores or hyphens"
          />
        </label>
        <label>
          Discount type
          <select value={kind} onChange={(e) => setKind(e.target.value === "fixed" ? "fixed" : "percent")}>
            <option value="fixed">Fixed amount</option>
            <option value="percent">Percentage</option>
          </select>
        </label>
        {number(
          kind === "fixed" ? "Amount (৳)" : "Percentage (%)",
          "value",
          c.value,
          true,
          kind === "fixed" ? 99999999 : 100,
        )}
        {kind === "percent" && number("Maximum savings (৳)", "cap", c.cap)}
        {number("Minimum booking (৳)", "minimum", c.minimum)}
      </div>
      <label className={tick}>
        <input type="checkbox" checked={specific} onChange={(e) => setSpecific(e.target.checked)} />
        Limit to selected tours
      </label>
      {specific && (
        <div className="max-h-52 space-y-2 overflow-auto rounded-lg border p-3">
          {tours.map((t) => (
            <label className={tick} key={t.id}>
              <input name="tour" type="checkbox" value={t.id} defaultChecked={c.tours.includes(t.id)} />
              {t.title}
            </label>
          ))}
        </div>
      )}
      <div className={grid}>
        <label>
          Starts (Dhaka)
          <input name="start" type="date" defaultValue={c.start} />
        </label>
        <label>
          Ends (inclusive)
          <input name="end" type="date" defaultValue={c.end} />
        </label>
        {number("Total uses", "limit", c.limit)}
        {number("Uses per customer", "perCustomer", c.perCustomer)}
      </div>
      <p className="text-muted-foreground">
        Leave dates and limits blank for unrestricted use. A per-customer limit requires sign-in.
      </p>
      <label className={tick}>
        <input name="active" type="checkbox" defaultChecked={c.active} />
        Active
      </label>
      <label className={tick}>
        <input name="listed" type="checkbox" defaultChecked={c.listed} />
        Show publicly on eligible tours
      </label>
      {warning && <p role="alert">{warning}</p>}
      <div className="flex gap-2">
        <button className={primary} disabled={pending} aria-busy={pending}>
          {pending ? "Saving…" : "Save coupon"}
        </button>
        <button type="button" className={btn} disabled={pending} onClick={cancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
function Tiers({
  initial,
  pending,
  save,
}: {
  initial?: GroupOffer;
  pending: boolean;
  save: (settings: GroupOffer) => void;
}) {
  const [rows, setRows] = useState((initial?.tiers ?? []).map((t, i) => ({ ...t, id: i })));
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        save({
          enabled: f.has("enabled"),
          tiers: rows.map((r) => ({ adults: Number(f.get("a" + r.id)), amount: Number(f.get("v" + r.id)) })),
        });
      }}
    >
      <label className={tick}>
        <input type="checkbox" name="enabled" defaultChecked={initial?.enabled} />
        Automatically apply group discounts
      </label>
      <p>Start with the smallest group. Only adults count toward the threshold and receive the saving.</p>
      {rows.map((r) => (
        <div key={r.id} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
          {number("Min. adults", "a" + r.id, r.adults, true, 20, 2)}
          {number("৳ off / adult", "v" + r.id, r.amount, true)}
          <button type="button" className={btn} onClick={() => setRows(rows.filter((t) => t.id !== r.id))}>
            Remove
          </button>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={btn}
          disabled={rows.length >= 10}
          onClick={() => setRows([...rows, { id: (rows.at(-1)?.id ?? 0) + 1, amount: 0, adults: 0 }])}
        >
          + Add tier
        </button>
        <button className={primary} disabled={pending} aria-busy={pending}>
          {pending ? "Saving…" : "Save group discounts"}
        </button>
      </div>
    </form>
  );
}
