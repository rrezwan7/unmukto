// Match Bangladesh numbers in local and international format without changing free text searches.
export function phoneSearchDigits(search: string) {
  if (!/^[+()০-৯0-9.\s-]+$/.test(search)) return "";
  const digits = search.replace(/[০-৯]/g, digit => String(digit.charCodeAt(0) - "০".charCodeAt(0)))
    .replace(/\D/g, "").replace(/^(?:00)?88(?=01\d{9}$)/, "");
  return digits;
}
