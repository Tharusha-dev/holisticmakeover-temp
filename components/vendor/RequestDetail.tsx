import { PRIOR_BOOKINGS } from "@/lib/content";
import type { Database } from "@/lib/supabase/database.types";
import { formatRange, formatStamp } from "@/lib/time";

type Row = Database["public"]["Tables"]["booking_requests"]["Row"] & { locations: { name: string; country: string } | null };

/** Every field of a booking request; shared by the dashboard and the admin console. */
export default function RequestDetail({ r }: { r: Row }) {
  const rows: [string, React.ReactNode][] = [
    ["Reference", r.ref_no],
    ["Customer", r.customer_name],
    ["Email", <a key="e" href={`mailto:${r.customer_email}?subject=${encodeURIComponent("Your booking request " + r.ref_no)}`}>{r.customer_email}</a>],
    ["Phone", <a key="p" href={`tel:${r.customer_phone}`}>{r.customer_phone}</a>],
    ["Occasion", r.occasion],
    ["Type of event", r.event_type],
    ["Date and time", formatRange(r.starts_at, r.ends_at) + " (Sri Lanka time)"],
    ["Location", (r.locations ? r.locations.name : "") + (r.location_detail ? ", " + r.location_detail : "")],
    ["Booked before?", PRIOR_BOOKINGS[r.prior_bookings] + (r.prior_bookings === 3 ? ` (${r.prior_bookings_count} times)` : "")],
    ["Special requirements", r.special_requirements || "None"],
    ["Received", formatStamp(r.created_at)],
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
