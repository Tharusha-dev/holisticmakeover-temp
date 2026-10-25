import { discountDue, ordinal, TIER_LABELS, type SavedDiscount } from "@/lib/discount-labels";

type Flagged = SavedDiscount & { returning_count: number };

/** Tier, returning-client and flash flags, and the discount due: what the vendor needs at a glance. */
export default function RequestFlags({ r, compact }: { r: Flagged; compact?: boolean }) {
  const none = r.discount_source === "none" || Number(r.discount_pct) <= 0;
  const badges = (
    <>
      <span className={"badge t-" + r.tier}>{TIER_LABELS[r.tier] ?? r.tier}</span>
      {r.returning_count > 0 && <span className="badge f-return">Returning client · {ordinal(r.returning_count + 1)} booking with you</span>}
      {r.discount_source === "flash" && <span className="badge f-flash">Flash offer</span>}
    </>
  );
  if (compact) return <span className="inline">{badges}</span>;
  return (
    <div className={"req-flags" + (none ? " none" : "")}>
      {badges}
      <strong>{discountDue(r)}</strong>
    </div>
  );
}
