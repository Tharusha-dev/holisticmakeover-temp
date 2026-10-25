import { BookingStatusBadge } from "@/components/ui/badges";
import { formatLkr } from "@/lib/catalog-types";
import { PRIOR_BOOKINGS, REVIEW_REASONS } from "@/lib/content";
import { discountLabel } from "@/lib/discount-labels";
import type { Database } from "@/lib/supabase/database.types";
import { formatRange, formatStamp } from "@/lib/time";

type Row = Database["public"]["Tables"]["booking_requests"]["Row"] & { locations: { name: string; country: string } | null };

/** Every field of a booking request; shared by the dashboard and the admin console. */
export default function RequestDetail({ r }: { r: Row }) {
  const rows: [string, React.ReactNode][] = [
    ["Booking ID", r.ref_no],
    ["Status", <BookingStatusBadge key="s" status={r.status} />],
    ...(r.review_reason ? ([["Review reason", REVIEW_REASONS[r.review_reason] ?? r.review_reason]] as [string, React.ReactNode][]) : []),
    ["Customer", r.customer_name],
    ["Email", <a key="e" href={`mailto:${r.customer_email}?subject=${encodeURIComponent("Your booking request " + r.ref_no)}`}>{r.customer_email}</a>],
    ["Phone", <a key="p" href={`tel:${r.customer_phone}`}>{r.customer_phone}</a>],
    ["Occasion", r.occasion],
    ["Type of event", r.event_type],
    ["Date and time", formatRange(r.starts_at, r.ends_at) + " (Sri Lanka time)"],
    ["Location", (r.locations ? r.locations.name : "") + (r.location_detail ? ", " + r.location_detail : "")],
    ["Booked before?", PRIOR_BOOKINGS[r.prior_bookings] + (r.prior_bookings === 3 ? ` (${r.prior_bookings_count} times)` : "")],
    ["Special requirements", r.special_requirements || "None"],
    ["Discount", discountLabel(r)],
    ...(r.standard_fee_lkr
      ? ([
          ["Standard fee", formatLkr(r.standard_fee_lkr)],
          ["Booking value", formatLkr(r.booking_value_lkr ?? r.standard_fee_lkr)],
        ] as [string, React.ReactNode][])
      : []),
    ["Received", formatStamp(r.created_at)],
    ...(r.vendor_confirmed_at ? ([["Vendor confirmed", formatStamp(r.vendor_confirmed_at)]] as [string, React.ReactNode][]) : []),
    ...(r.customer_responded_at
      ? ([["Customer answered", (r.customer_response === "yes" ? "Yes, booked" : "No, did not book") + " · " + formatStamp(r.customer_responded_at)]] as [string, React.ReactNode][])
      : []),
    ...(r.reviewed_at ? ([["Admin decision", formatStamp(r.reviewed_at) + (r.review_note ? " · " + r.review_note : "")]] as [string, React.ReactNode][]) : []),
  ];
  return (
    <dl className="facts">
      {rows.map(([k, v]) => (
        <div key={k} style={{ display: "contents" }}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
