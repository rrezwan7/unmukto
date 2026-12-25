import { transportEnd, type DepartureSchedule } from "./departure-schedule";
import { type Traveller } from "./boarding";
import { type RecordInput } from "./reports/financial";
import { money, zero } from "./reports/profit";

export const phases = ["Upcoming", "In progress", "Awaiting completion", "Completed", "Cancelled"] as const;
export type Phase = (typeof phases)[number];
export const noteTopics = ["What went well", "Issue", "Hotel", "Transport", "Next trip"] as const;

export function phaseFor(schedule: DepartureSchedule, decision: string, now: number): Phase {
  if (decision === "Completed" || decision === "Cancelled") return decision;
  if (now < schedule.departureDate.epochMilliseconds) return "Upcoming";
  return now < transportEnd(schedule).epochMilliseconds ? "In progress" : "Awaiting completion";
}

export function eligibleBookings(bookings: RecordInput[], people: Traveller[]) {
  const present = new Set(people.filter((p) => p.state === "Boarded").map((p) => p.reference));
  return bookings
    .filter(
      (b) =>
        b.status === "CONFIRMED" &&
        present.has(b.reference) &&
        money(b.due) === zero &&
        money(b.paid) >= money(b.fare) &&
        !b.payments.some((p) => p.status === "PENDING"),
    )
    .map((b) => b.id);
}

export function completionBlocker(phase: Phase, passengers: number, final: boolean, changed: boolean) {
  if (phase !== "Awaiting completion") return "Available after the scheduled return.";
  if (!passengers) return "No confirmed passengers. Review whether this departure was cancelled.";
  if (!final) return "Finalize attendance before completing this trip.";
  if (changed) return "The passenger list changed. Reopen attendance and finalize the updated list.";
  return "";
}
