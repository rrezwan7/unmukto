export function BookingStatus({ status, paymentPending }: { status: string; paymentPending: boolean }) {
  const holdExpired = status.toUpperCase() === "EXPIRED";
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-xs">
      {paymentPending && (
        <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-1 font-medium text-amber-950">
          Payment awaiting verification
        </span>
      )}
      <span className="rounded-full bg-muted px-2 py-1">
        {holdExpired ? "Hold expired" : status}
      </span>
    </span>
  );
}
