"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ScanQrCode, Phone, RefreshCw, Search, Check, Undo2 } from "lucide-react";
import {
  counts,
  states,
  scannedBooking,
  findPeople,
  rosterKey,
  type Traveller,
  type Sheet,
  type Attendance,
} from "@/lib/boarding";
import { phoneSearchDigits } from "@/lib/booking-search";
import { DownloadFile } from "../../admin-tools";
import { adminLink } from "../../booking-navigation";
import { box, primary, input } from "../../customers/shared";
import Scanner from "./scanner";

export function Boarding({ id, manager }: { id: number; manager: boolean }) {
  const api = "/api/departures/" + id + "/boarding";
  const [sheet, setSheet] = useState<Sheet>();
  const [offline, setOffline] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  const [busy, setBusy] = useState(""),
    [camera, setCamera] = useState(false);
  const [vehicle, setVehicle] = useState(-1),
    [filter, setFilter] = useState<Attendance | "All">("All");
  const [search, setSearch] = useState(""),
    [reference, setReference] = useState("");
  const request = useRef({ version: 0 }),
    writing = useRef(false);
  const refresh = useCallback(
    async (manual = false) => {
      if (writing.current) return;
      const version = ++request.current.version;
      if (manual) setBusy("refresh");
      try {
        const res = await fetch(api, { cache: "no-store", signal: AbortSignal.timeout(12000) });
        if (version !== request.current.version) return;
        if (res.status === 401 || res.status === 403) {
          window.location.reload();
          return;
        }
        if (!res.ok) throw Error();
        const data: Sheet = await res.json();
        if (version === request.current.version) {
          setSheet(data);
          setOffline(false);
        }
      } catch {
        if (version === request.current.version) setOffline(true);
      } finally {
        if (manual) setBusy((b) => (b === "refresh" ? "" : b));
      }
    },
    [api],
  );
  useEffect(() => {
    const sequence = request.current;
    const poll = () => {
      if (!document.hidden) void refresh();
    };
    poll();
    const timer = window.setInterval(poll, 15000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      ++sequence.version;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [refresh]);
  const found = useCallback(
    (code: string) => {
      setCamera(false);
      const ref = scannedBooking(sheet?.people ?? [], code);
      setError(ref ? "" : "No matching voucher for this departure. Check the trip or search by name.");
      setMessage("");
      setReference(ref ?? "");
      setSearch("");
      setVehicle(-1);
      setFilter("All");
    },
    [sheet],
  );
  async function change(state: Attendance | "Final" | "Reopened", p?: Traveller) {
    if (!sheet || writing.current) return;
    if (
      state === "Final" &&
      !confirm("Finalize attendance for the entire departure? Only a manager or owner can reopen it.")
    )
      return;
    if (state === "Reopened" && !confirm("Reopen this attendance sheet for corrections?")) return;
    ++request.current.version;
    writing.current = true;
    setBusy(state + (p?.id ?? ""));
    setError("");
    setMessage("");
    try {
      const res = await fetch(api, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          state,
          sheet: sheet.revision,
          passenger: p?.id,
          revision: p?.revision,
          roster: state === "Final" ? rosterKey(sheet.people) : undefined,
        }),
        signal: AbortSignal.timeout(20000),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to save. Review the list.");
        return;
      }
      setSheet(data);
      setMessage(p ? p.name + " · " + state : "Attendance " + state.toLowerCase());
    } catch {
      setError("Save could not be confirmed. Check the refreshed status before retrying.");
      setOffline(true);
    } finally {
      writing.current = false;
      setBusy("");
      void refresh();
    }
  }
  const reload = (
    <button
      type="button"
      aria-label="Refresh attendance"
      aria-busy={busy === "refresh"}
      disabled={!!busy}
      className={adminLink}
      onClick={() => refresh(true)}
    >
      <RefreshCw size={16} />
    </button>
  );
  if (!sheet)
    return (
      <div role="status" className="my-4 flex items-center gap-3">
        {offline ? <>Could not load attendance. {reload}</> : "Loading attendance…"}
      </div>
    );
  const { people, closed } = sheet;
  const vehicles = new Map(people.map((p) => [p.vehicle, p.bus || "No assigned vehicle"]));
  const scoped = people.filter((p) => vehicle === -1 || p.vehicle === vehicle);
  const stats = counts(scoped),
    all = counts(people);
  const visible = findPeople(scoped, search).filter(
    (p) => (!reference || reference === p.reference) && (filter === "All" || p.state === filter),
  );
  const percent = stats.total ? Math.round((100 * stats.boarded) / stats.total) : 0;
  function reset() {
    setFilter("All");
    setVehicle(-1);
    setSearch("");
    setReference("");
    setError("");
  }
  return (
    <section aria-label="Passenger check-in" className="mt-4 space-y-4 text-sm">
      {camera && <Scanner close={() => setCamera(false)} found={found} />}
      <div className={box + " space-y-4 p-4"}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{closed ? "Final attendance" : "Passenger check-in"}</h2>
          <div className="flex max-w-full items-center gap-2 print:hidden">
            <select
              aria-label="Filter by vehicle"
              className={input + " max-w-full flex-1"}
              value={vehicle}
              onChange={(e) => {
                setVehicle(Number(e.target.value));
                setReference("");
                setFilter("All");
              }}
            >
              <option value={-1}>All vehicles</option>
              {Array.from(vehicles, ([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            {reload}
          </div>
        </div>
        {people.length > 0 && (
          <>
            <div>
              <div className="mb-2 flex justify-between font-medium">
                <span>
                  {stats.boarded} of {stats.total} passengers boarded
                </span>
                <span>{percent}%</span>
              </div>
              <progress
                aria-label="Boarding progress"
                className="block h-2.5 w-full overflow-hidden rounded-full accent-emerald-600"
                value={stats.boarded}
                max={stats.total || 1}
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              {states.map((s) => (
                <button
                  key={s}
                  aria-pressed={filter === s}
                  onClick={() => setFilter(filter === s ? "All" : s)}
                  className="rounded-xl bg-muted px-2 py-2 text-left aria-pressed:ring-2 aria-pressed:ring-emerald-600 sm:px-4"
                >
                  <strong
                    className={
                      "block text-xl " +
                      (s === "Boarded"
                        ? "text-emerald-800"
                        : s === "Absent"
                          ? "text-red-700"
                          : "text-amber-800")
                    }
                  >
                    {s === "Boarded" ? stats.boarded : s === "Absent" ? stats.absent : stats.waiting}
                  </strong>
                  {s}
                </button>
              ))}
            </div>
          </>
        )}
        {closed ? (
          <p>
            Finalized by {sheet.operator} · {sheet.at} Dhaka time
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">Updates every 15 seconds · Tap a count to filter</p>
        )}
        {sheet.changed && (
          <p role="alert" className="text-amber-800">
            The passenger list changed after closing. This is the saved attendance. Ask a manager to review.
          </p>
        )}
      </div>
      {offline && (
        <p role="alert" className="text-amber-800">
          Connection lost. Showing the last update. Refresh before making changes.
        </p>
      )}
      {!people.length ? (
        <p>No confirmed passengers yet.</p>
      ) : (
        <>
          <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 bg-background py-1 print:hidden">
            <label className="flex min-h-11 min-w-0 flex-1 basis-32 items-center gap-2 rounded-lg border bg-card px-3 focus-within:ring-2">
              <Search size={16} />
              <input
                aria-label="Find passenger"
                type="search"
                className="min-w-0 grow outline-none"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setReference("");
                  setError("");
                }}
                placeholder="Search passengers"
              />
            </label>
            {!closed && (
              <button className={primary} onClick={() => setCamera(true)} disabled={!!busy}>
                <ScanQrCode size={18} />
                Scan QR
              </button>
            )}
            {(filter !== "All" || reference || vehicle !== -1 || search) && (
              <button className={adminLink} onClick={reset}>
                Clear filters
              </button>
            )}
          </div>
          {reference && (
            <p className="font-medium">
              Voucher · {reference} · {visible.length} shown
            </p>
          )}
          {message && (
            <p role="status" className="text-emerald-800">
              {message}
            </p>
          )}
          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}
          <div className={box + " divide-y"}>
            {!visible.length && <p className="p-4">No matching passengers.</p>}
            {visible.map((p) => {
              const button = (state: Attendance, label: string) => (
                <button
                  aria-label={label + " · " + p.name}
                  aria-busy={busy === state + p.id}
                  disabled={!!busy || offline}
                  className={
                    (state === "Boarded" ? primary : adminLink) + " min-h-11 gap-1 disabled:opacity-60"
                  }
                  onClick={() => change(state, p)}
                >
                  {state === "Boarded" ? (
                    <Check size={16} />
                  ) : state === "Waiting" ? (
                    <Undo2 size={16} />
                  ) : null}
                  {label}
                </button>
              );
              return (
                <article
                  key={p.id}
                  className="flex break-inside-avoid flex-wrap items-center justify-between gap-3 p-4"
                >
                  <div className="min-w-0 flex-1 basis-56 wrap-anywhere">
                    <h3 className="font-semibold">
                      {p.name}{" "}
                      {p.type !== "ADULT" && <small>{p.type === "CHILD" ? "Child" : "Infant"}</small>}
                    </h3>
                    <p className="mt-1">
                      <strong>{p.seat}</strong>
                      {p.bus && " · " + p.bus}
                    </p>
                    <p className="text-xs text-muted-foreground">{p.reference}</p>
                    {p.phone && (
                      <a
                        className="mt-1 inline-flex min-h-9 items-center gap-1 font-medium text-emerald-800"
                        href={"tel:" + phoneSearchDigits(p.phone) || p.phone.replace(/[^+0-9]/g, "")}
                      >
                        <Phone size={14} />
                        {p.phone}
                        {p.contactOnly && <small> · Booking contact</small>}
                      </a>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {(p.state !== "Waiting" || closed || p.completed) && (
                      <div>
                        <strong className={p.state === "Boarded" ? "text-emerald-800" : "text-red-700"}>
                          {p.state}
                        </strong>
                        <small className="block text-muted-foreground">
                          {p.operator} · {p.at}
                        </small>
                      </div>
                    )}
                    {!closed && !p.completed && (
                      <div className="flex gap-2 print:hidden">
                        {p.state === "Waiting" ? (
                          <>
                            {button("Boarded", "Check in")}
                            {button("Absent", "Absent")}
                          </>
                        ) : (
                          button("Waiting", "Undo")
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          <div className={box + " flex flex-wrap items-center justify-between gap-3 p-4 print:hidden"}>
            <div>
              <h3 className="font-semibold">Entire departure · {all.total} passengers</h3>
              <p className="text-xs text-muted-foreground">
                {all.boarded} boarded · {all.waiting} waiting · {all.absent} absent
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {["pdf", "xlsx"].map((f) => (
                <DownloadFile key={f} href={api + "/download?format=" + f}>
                  {f === "pdf" ? "PDF" : "Excel"}
                </DownloadFile>
              ))}
              {!closed && !all.waiting && (
                <button
                  aria-busy={busy === "Final"}
                  disabled={!!busy || offline}
                  className={primary}
                  onClick={() => change("Final")}
                >
                  Finalize attendance
                </button>
              )}
              {closed && manager && !sheet.tripLocked && (
                <button
                  aria-busy={busy === "Reopened"}
                  disabled={!!busy || offline}
                  className={adminLink}
                  onClick={() => change("Reopened")}
                >
                  Reopen
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
