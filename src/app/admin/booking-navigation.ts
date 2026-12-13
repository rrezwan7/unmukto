export const workFilters = [
  { value: "all", label: "All actions" },
  { value: "payments", label: "Payments" },
  { value: "refunds", label: "Refunds" },
] as const;

type AdminSearch = Record<string, string | string[] | undefined>;

export function queueFilter(value: AdminSearch["filter"]) {
  return workFilters.find((filter) => filter.value === value)?.value ?? "all";
}

export function bookingSearch(value: AdminSearch["q"]) {
  return typeof value === "string" ? value.trim().slice(0, 100) : "";
}

export function bookingListHref({ search = "", pending = false, page = 1 } = {}) {
  const query = new URLSearchParams();
  if (search) query.set("q", search);
  if (pending) query.set("status", "pending");
  if (page > 1) query.set("page", String(page));
  return query.size ? `/admin/bookings?${query}` : "/admin/bookings";
}

export function queueHref(filter: ReturnType<typeof queueFilter>, page = 1) {
  const query = new URLSearchParams();
  if (filter !== "all") query.set("filter", filter);
  if (page > 1) query.set("page", String(page));
  return query.size ? `/admin?${query}` : "/admin";
}

export const adminDay = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" });

export const adminDate = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka",
});

export const adminLink = "inline-flex min-h-10 items-center justify-center rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring";
