import { Temporal } from "temporal-polyfill";
import { localDepartureDay, type DepartureSchedule } from "./departure-schedule";

export function daysUntil(start: Temporal.Instant, now: number) {
  return localDepartureDay(Temporal.Instant.fromEpochMilliseconds(now)).until(localDepartureDay(start)).days;
}

export function tripAction({
  status,
  reviewing,
  canPay,
  rejected,
  days,
  refundPending,
}: {
  status: string;
  reviewing: boolean;
  canPay: boolean;
  rejected: boolean;
  days: number;
  refundPending: boolean;
}) {
  if (status === "CANCELLED" || status === "REFUNDED") return refundPending ? "refund" : "details";
  if (reviewing) return "review";
  if (canPay) {
    if (status === "EXPIRED") return "report";
    if (rejected) return "retry";
    return status === "CONFIRMED" ? "balance" : "deposit";
  }
  if (status === "CONFIRMED" && days >= 0 && days <= 3) return "travel";
  if (status === "CONFIRMED" || status === "COMPLETED") return "voucher";
  return "details";
}

const stamp = (date: Temporal.Instant) => date.toString({ smallestUnit: "second" }).replace(/[-:]/g, "");
const escapeText = (s: string) => s.replace(/([\\,;])/g, "\\$1").replace(/\r\n?|\n/g, "\\n");

// RFC 5545 limits lines to 75 octets, including the continuation space.
function fold(line: string) {
  let bytes = 0,
    output = "";
  for (const character of line) {
    const length = Buffer.byteLength(character);
    if (bytes + length > 75) {
      output += "\r\n ";
      bytes = 1;
    }
    bytes += length;
    output += character;
  }
  return output;
}
export function tripCalendar(
  trip: DepartureSchedule,
  reference: string,
  title: string,
  location: string | null,
  notes: string,
) {
  const start = trip.departureDate;
  const finish = trip.returnDate;
  const dates = trip.departureTime
    ? [
        "DTSTART:" + stamp(start),
        ...(finish && trip.returnTime && Temporal.Instant.compare(finish, start) > 0
          ? ["DTEND:" + stamp(finish)]
          : []),
      ]
    : [
        "DTSTART;VALUE=DATE:" + localDepartureDay(start).toString().replaceAll("-", ""),
        "DTEND;VALUE=DATE:" +
          localDepartureDay(finish ?? start)
            .add({ days: 1 })
            .toString()
            .replaceAll("-", ""),
      ];
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Unmukto//My Trips//EN",
    "BEGIN:VEVENT",
    "UID:" + escapeText(reference) + "@unmukto.com.bd",
    "DTSTAMP:" + stamp(Temporal.Now.instant()),
    "CLASS:PRIVATE",
    ...dates,
    "SUMMARY:" + escapeText(title),
    ...(location ? ["LOCATION:" + escapeText(location)] : []),
    "DESCRIPTION:" + escapeText(notes),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}
