import Link from "next/link";
import { requireAdminPage } from "@/lib/auth";
import { bookingIdFrom } from "@/lib/booking-id";
import { createClient } from "@/lib/supabase/server";
import { formatDay } from "@/lib/time";
import { normalizeMobile } from "@/lib/validation";

const PAGE = 50;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** One row per email + mobile pair, from booking requests. There are no customer accounts or passwords. */
export default async function CustomersPage({ searchParams }: PageProps<"/admin/customers">) {
  await requireAdminPage("/admin/customers");
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 120);
  const tier = one(sp.tier) === "gold" || one(sp.tier) === "silver" ? one(sp.tier) : "";
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const sb = await createClient();

  let query = sb.from("admin_customers").select("*", { count: "exact" }).order("last_booking", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (q) {
    const id = bookingIdFrom(q);
    if (id) {
      const { data: b } = await sb.from("booking_requests").select("customer_key").eq("ref_no", id).maybeSingle();
      query = query.eq("customer_key", b?.customer_key ?? "-");
    } else if (q.includes("@")) {
      query = query.ilike("email", `%${q.replace(/[%_]/g, " ")}%`);
    } else if (/\d{6,}/.test(q.replace(/\D/g, ""))) {
      query = query.ilike("mobile", `%${normalizeMobile(q).replace(/^\+94/, "").replace(/[%_]/g, "")}%`);
    } else {
      query = query.ilike("name", `%${q.replace(/[%_]/g, " ")}%`);
    }
  }
  if (tier) query = query.eq("tier", tier);
  const [{ data, count, error }, win] = await Promise.all([query, sb.from("settings").select("value").eq("key", "gold_window_months").maybeSingle()]);
  if (error) throw error;
  const months = Number(win.data?.value) || 24;
  const qs = (p: number) => "?" + new URLSearchParams({ ...(q && { q }), ...(tier && { tier }), page: String(p) });

  return (
    <div className="stack">
      <div className="pg-head mt0">
        <h1>Customers</h1>
        <p>Listed by email and mobile from their booking requests. There are no customer accounts or passwords.</p>
      </div>
      <form className="fbar" method="get">
        <div className="fl" style={{ flex: 2 }}>
          <label htmlFor="c-q">Search by email, mobile, name or Booking ID</label>
          <input id="c-q" name="q" type="search" defaultValue={q} />
        </div>
        <div className="fl">
          <label htmlFor="c-t">Tier</label>
          <select id="c-t" name="tier" defaultValue={tier}>
            <option value="">All</option>
            <option value="silver">Silver</option>
            <option value="gold">Gold</option>
          </select>
        </div>
        <button className="btn-p">Search</button>
        {(q || tier) && (
          <Link className="btn-g" href="/admin/customers">
            Clear
          </Link>
        )}
      </form>
      {!data?.length ? (
        <div className="empty-s">No customers match.</div>
      ) : (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Mobile</th>
                <th>Tier</th>
                <th title="Verified bookings with event dates in this period count towards Gold (Member discount settings)">Verified bookings (last {months} months)</th>
                <th>First booking</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.map((c) => (
                <tr key={c.customer_key}>
                  <td>
                    <strong>{c.name}</strong>
                    {c.blocked && <div><span className="badge b-disputed">Blocked</span></div>}
                  </td>
                  <td>{c.email}</td>
                  <td className="nowrap">{c.mobile}</td>
                  <td>
                    <span className={"badge t-" + c.tier}>{c.tier === "gold" ? "Gold" : "Silver"}</span>
                    {c.tier_override && <div className="small muted">set by admin</div>}
                  </td>
                  <td>
                    {c.verified_in_window}
                    {c.has_venue ? " (1 venue)" : ""}
                  </td>
                  <td className="nowrap">{c.first_booking ? formatDay(c.first_booking) : ""}</td>
                  <td>
                    <Link href={`/admin/customers/${encodeURIComponent(c.customer_key!)}`}>View</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {(count ?? 0) > PAGE && (
        <nav className="pager">
          {page > 1 ? <Link className="btn-s btn-sm" href={qs(page - 1)}>Previous</Link> : <span />}
          <span className="muted small">
            {count} customers · page {page}
          </span>
          {page * PAGE < (count ?? 0) ? <Link className="btn-s btn-sm" href={qs(page + 1)}>Next</Link> : <span />}
        </nav>
      )}
      <p className="small muted">On a customer: see the bookings behind the tier, change the tier by hand with a reason, or block an email or mobile from discounts (all logged).</p>
    </div>
  );
}
