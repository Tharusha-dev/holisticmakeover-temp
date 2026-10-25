import Link from "next/link";
import ReviewButtons from "@/components/admin/ReviewButtons";
import { requireAdminPage } from "@/lib/auth";
import { formatLkr } from "@/lib/catalog-types";
import { REVIEW_REASONS } from "@/lib/content";
import { createClient } from "@/lib/supabase/server";
import { formatRange } from "@/lib/time";

/** Only the exceptions: the customer tapped No, did not answer in 14 days, or shares contact details with the vendor. */
export default async function ReviewsPage() {
  await requireAdminPage("/admin/reviews");
  const sb = await createClient();
  const { data, error } = await sb
    .from("booking_requests")
    .select("id, ref_no, customer_name, customer_email, starts_at, ends_at, booking_value_lkr, standard_fee_lkr, review_reason, status_changed_at, vendors(id, display_name)")
    .eq("status", "disputed")
    .order("status_changed_at");
  if (error) throw error;

  return (
    <div className="stack">
      <div className="pg-head mt0">
        <h1>Bookings to review</h1>
        <p>Only exceptions land here. Every other booking is verified automatically when the customer taps &ldquo;Yes, I booked&rdquo;. Check within 2 working days.</p>
      </div>
      {!data?.length ? (
        <div className="empty-s">Nothing to review.</div>
      ) : (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Vendor</th>
                <th>Event date</th>
                <th>Value</th>
                <th>Reason</th>
                <th>Decision</th>
              </tr>
            </thead>
            <tbody>
              {data.map((r) => {
                const v = r.vendors as unknown as { id: string; display_name: string };
                return (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.customer_name}</strong>
                      <div className="small muted">
                        <Link href={`/admin/requests/${r.id}`}>{r.ref_no}</Link> · {r.customer_email}
                      </div>
                    </td>
                    <td>
                      <Link href={`/admin/vendors/${v.id}`}>{v.display_name}</Link>
                    </td>
                    <td className="nowrap">{formatRange(r.starts_at, r.ends_at)}</td>
                    <td className="nowrap">{r.booking_value_lkr != null ? formatLkr(r.booking_value_lkr) : "—"}</td>
                    <td>
                      <span className={"badge " + (r.review_reason === "shared_contact" ? "f-return" : r.review_reason === "no_reply" ? "b-pending" : "b-disputed")}>
                        {REVIEW_REASONS[r.review_reason ?? ""] ?? "Review"}
                      </span>
                    </td>
                    <td>
                      <ReviewButtons id={r.id} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="small muted">Each decision records the admin and the time.</p>
    </div>
  );
}
