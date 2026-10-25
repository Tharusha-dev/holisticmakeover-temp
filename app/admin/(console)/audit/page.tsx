import Link from "next/link";
import { requireAdminPage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatStamp } from "@/lib/time";

const PAGE = 100;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Who changed what and when, for admin and vendor edits (written by database triggers). */
export default async function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  await requireAdminPage("/admin/audit");
  const sp = await searchParams;
  const table = one(sp.table);
  const role = one(sp.role);
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const sb = await createClient();
  let q = sb.from("audit_log").select("*").order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (table) q = q.eq("table", table);
  if (["admin", "vendor", "system"].includes(role)) q = q.eq("actor_role", role);
  const { data } = await q;
  const actorIds = [...new Set((data ?? []).map((r) => r.actor_id).filter(Boolean))] as string[];
  const { data: actors } = actorIds.length ? await sb.from("vendors").select("id, display_name").in("id", actorIds) : { data: [] };
  const name = (id: string | null) => (id ? (actors?.find((a) => a.id === id)?.display_name ?? id.slice(0, 8)) : "—");
  const qs = (p: number) => "?" + new URLSearchParams({ ...(table && { table }), ...(role && { role }), page: String(p) });

  return (
    <div className="stack">
      <div className="pg-head mt0">
        <h1>Audit log</h1>
        <p>Every insert, update and delete on vendor data, availability, payments, settings and option lists.</p>
      </div>
      <form className="fbar" method="get">
        <div className="fl">
          <label htmlFor="au-t">Table</label>
          <select id="au-t" name="table" defaultValue={table}>
            <option value="">All</option>
            {["vendors", "vendor_attributes", "vendor_locations", "vendor_languages", "vendor_images", "availability_blocks", "availability_rules", "availability_rule_exceptions", "payments", "attribute_options", "locations", "languages", "admin_notification_emails", "settings", "price_plans"].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <div className="fl">
          <label htmlFor="au-r">Who</label>
          <select id="au-r" name="role" defaultValue={role}>
            <option value="">All</option>
            <option value="admin">Admin</option>
            <option value="vendor">Vendor</option>
            <option value="system">System</option>
          </select>
        </div>
        <button className="btn-p">Filter</button>
        <Link href="/admin/audit" className="btn-g">
          Clear
        </Link>
      </form>
      {data?.length ? (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>When</th>
                <th>Who</th>
                <th>What</th>
                <th>Change</th>
              </tr>
            </thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.id}>
                  <td className="nowrap small">{formatStamp(r.created_at)}</td>
                  <td>
                    {r.actor_role}
                    {r.actor_role === "vendor" && <div className="small muted">{name(r.actor_id)}</div>}
                  </td>
                  <td>
                    {r.action.toLowerCase()} {r.table}
                    <div className="small muted code">{r.row_id}</div>
                  </td>
                  <td style={{ minWidth: 260 }}>
                    <pre className="diff">{JSON.stringify(r.diff, null, 1)}</pre>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-s">No changes recorded.</div>
      )}
      <nav className="pager">
        {page > 1 ? <Link className="btn-s btn-sm" href={qs(page - 1)}>Newer</Link> : <span />}
        {(data?.length ?? 0) === PAGE ? <Link className="btn-s btn-sm" href={qs(page + 1)}>Older</Link> : <span />}
      </nav>
    </div>
  );
}
