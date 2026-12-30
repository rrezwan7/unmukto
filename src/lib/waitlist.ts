export function waitPhone(input: string) {
  const n = input.replace(/[\s()-]/g, "").replace(/^\+?88/, "");
  return /^01[3-9]\d{8}$/.test(n) ? n : "";
}
export const channels = ["Phone", "WhatsApp", "Email", "No answer"] as const;
export type WaitState = "Waiting" | "Contacted" | "Booked" | "Reserved" | "Left" | "Closed";
export function waitState(r: {
  withdrawn: boolean;
  booking: number;
  held: boolean;
  future: boolean;
  contacted: boolean;
}): WaitState {
  return r.withdrawn
    ? "Left"
    : r.booking
      ? "Booked"
      : r.held
        ? "Reserved"
        : !r.future
          ? "Closed"
          : r.contacted
            ? "Contacted"
            : "Waiting";
}
export function fits(state: WaitState, seats: number, available: number) {
  return (state === "Waiting" || state === "Contacted") && seats <= available;
}
export function waitPriority<T extends { ready: boolean; id: number; joined: string }>(a: T, b: T) {
  return Number(b.ready) - Number(a.ready) || Date.parse(a.joined) - Date.parse(b.joined) || a.id - b.id;
}
