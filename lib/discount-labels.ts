/** Wording for the discount saved on a booking request, shared by the dashboard, admin and emails. */

export type SavedDiscount = {
  tier: string;
  discount_pct: number;
  discount_source: string;
  no_discount_reason: string | null;
};

/** "silver" and "gold" are internal names only: what people read is who the discount is for. */
export const TIER_LABELS: Record<string, string> = { silver: "Every customer", gold: "Repeat customer" };

/** "5 verified bookings on our site, including at least one venue": what makes a repeat customer. */
export const repeatRule = (goldBookings: number) => `${goldBookings} verified bookings on our site, including at least one venue`;

const NONE: Record<string, string> = {
  blackout: "Blackout date: no discount",
  blocked: "No discount",
  loyalty_off: "No discount (customer discounts are off)",
  before_start: "No discount (sent before discounts started)",
  no_group: "No discount for this vendor type",
  removed: "No discount (removed by the admin)",
};

export const pct = (n: number) => (Number.isInteger(Number(n)) ? String(Number(n)) : Number(n).toFixed(1)) + "%";

/** "10% (Repeat customer)", "25% (flash offer)", "Blackout date: no discount" */
export function discountLabel(d: SavedDiscount) {
  if (d.discount_source === "none" || Number(d.discount_pct) <= 0) return NONE[d.no_discount_reason ?? ""] ?? "No discount";
  return pct(d.discount_pct) + (d.discount_source === "flash" ? " (flash offer)" : ` (${TIER_LABELS[d.tier] ?? d.tier})`);
}

/** "Discount due: 12% of your standard fee", or the reason there is none. */
export function discountDue(d: SavedDiscount) {
  if (d.discount_source === "none" || Number(d.discount_pct) <= 0) return NONE[d.no_discount_reason ?? ""] ?? "No discount due";
  return `Discount due: ${pct(d.discount_pct)} of your standard fee` + (d.discount_source === "flash" ? " (flash offer, higher than the usual discount)" : "");
}

/** "1st", "2nd", "3rd", "4th" */
export function ordinal(n: number) {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return n + s;
}
