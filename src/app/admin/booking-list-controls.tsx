import Link from "next/link";
import { adminLink } from "./booking-navigation";

export function BookingPagination({ page, more, href }: {
  page: number;
  more: boolean;
  href: (page: number) => string;
}) {
  if (page === 1 && !more) return null;
  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center gap-3 text-sm">
      {page > 1 && <Link className={adminLink} href={href(page - 1)}>Previous</Link>}
      <span>Page {page}</span>
      {more && <Link className={adminLink} href={href(page + 1)}>Next</Link>}
    </nav>
  );
}
