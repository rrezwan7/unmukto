export const paymentChannels = [
  { method: "BKASH", field: "bkash", label: "bKash" },
  { method: "ROCKET", field: "rocket", label: "Rocket" },
  { method: "NAGAD", field: "nagad", label: "Nagad" },
  { method: "BANK_TRANSFER", field: "bankTransfer", label: "Bank transfer" },
] as const;

export function takaMinor(value: unknown) {
  if (typeof value !== "string" || !/^\d{1,80}(?:\.\d{1,2})?$/.test(value.trim())) return null;
  const [whole, fraction = ""] = value.trim().split(".");
  return BigInt(whole) * BigInt(100) + BigInt(fraction.padEnd(2, "0"));
}

export function takaString(minor: bigint) {
  return `${minor / BigInt(100)}.${String(minor % BigInt(100)).padStart(2, "0")}`;
}

export function depositRequired(total: string, minimumDeposit: number) {
  const amount = takaMinor(total) ?? BigInt(0);
  const minimum = BigInt(minimumDeposit) * BigInt(100);
  return amount < minimum ? amount : minimum;
}

export function cancellationDeadline(departureMs: number, days: number) {
  return departureMs - days * 86_400_000;
}

export function refundFor(paid: string, percent: number) {
  return takaString((takaMinor(paid) ?? BigInt(0)) * BigInt(percent) / BigInt(100));
}
