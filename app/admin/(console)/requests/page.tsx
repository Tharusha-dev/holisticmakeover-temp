import Link from "next/link";
import RequestsTable from "@/components/vendor/RequestsTable";
import { requireAdminPage } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog";
import { createClient } from "@/lib/supabase/server";
import { bookingIdFrom } from "@/lib/booking-id";
import { BOOKING_STATUS_LABELS } from "@/lib/content";
import { isDate, toInstant } from "@/lib/time";

const PAGE = 50;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** All booking requests, filtered by vendor, category and event date. */
export default async function AdminRequests({ searchParams }: PageProps<"/admin/requests">) {
  await requireAdminPage("/admin/requests");
  const sp = await searchParams;
  const f = { vendor: one(sp.vendor).trim().slice(0, 80), category: one(sp.category), from: one(sp.from), to: one(sp.to), q: one(sp.q).trim().slice(0, 80), status: one(sp.status) };
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const [catalog, sb] = await Promise.all([getCatalog(), createClient()]);

  let q = sb
    .from("booking_requests")
    .select("id, ref_no, customer_name, occasion, event_type, starts_at, ends_at, created_at, status, tier, discount_pct, discount_source, no_discount_reason, returning_count, vendors!inner(display_name, vendor_types!inner(categories!inner(key)))", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (f.vendor) q = q.ilike("vendors.display_name", `%${f.vendor.replace(/[%_]/g, " ")}%`);
  if (f.category) q = q.eq("vendors.vendor_types.categories.key", f.category);
  if (isDate(f.from)) q = q.gte("starts_at", toInstant(f.from, "00:00"));
  if (isDate(f.to)) q = q.lt("starts_at", toInstant(f.to, "24:00"));
  if (f.status in BOOKING_STATUS_LABELS) q = q.eq("status", f.status);
  if (f.q) {
    // a Booking ID typed with or without dashes or in lower case still matches exactly
    const id = bookingIdFrom(f.q);
    if (id) q = q.eq("ref_no", id);
    else {
      const like = `%${f.q.replace(/[%_,()]/g, " ")}%`;
      q = q.or(`ref_no.ilike.${like},customer_name.ilike.${like},customer_email.ilike.${like},customer_phone.ilike.${like}`);
    }
  }
  const { data, count, error } = await q;
  if (error) throw error;
  const rows = (data ?? []).map((r) => ({ ...r, vendor: (r.vendors as unknown as { display_name: string }).display_name }));
  const qs = (p: number) => "?" + new URLSearchParams({ ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)), page: String(p) });

  return (
    <div className="stack">
      <div className="pg-head mt0">
        <h1>Booking requests</h1>
        <p>{count ?? 0} requests match.</p>
      </div>
      <form className="fbar" method="get">
        <div className="fl">
          <label htmlFor="r-q">Booking ID, customer, email or phone</label>
          <input id="r-q" name="q" type="search" defaultValue={f.q} />
        </div>
        <div className="fl">
          <label htmlFor="r-v">Vendor name</label>
          <input id="r-v" name="vendor" type="search" defaultValue={f.vendor} />
        </div>
        <div className="fl">
          <label htmlFor="r-c">Category</label>
          <select id="r-c" name="category" defaultValue={f.category}>
            <option value="">All</option>
            {catalog.categories.map((c) => (
              <option key={c.key} value={c.key}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="fl">
          <label htmlFor="r-s">Status</label>
          <select id="r-s" name="status" defaultValue={f.status}>
            <option value="">All</option>
            {Object.entries(BOOKING_STATUS_LABELS).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div className="fl">
          <label htmlFor="r-f">Event date from</label>
          <input id="r-f" name="from" type="date" defaultValue={f.from} />
        </div>
        <div className="fl">
          <label htmlFor="r-t">to</label>
          <input id="r-t" name="to" type="date" defaultValue={f.to} />
        </div>
        <button className="btn-p">Filter</button>
        <Link className="btn-g" href="/admin/requests">
          Clear
        </Link>
      </form>
      <RequestsTable rows={rows} hrefBase="/admin/requests" showVendor />
      {(count ?? 0) > PAGE && (
        <nav className="pager">
          {page > 1 ? <Link className="btn-s btn-sm" href={qs(page - 1)}>Newer</Link> : <span />}
          <span className="muted small">Page {page}</span>
          {page * PAGE < (count ?? 0) ? <Link className="btn-s btn-sm" href={qs(page + 1)}>Older</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
