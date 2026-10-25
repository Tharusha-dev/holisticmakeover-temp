import Link from "next/link";
import RequestsTable from "@/components/vendor/RequestsTable";
import { requireVendorPage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isDate, toInstant } from "@/lib/time";

const PAGE = 25;

/** Every request received (read-only in v1), newest first, filtered by event date. */
export default async function RequestsPage({ searchParams }: PageProps<"/dashboard/requests">) {
  const user = await requireVendorPage("/dashboard/requests");
  const sp = await searchParams;
  const from = isDate(sp.from) ? sp.from : "";
  const to = isDate(sp.to) ? sp.to : "";
  const page = Math.max(1, Number(sp.page) || 1);

  const sb = await createClient();
  let q = sb
    .from("booking_requests")
    .select("id, ref_no, customer_name, occasion, event_type, starts_at, ends_at, created_at", { count: "exact" })
    .eq("vendor_id", user.id)
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (from) q = q.gte("starts_at", toInstant(from, "00:00"));
  if (to) q = q.lt("starts_at", toInstant(to, "24:00"));
  const { data, count } = await q;
  const qs = (p: number) => `?${new URLSearchParams({ ...(from && { from }), ...(to && { to }), page: String(p) })}`;

  return (
    <div className="stack">
      <div className="pg-head mt0">
        <h1>Booking requests</h1>
        <p>Tentative requests from customers. Reply to the customer directly by email or phone; nothing is confirmed through eventvendors.lk.</p>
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
        <button className="btn-s">Filter</button>
        {(from || to) && (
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
