const site = "https://unmukto.invalid";

export function customerReturnTo(value: unknown) {
  if (typeof value !== "string" || !value.startsWith("/") || value.length > 512) {
    return "/account/bookings";
  }

  if (value === "/account/saved") return value;
  try {
    const url = new URL(value, site);
    if (url.origin === site && /^\/tours\/[^/]+$/.test(url.pathname)) {
      const reserve = url.searchParams.get("reserve");
      const party = url.searchParams.get("party");
      if (reserve && /^[1-9]\d{0,9}$/.test(reserve) && parseParty(party)) {
        return `${url.pathname}?reserve=${reserve}&party=${party}`;
      }
      const departure = /^#departure-([1-9]\d{0,9})$/.exec(url.hash)?.[1];
      return departure ? `${url.pathname}?reserve=${departure}${url.hash}` : url.pathname;
    }
  } catch {
    // An invalid return address falls back to the customer's bookings.
  }
  return "/account/bookings";
}

// Only non-personal selections cross the OAuth redirect. Prices are always re-quoted.
export function parseParty(value: unknown) {
  if (typeof value !== "string" || !/^[1-9]\d{0,9},[1-9]\d?,\d{1,2},\d{1,2}$/.test(value)) return null;
  const [roomOptionId, adults, children, infants] = value.split(",").map(Number);
  if (roomOptionId > 2147483647 || adults + children + infants > 20) return null;
  return { roomOptionId, adults, children, infants };
}
