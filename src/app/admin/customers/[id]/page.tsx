import { History, Messages } from "./communication";
import { groups } from "@/lib/follow-ups";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Mail, Phone, ArrowRight } from "lucide-react";
import { requireAdminPage } from "@/lib/admin-auth";
import { loadCustomers, sourceOf } from "@/lib/customer-directory-server";
import { amount, contactNumber, tabs, type Customer } from "@/lib/customer-directory";
import { takaLabel } from "@/lib/dashboard-summary";
import { adminDate, adminLink } from "../../booking-navigation";
import { box, pageClass, moneyClass, Labels, fileUrl } from "../shared";
import { CopyContact } from "./copy";
import { Staff } from "./staff";

function BookingCard({ b, back }: { b: Customer["bookings"][number]; back: string }) {
  const cancelled = b.tab === "cancelled";
  const status = b.status === "PENDING" ? "Pending" : b.status[0] + b.status.slice(1).toLowerCase();
  const pending = amount(b.pending);
  const payments =
    pending > 0
      ? takaLabel(pending) + " under review"
      : b.lastPayment === "REJECTED"
        ? "Payment rejected"
        : b.lastPayment === "REFUNDED"
          ? "Transfer returned"
          : b.outstanding > 0
            ? takaLabel(b.outstanding) + " due"
            : b.verified > 0
              ? "Paid"
              : amount(b.fare) === BigInt(0)
                ? "Free"
                : cancelled
                  ? "No payment"
                  : "Awaiting payment";
  return (
    <li className={box + " space-y-3 p-4 text-sm"}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold">{b.title}</h3>
          <p className="mt-1 text-muted-foreground">
            {adminDate.format(new Date(b.departure))} · {b.guests}{" "}
            {b.guests === 1 ? "passenger" : "passengers"}
          </p>
        </div>
        <span
          className={
            "rounded-full px-2.5 py-1 text-xs font-semibold " +
            (cancelled
              ? "bg-stone-100"
              : b.status === "PENDING"
                ? "bg-amber-50 text-amber-900"
                : "bg-emerald-50 text-emerald-900")
          }
        >
          {status}
        </span>
      </div>
      <div className="flex flex-wrap justify-between gap-2 rounded-lg bg-[#f5f8f4] p-3">
        <div>
          <p className="font-semibold">
            {amount(b.discount) > 0 && (
              <s className="mr-2 font-normal text-muted-foreground">{takaLabel(b.original)}</s>
            )}
            {takaLabel(b.fare)}
          </p>
          {amount(b.discount) > 0 && (
            <p className="text-xs text-emerald-800">
              {b.offer} · −{takaLabel(b.discount)}
            </p>
          )}
        </div>
        <div>
          <p>
            {takaLabel(b.verified)} verified · {payments}
          </p>
          {pending > 0 && b.outstanding > 0 && <p>{takaLabel(b.outstanding)} still due</p>}
          {amount(b.refund) > 0 && (
            <p className="font-medium text-amber-900">
              {b.refunded ? "Refunded" : "Refund pending"} · {takaLabel(b.refund)}
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">{b.reference}</span>
        <Link
          className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline"
          href={"/admin/bookings/" + b.id + "?from=customer&" + back}
        >
          Open booking <ArrowRight size={15} />
        </Link>
      </div>
    </li>
  );
}

export default async function Profile({ params, searchParams }: PageProps<"/admin/customers/[id]">) {
  await requireAdminPage("customers");
  const { id } = await params;
  if (!/^(guest|user|account)-[1-9]\d{0,9}$/.test(id)) notFound();
  const query = await searchParams,
    source = sourceOf(query.source);
  const [c] = await loadCustomers(source, id);
  if (!c) notFound();
  const filters = new URLSearchParams();
  for (const name of ["q", "filter", "sort", "page"]) {
    const v = query[name];
    if (typeof v === "string") filters.set(name, v.slice(0, 100));
  }
  const origin = Object.keys(groups).find((k) => k === query.origin);
  const mobile = contactNumber(c.phone);
  const mail = /^[^\s@?#]+@[^\s@?#]+\.[^\s@?#]+$/.test(c.email);
  const sections = Object.keys(tabs) as (keyof typeof tabs)[];
  const tab =
    sections.find((k) => k === query.tab) ??
    sections.find((k) => c.bookings.some((b) => b.tab === k)) ??
    "upcoming";
  const bookings = c.bookings
    .filter((b) => b.tab === tab)
    .sort((a, b) => (Date.parse(a.departure) - Date.parse(b.departure)) * (tab === "upcoming" ? 1 : -1));
  const back = new URLSearchParams({ customer: id, source, tab, ...Object.fromEntries(filters) }).toString();
  return (
    <main className={pageClass}>
      <Link
        className="text-sm font-medium hover:underline"
        href={
          origin
            ? "/admin/customers/follow-ups?source=" + source + "&group=" + origin
            : "/admin/customers?source=" + source + "&" + filters
        }
      >
        ← {origin ? "Follow-ups" : "Customers"}
      </Link>
      <section className={box + " space-y-4 p-5"}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 wrap-anywhere">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold">{c.name}</h1>
              <Labels customer={c} />
              {source === "demo" && <span className="rounded bg-amber-100 px-2 py-1 text-xs">Demo</span>}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {[c.phone, c.email].filter(Boolean).join(" · ") || "No contact details"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {mobile && (
              <>
                <a href={"tel:+" + mobile} className={adminLink + " gap-2"}>
                  <Phone size={15} />
                  Call
                </a>
              </>
            )}
            {mail && (
              <a
                href={"mailto:" + encodeURIComponent(c.email).replace("%40", "@")}
                className={adminLink + " gap-2"}
              >
                <Mail size={15} />
                Email
              </a>
            )}
            {(c.phone || c.email) && (
              <CopyContact text={[c.name, c.phone, c.email].filter(Boolean).join("\n")} />
            )}
          </div>
        </div>
        <Messages
          customer={c}
          source={source}
          initial={typeof query.compose === "string" ? Number(query.compose) : null}
          kind={typeof query.kind === "string" ? query.kind : ""}
        />
        <dl className="grid grid-cols-2 gap-4 border-t pt-4 sm:grid-cols-4">
          {[
            ["Bookings", c.bookings.length],
            ["Completed trips", c.completed],
            ["Verified paid", takaLabel(c.paid)],
            ["Outstanding", takaLabel(c.outstanding)],
          ].map(([name, value]) => (
            <div key={name}>
              <dt className="text-sm text-muted-foreground">{name}</dt>
              <dd className={moneyClass}>{value}</dd>
            </div>
          ))}
        </dl>
        {c.refunded > 0 && (
          <p className="text-sm">
            Refunded {takaLabel(c.refunded)} · Net paid {takaLabel(c.paid - c.refunded)}
          </p>
        )}
      </section>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="min-w-0 space-y-3">
          <h2 className="text-lg font-semibold">Booking history</h2>
          <nav aria-label="Booking history" className="flex flex-wrap gap-1">
            {sections.map((k) => (
              <Link
                key={k}
                aria-current={tab === k ? "page" : undefined}
                href={fileUrl(id, source) + "&tab=" + k + "&" + filters}
                className={
                  "rounded-lg px-2.5 py-2 text-sm font-medium " +
                  (k === tab ? "bg-emerald-900 text-white" : "hover:bg-muted")
                }
              >
                {tabs[k]} · {c.bookings.filter((b) => b.tab === k).length}
              </Link>
            ))}
          </nav>
          <ul className="space-y-3">
            {bookings.map((b) => (
              <BookingCard key={b.id} b={b} back={back} />
            ))}
          </ul>
          {!bookings.length && <p className={box + " p-5 text-sm"}>No bookings in this tab.</p>}
          <p className="text-xs text-muted-foreground">
            Bangladesh time · Expired holds appear under Cancelled. Outstanding balances exclude transfers
            under review.
          </p>
        </section>
        <div className="min-w-0 space-y-4">
          <Staff customer={c} source={source} />
          <History customer={c} source={source} />
        </div>
      </div>
    </main>
  );
}
