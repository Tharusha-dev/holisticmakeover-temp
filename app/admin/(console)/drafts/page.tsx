import { requireAdminPage } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog";
import { typeById } from "@/lib/catalog-types";
import { createClient } from "@/lib/supabase/server";
import { formatStamp } from "@/lib/time";

/** Started but unpaid (or unfinished) sign-ups, for follow-up. Drafts expire after 7 days. */
export default async function DraftsPage() {
  await requireAdminPage("/admin/drafts");
  const sb = await createClient();
  const [catalog, { data: drafts }] = await Promise.all([
    getCatalog(),
    sb.from("signup_drafts").select("*").gt("expires_at", new Date().toISOString()).order("updated_at", { ascending: false }).limit(300),
  ]);
  const paymentIds = (drafts ?? []).map((d) => d.payment_id).filter(Boolean) as string[];
  const { data: pays } = paymentIds.length ? await sb.from("payments").select("id, status").in("id", paymentIds) : { data: [] };

  return (
    <div className="stack">
      <div className="pg-head mt0">
        <h1>Sign-up drafts</h1>
        <p>People who started listing but have not finished. Contact them to help them complete sign-up.</p>
      </div>
      {drafts?.length ? (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Name</th>
                <th>Contact</th>
                <th>Type</th>
                <th>Stage</th>
                <th>Last activity</th>
                <th>Expires</th>
              </tr>
            </thead>
            <tbody>
              {drafts.map((d) => {
                const paid = pays?.find((p) => p.id === d.payment_id)?.status === "succeeded";
                return (
                  <tr key={d.token}>
                    <td>{d.name ?? "—"}</td>
                    <td>
                      {d.email && <a href={`mailto:${d.email}`}>{d.email}</a>}
                      <div className="small muted">{d.phone}</div>
                    </td>
                    <td>{typeById(catalog, d.vendor_type_id)?.name ?? "—"}</td>
                    <td>
                      <span className={"badge " + (paid ? "v" : "u")}>{paid ? "Paid, password not set" : "Not paid"}</span>
                    </td>
                    <td className="nowrap small">{formatStamp(d.updated_at)}</td>
                    <td className="nowrap small">{formatStamp(d.expires_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-s">No open sign-up drafts.</div>
      )}
    </div>
  );
}
