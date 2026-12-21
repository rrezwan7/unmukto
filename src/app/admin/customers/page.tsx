import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import { requireAdminPage } from "@/lib/admin-auth";
import { adminPageNumber } from "@/lib/admin-bookings";
import { adminDay, adminLink } from "../booking-navigation";
import { takaLabel } from "@/lib/dashboard-summary";
import { directory, filters, orders } from "@/lib/customer-directory";
import { sourceOf, loadCustomers } from "@/lib/customer-directory-server";
import { demo } from "@/lib/reports/source";
import { dhakaDay } from "@/lib/discounts";
import { box, pageClass, Labels, primary, input, fileUrl } from "./shared";

export default async function Customers({ searchParams }: PageProps<"/admin/customers">) {
  await requireAdminPage();
  const params = await searchParams;
  const source = sourceOf(params.source);
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const filter =
    typeof params.filter === "string" && Object.hasOwn(filters, params.filter)
      ? (params.filter as keyof typeof filters)
      : "all";
  const sort =
    typeof params.sort === "string" && Object.hasOwn(orders, params.sort)
      ? (params.sort as keyof typeof orders)
      : "recent";
  const list = await loadCustomers(source);
  const { counts, results } = directory(list, filter, sort, q, dhakaDay().slice(0, 7));
  const size = 15,
    pages = Math.max(1, Math.ceil(results.length / size)),
    page = Math.min(pages, adminPageNumber(params.page));
  const url = (tab = filter, n = 1, search = q) =>
    "/admin/customers?" + new URLSearchParams({ source, filter: tab, sort, q: search, page: String(n) });
  return (
    <main className={pageClass}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Customers</h1>
        {!demo.sandbox && (
          <nav aria-label="Customer data" className="flex rounded-xl border bg-white p-1">
            {(["real", "demo"] as const).map((s) => (
              <Link
                key={s}
                href={"/admin/customers?source=" + s}
                aria-current={s === source ? "page" : undefined}
                className={
                  "rounded-lg px-4 py-2 text-sm font-medium " +
                  (s === source ? "bg-emerald-900 text-white" : "")
                }
              >
                {s === "real" ? "Real" : "Demo"}
              </Link>
            ))}
          </nav>
        )}
      </header>
      {source === "demo" && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Demo only · Excluded from real customer totals.
        </p>
      )}
      <nav className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Customer insights">
        {(Object.keys(counts) as (keyof typeof counts)[]).map((k) => (
          <Link
            href={url(k, 1, "")}
            key={k}
            aria-current={filter === k ? "page" : undefined}
            className={
              box + " p-4 hover:border-emerald-600 " + (filter === k ? "ring-2 ring-emerald-700" : "")
            }
          >
            <span className="block text-sm text-[#52675e]">{filters[k]}</span>
            <strong className="mt-1 block text-2xl tabular-nums">{counts[k]}</strong>
          </Link>
        ))}
      </nav>
      <section className={box + " overflow-hidden"}>
        <form
          key={url()}
          className="grid grid-cols-2 gap-2 border-b p-4 md:grid-cols-[1fr_auto_auto_auto]"
          action="/admin/customers"
        >
          <input type="hidden" name="source" value={source} />
          <div className="relative col-span-2 md:col-span-1">
            <Search className="absolute top-3 left-3 text-gray-500" size={16} />
            <input
              type="search"
              name="q"
              aria-label="Search by name, phone, email or booking reference"
              placeholder="Name, phone, email or booking reference"
              defaultValue={q}
              maxLength={100}
              className={input + " w-full pl-9"}
            />
          </div>
          <select name="filter" aria-label="Customer filter" defaultValue={filter} className={input}>
            {Object.entries(filters).map(([k, v]) => (
              <option value={k} key={k}>
                {v}
              </option>
            ))}
          </select>
          <select name="sort" aria-label="Sort customers" defaultValue={sort} className={input}>
            {Object.entries(orders).map(([k, v]) => (
              <option value={k} key={k}>
                {v}
              </option>
            ))}
          </select>
          <button className={primary + " col-span-2 md:col-span-1"}>Search</button>
        </form>
        <div className="flex justify-between gap-3 px-4 py-3 text-sm text-muted-foreground">
          <span>
            {results.length} {results.length === 1 ? "profile" : "profiles"}
          </span>
          {(q || filter !== "all" || sort !== "recent") && (
            <Link href={"/admin/customers?source=" + source} className="underline">
              Clear filters
            </Link>
          )}
        </div>
        <div className="hidden grid-cols-[2fr_0.7fr_1fr_1.4fr_20px] gap-3 bg-[#f4f7f3] px-4 py-3 text-xs font-semibold md:grid">
          <span>Customer</span>
          <span>Bookings</span>
          <span>Verified paid</span>
          <span>Latest booking</span>
        </div>
        <ul className="divide-y">
          {results.slice((page - 1) * size, page * size).map((c) => {
            const last = c.bookings[0];
            return (
              <li key={c.key}>
                <Link
                  href={
                    fileUrl(c.key, source) +
                    "&" +
                    new URLSearchParams({ q, filter, sort, page: String(page) })
                  }
                  className="grid grid-cols-[1fr_auto] items-center gap-2 p-4 text-sm hover:bg-[#f6faf6] md:grid-cols-[2fr_0.7fr_1fr_1.4fr_20px] md:gap-3"
                >
                  <div className="min-w-0 wrap-anywhere">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong>{c.name}</strong>
                      <Labels customer={c} />
                    </div>
                    <p className="mt-1 text-muted-foreground">{c.phone || c.email || "No contact details"}</p>
                  </div>
                  <span className="row-start-2 md:row-auto">
                    {c.bookings.length}
                    <span className="md:hidden"> bookings</span>
                  </span>
                  <div className="text-right tabular-nums md:text-left">
                    <b>{takaLabel(c.paid)}</b>
                    {c.outstanding > 0 && (
                      <p className="text-xs text-amber-800">{takaLabel(c.outstanding)} due</p>
                    )}
                  </div>
                  <div className="col-span-2 wrap-anywhere md:col-span-1">
                    {last ? (
                      <>
                        {last.title}
                        <span className="ml-2 text-xs text-muted-foreground md:ml-0 md:block">
                          {adminDay.format(new Date(last.departure))}
                        </span>
                      </>
                    ) : (
                      "No bookings yet"
                    )}
                  </div>
                  <ChevronRight
                    className="col-start-2 row-start-1 justify-self-end text-gray-400 md:col-auto md:row-auto"
                    size={18}
                  />
                </Link>
              </li>
            );
          })}
        </ul>
        {!results.length && <p className="p-8 text-center text-sm">No customers match this view.</p>}
        {pages > 1 && (
          <nav className="flex items-center justify-between border-t p-4 text-sm">
            <span>
              {page > 1 && (
                <Link href={url(filter, page - 1)} className={adminLink}>
                  Previous
                </Link>
              )}
            </span>
            Page {page} of {pages}
            <span>
              {page < pages && (
                <Link className={adminLink} href={url(filter, page + 1)}>
                  Next
                </Link>
              )}
            </span>
          </nav>
        )}
      </section>
      <p className="text-xs leading-5 text-muted-foreground">
        Each guest booking has its own profile. Returning customers have at least two confirmed or completed
        bookings. New customers are counted from their first booking in this view, or sign-up if they have no
        bookings.
      </p>
    </main>
  );
}
