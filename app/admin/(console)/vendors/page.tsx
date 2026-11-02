import Link from "next/link";
import VerifyButton from "@/components/admin/VerifyButton";
import { StatusBadge, VerifiedBadge } from "@/components/ui/badges";
import { requireAdminPage } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog";
import { STATUS_LABELS } from "@/lib/content";
import { createClient } from "@/lib/supabase/server";
import { formatDay } from "@/lib/time";

const PAGE = 50;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Search and filter vendors; verify straight from the list. */
export default async function AdminVendors({ searchParams }: PageProps<"/admin/vendors">) {
  await requireAdminPage("/admin/vendors");
  const sp = await searchParams;
  const f = {
    q: one(sp.q).trim().slice(0, 80),
    category: one(sp.category),
    type: one(sp.type),
    status: one(sp.status),
    verified: one(sp.verified),
    loc: one(sp.loc),
  };
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const [catalog, sb] = await Promise.all([getCatalog(), createClient()]);

  let q = sb.from("admin_vendor_list").select("*", { count: "exact" }).order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (f.q) {
    const like = `%${f.q.replace(/[%_,()]/g, " ")}%`;
    q = q.or(`display_name.ilike.${like},email.ilike.${like},username.ilike.${like},phone.ilike.${like}`);
  }
  if (f.category) q = q.eq("category_key", f.category);
  if (f.type) q = q.eq("type_key", f.type);
  if (f.status) q = q.eq("status", f.status);
  if (f.verified === "yes") q = q.eq("verified", true);
  if (f.verified === "no") q = q.eq("verified", false);
  if (f.loc) q = q.contains("location_ids", [Number(f.loc)]);
  const { data, count, error } = await q;
  if (error) throw error;
  const qs = (p: number) => "?" + new URLSearchParams({ ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)), page: String(p) });

  return (
    <div className="stack">
      <div className="pg-head mt0 row-between">
        <div>
          <h1>Vendors</h1>
          <p>{count ?? 0} vendors match.</p>
        </div>
        <Link href="/admin/vendors/new" className="btn-p">
          Register new vendor
        </Link>
      </div>
      <form className="fbar" method="get">
        <div className="fl" style={{ flexBasis: 220 }}>
          <label htmlFor="v-q">Name, email or phone</label>
          <input id="v-q" name="q" type="search" defaultValue={f.q} />
        </div>
        <div className="fl">
          <label htmlFor="v-cat">Category</label>
          <select id="v-cat" name="category" defaultValue={f.category}>
            <option value="">All</option>
            {catalog.categories.map((c) => (
              <option key={c.key} value={c.key}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="fl">
          <label htmlFor="v-type">Type</label>
          <select id="v-type" name="type" defaultValue={f.type}>
            <option value="">All</option>
            {catalog.types.map((t) => (
              <option key={t.key} value={t.key}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <div className="fl">
          <label htmlFor="v-status">Status</label>
          <select id="v-status" name="status" defaultValue={f.status}>
            <option value="">All</option>
            {Object.entries(STATUS_LABELS).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div className="fl">
          <label htmlFor="v-ver">Verification</label>
          <select id="v-ver" name="verified" defaultValue={f.verified}>
            <option value="">All</option>
            <option value="yes">Verified</option>
            <option value="no">Unverified</option>
          </select>
        </div>
        <div className="fl">
          <label htmlFor="v-loc">Location</label>
          <select id="v-loc" name="loc" defaultValue={f.loc}>
            <option value="">All</option>
            {catalog.locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
        <button className="btn-p">Filter</button>
        <Link className="btn-g" href="/admin/vendors">
          Clear
        </Link>
      </form>

      {data?.length ? (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Vendor</th>
                <th>Type</th>
                <th>Status</th>
                <th>Verification</th>
                <th>Paid until</th>
                <th>Joined</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.map((v) => (
                <tr key={v.id}>
                  <td>
                    <Link href={`/admin/vendors/${v.id}`}>{v.display_name}</Link>
                    <div className="small muted">{v.email}</div>
                  </td>
                  <td>
                    {v.type_name}
                    <div className="small muted">{v.category_name}</div>
                  </td>
                  <td>
                    <StatusBadge status={v.status!} />
                  </td>
                  <td>
                    <VerifiedBadge verified={!!v.verified} />
                  </td>
                  <td className="nowrap small">{v.listing_paid_until ? formatDay(v.listing_paid_until) : "—"}</td>
                  <td className="nowrap small">{formatDay(v.created_at!)}</td>
                  <td>
                    <VerifyButton vendorId={v.id!} name={v.display_name!} verified={!!v.verified} small />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-s">No vendors match these filters.</div>
      )}
      {(count ?? 0) > PAGE && (
        <nav className="pager">
          {page > 1 ? <Link className="btn-s btn-sm" href={qs(page - 1)}>Previous</Link> : <span />}
          <span className="muted small">Page {page} of {Math.ceil((count ?? 0) / PAGE)}</span>
          {page * PAGE < (count ?? 0) ? <Link className="btn-s btn-sm" href={qs(page + 1)}>Next</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
