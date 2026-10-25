/** Booking IDs look like EV-7K3Q-9M2P: no 0/O or 1/I, so a typed ID can be matched exactly. */
export const BOOKING_ID_RE = /^EV-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/;

/** The Booking ID in a search box, typed with or without dashes or in lower case; null if it is not one. */
export function bookingIdFrom(input: string) {
  const s = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!s.startsWith("EV") || s.length !== 10) return null;
  const body = s.slice(2);
  const id = "EV-" + body.slice(0, 4) + "-" + body.slice(4);
  return BOOKING_ID_RE.test(id) ? id : null;
}
