import Link from "next/link";
import RequestsTable from "@/components/vendor/RequestsTable";
import { requireVendorPage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { BOOKING_STATUS_LABELS } from "@/lib/content";
import { isDate, toInstant } from "@/lib/time";

const PAGE = 25;

/** Every request received (read-only in v1), newest first, filtered by event date. */
export default async function RequestsPage({ searchParams }: PageProps<"/dashboard/requests">) {
  const user = await requireVendorPage("/dashboard/requests");
  const sp = await searchParams;
  const from = isDate(sp.from) ? sp.from : "";
  const to = isDate(sp.to) ? sp.to : "";
  const status = typeof sp.status === "string" && sp.status in BOOKING_STATUS_LABELS ? sp.status : "";
  const tier = sp.tier === "silver" || sp.tier === "gold" ? sp.tier : "";
  const page = Math.max(1, Number(sp.page) || 1);

  const sb = await createClient();
  let q = sb
    .from("booking_requests")
    .select("id, ref_no, customer_name, occasion, event_type, starts_at, ends_at, created_at, status, tier, discount_pct, discount_source, no_discount_reason, returning_count", { count: "exact" })
    .eq("vendor_id", user.id)
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (from) q = q.gte("starts_at", toInstant(from, "00:00"));
  if (to) q = q.lt("starts_at", toInstant(to, "24:00"));
  if (status) q = q.eq("status", status);
  if (tier) q = q.eq("tier", tier);
  const { data, count } = await q;
  const qs = (p: number) => `?${new URLSearchParams({ ...(from && { from }), ...(to && { to }), ...(status && { status }), ...(tier && { tier }), page: String(p) })}`;

  return (
    <div className="stack">
      <div className="pg-head mt0">
        <h1>Booking requests</h1>
        <p>Tentative requests from customers. Agree the details with the customer, then set the request to Confirmed and enter your standard fee. The customer confirms by email and the booking is verified.</p>
      </div>
      <form className="fbar" method="get">
        <div className="fl">
          <label htmlFor="rf-from">Event date from</label>
          <input id="rf-from" name="from" type="date" defaultValue={from} />
        </div>
        <div className="fl">
          <label htmlFor="rf-to">Event date to</label>
          <input id="rf-to" name="to" type="date" defaultValue={to} />
        </div>
        <div className="fl">
          <label htmlFor="rf-status">Status</label>
          <select id="rf-status" name="status" defaultValue={status}>
            <option value="">All statuses</option>
            {Object.entries(BOOKING_STATUS_LABELS).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div className="fl">
          <label htmlFor="rf-tier">Client booking history</label>
          <select id="rf-tier" name="tier" defaultValue={tier}>
            <option value="">All tiers (Silver, Gold)</option>
            <option value="silver">Silver</option>
            <option value="gold">Gold</option>
          </select>
        </div>
        <button className="btn-s">Filter</button>
        {(from || to || status || tier) && (
          <Link className="btn-g" href="/dashboard/requests">
            Clear
          </Link>
        )}
      </form>
      <RequestsTable rows={data ?? []} hrefBase="/dashboard/requests" />
      {(count ?? 0) > PAGE && (
        <nav className="pager">
          {page > 1 ? <Link className="btn-s btn-sm" href={qs(page - 1)}>Newer</Link> : <span />}
          <span className="muted small">
            {count} requests · page {page}
          </span>
          {page * PAGE < (count ?? 0) ? <Link className="btn-s btn-sm" href={qs(page + 1)}>Older</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
