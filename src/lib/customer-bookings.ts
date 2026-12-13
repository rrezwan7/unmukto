export type BookingTab = "upcoming" | "pending" | "history";

export function bookingTab(status: string, departure: number, now: number, reviewing: boolean): BookingTab {
  if ((status === "PENDING" || status === "EXPIRED") && reviewing) return "pending";
  if (departure <= now) return "history";
  if (status === "CONFIRMED") return "upcoming";
  return status === "PENDING" ? "pending" : "history";
}

export function dashboardFormat(english: boolean) {
  const locale = english ? "en-BD" : "bn-BD";
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "Asia/Dhaka" });
  const deadline = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" });
  const currency = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  return {
    date: date.format,
    deadline: deadline.format,
    money: (value: string) => "৳" + currency.format(Number(value)),
    number: (value: number) => value.toLocaleString(locale),
  };
}
