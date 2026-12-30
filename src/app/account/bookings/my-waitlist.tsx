import Link from "next/link";
import { queue } from "@/lib/waitlist-server";
import { tourName } from "@/lib/discovery";
import { dashboardFormat } from "@/lib/customer-bookings";
import { ActionForm } from "@/components/action-form";
import { leaveWait } from "@/app/waitlist-actions";

export async function MyWaitlist({ owner, en }: { owner: number; en: boolean }) {
  const list = (await queue(0, owner)).filter((r) => r.future && !r.withdrawn && !r.booking);
  if (!list.length) return null;
  const fmt = dashboardFormat(en);
  return (
    <section
      id="waitlist"
      className="mt-5 divide-y rounded-2xl border border-[#cad2c4] bg-white px-4 py-2 text-sm"
    >
      <h2 className="py-3 text-lg font-bold">{en ? "My waitlist" : "আমার অপেক্ষার তালিকা"}</h2>
      {list.map((r) => {
        const url = "/tours/" + encodeURIComponent(r.slug) + "?departure=";
        return (
          <article key={r.id} className="py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <strong>{tourName(r.title, en)}</strong> · {fmt.date(Date.parse(r.date))}
                <p className="mt-1">
                  {en ? "Seats requested" : "অনুরোধ করা আসন"} · {fmt.number(r.seats)} ·{" "}
                  {r.held
                    ? en
                      ? "Reservation pending"
                      : "বুকিং অপেক্ষমাণ"
                    : r.contacted
                      ? en
                        ? "Contacted"
                        : "যোগাযোগ করা হয়েছে"
                      : en
                        ? "Waiting"
                        : "অপেক্ষমাণ"}
                </p>
              </div>
              {!r.held && (
                <Link
                  className="rounded-xl bg-[#14654e] px-4 py-3 font-semibold text-white"
                  href={url + r.trip}
                >
                  {r.ready ? (en ? "Book now" : "বুক করুন") : en ? "View tour" : "ট্যুর দেখুন"} →
                </Link>
              )}
            </div>
            {!r.held && (
              <p className="my-2 text-[#526558]">
                {fmt.number(r.available)}{" "}
                {en ? "seats open · No seats held" : "টি আসন খালি · আসন সংরক্ষিত নয়"}
              </p>
            )}
            {r.other && !r.held && (
              <Link className="font-semibold underline" href={url + r.other.id}>
                {en ? "Another date" : "অন্য তারিখ"} · {fmt.date(Date.parse(r.other.date))} →
              </Link>
            )}
            <details className="mt-3">
              <summary className="cursor-pointer">{en ? "Leave waitlist" : "তালিকা থেকে সরান"}</summary>
              <ActionForm
                action={leaveWait.bind(null, r.trip, r.id, r.joined, en)}
                submit={en ? "Remove request" : "অনুরোধ সরান"}
              >
                <label className="my-2 flex items-center gap-2">
                  <input type="checkbox" required name="confirm" />
                  {en
                    ? "Remove this request only. Any booking stays unchanged."
                    : "শুধু এই অনুরোধটি সরান। বুকিং অপরিবর্তিত থাকবে।"}
                </label>
              </ActionForm>
            </details>
          </article>
        );
      })}
    </section>
  );
}
