import MarkRefunded from "@/components/admin/MarkRefunded";
import PlansEditor from "@/components/admin/PlansEditor";
import { requireAdminPage } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog";
import { formatLkr } from "@/lib/catalog-types";
import { createClient } from "@/lib/supabase/server";
import { testPayments } from "@/lib/payments";
import { formatStamp } from "@/lib/time";

const PURPOSE: Record<string, string> = { listing: "Listing", profile_video: "Profile video" };
const STATUS: Record<string, string> = { pending: "Waiting for PayHere", succeeded: "Paid", failed: "Failed", cancelled: "Cancelled", refunded: "Refunded" };

export default async function PlansPage() {
  await requireAdminPage("/admin/plans");
  const [catalog, sb] = await Promise.all([getCatalog(), createClient()]);
  const { data: payments } = await sb
    .from("payments")
    .select("id, created_at, amount_lkr, provider, provider_ref, order_id, method, status, purpose, note, vendors(display_name), price_plans(name)")
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <div className="stack">
      <div className="pg-head mt0">
        <h1>Listing plans and payments</h1>
        <p>Plan prices and promotions are entered here by MentSpire. A promotional price is charged until the end of its date.{" "}
          {testPayments()
            ? "Payments are test payments until PayHere is connected (PAYMENT_PROVIDER=payhere)."
            : "Card payments go through PayHere. Refunds are made in the PayHere merchant portal, then marked refunded here."}
        </p>
      </div>
      <section className="panel stack">
        <h2>Plans</h2>
        <PlansEditor plans={catalog.plans} />
      </section>
      <section className="panel stack">
        <div className="row-between">
          <h2 className="mt0">Payments</h2>
          <a className="btn-s btn-sm" href="/admin/payments.csv">
            Export to CSV
          </a>
        </div>
        {!payments?.length ? (
          <div className="empty-s">No payments yet.</div>
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Vendor</th>
                  <th>For</th>
                  <th>Amount</th>
                  <th>Reference</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="nowrap small">{formatStamp(p.created_at)}</td>
                    <td>{(p.vendors as unknown as { display_name: string } | null)?.display_name ?? <span className="muted">(sign-up in progress)</span>}</td>
                    <td>
                      {PURPOSE[p.purpose] ?? p.purpose}
                      <div className="small muted">{(p.price_plans as unknown as { name: string } | null)?.name}</div>
                    </td>
                    <td className="nowrap">{formatLkr(p.amount_lkr)}</td>
                    <td className="small">
                      {p.order_id ?? p.provider_ref ?? p.id.slice(0, 8).toUpperCase()}
                      <div className="muted">
                        {p.provider}
                        {p.method ? ` · ${p.method}` : ""}
                        {p.order_id && p.provider_ref && p.provider === "payhere" ? ` · PayHere ${p.provider_ref}` : ""}
                      </div>
                    </td>
                    <td>
                      {STATUS[p.status] ?? p.status}
                      {p.note && <div className="small muted">{p.note}</div>}
                      {p.status === "succeeded" && (p.provider === "payhere" || p.provider === "dummy") && <MarkRefunded paymentId={p.id} />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
