import Link from "next/link";
import RequestFlags from "@/components/vendor/RequestFlags";
import { BookingStatusBadge } from "@/components/ui/badges";
import { formatRange, formatStamp } from "@/lib/time";

export type RequestRow = {
  id: string;
  ref_no: string;
  customer_name: string;
  occasion: string;
  event_type: string;
  starts_at: string;
  ends_at: string;
  created_at: string;
  status: string;
  tier: string;
  discount_pct: number;
  discount_source: string;
  no_discount_reason: string | null;
  returning_count: number;
  vendor?: string | null;
};

/** Booking requests, newest first; shared by the dashboard and the admin console. */
export default function RequestsTable({ rows, hrefBase, showVendor }: { rows: RequestRow[]; hrefBase: string; showVendor?: boolean }) {
  if (!rows.length) return <div className="empty-s">No booking requests yet.</div>;
  return (
    <div className="tbl-wrap">
      <table className="tbl">
        <thead>
          <tr>
            <th>Booking ID</th>
            <th>Status</th>
            {showVendor && <th>Vendor</th>}
            <th>Customer</th>
            <th>Event</th>
            <th>When</th>
            <th>Received</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="nowrap">
                <Link href={`${hrefBase}/${r.id}`}>{r.ref_no}</Link>
              </td>
              <td>
                <BookingStatusBadge status={r.status} />
              </td>
              {showVendor && <td>{r.vendor}</td>}
              <td>
                {r.customer_name}
                <div>
                  <RequestFlags r={r} compact />
                </div>
              </td>
              <td>
                {r.occasion}
                <div className="small muted">{r.event_type}</div>
              </td>
              <td className="nowrap">{formatRange(r.starts_at, r.ends_at)}</td>
              <td className="nowrap small muted">{formatStamp(r.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
