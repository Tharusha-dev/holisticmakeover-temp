import Link from "next/link";
import { notFound } from "next/navigation";
import CustomerAdmin from "@/components/admin/CustomerAdmin";
import RequestsTable from "@/components/vendor/RequestsTable";
import { requireAdminPage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** One customer (email + mobile): the tier and the bookings behind it, manual tier, blocks. */
export default async function CustomerPage({ params }: PageProps<"/admin/customers/[key]">) {
  const { key: raw } = await params;
  const key = decodeURIComponent(raw);
  await requireAdminPage("/admin/customers");
  const sb = await createClient();
  const { data: c } = await sb.from("admin_customers").select("*").eq("customer_key", key).maybeSingle();
  if (!c) notFound();
  const [{ data: rows }, { data: tierInfo }, { data: blocks }, { data: win }] = await Promise.all([
    sb
      .from("booking_requests")
      .select("id, ref_no, customer_name, occasion, event_type, starts_at, ends_at, created_at, status, tier, discount_pct, discount_source, no_discount_reason, returning_count, vendors(display_name, vendor_types(name))")
      .eq("customer_key", key)
      .order("starts_at", { ascending: false }),
    sb.from("customer_overrides").select("tier, reason, set_at").eq("customer_key", key).maybeSingle(),
    sb.from("blocked_customers").select("id, kind, value, reason, blocked_at").is("unblocked_at", null).or(`and(kind.eq.email,value.eq."${c.email}"),and(kind.eq.mobile,value.eq."${c.mobile}")`),
    sb.from("settings").select("value").eq("key", "gold_window_months").maybeSingle(),
  ]);
  const months = Number(win?.value) || 24;
  const list = (rows ?? []).map((r) => {
    const v = r.vendors as unknown as { display_name: string; vendor_types: { name: string } };
    return { ...r, vendor: `${v.display_name} (${v.vendor_types.name})` };
  });

  return (
    <div className="stack">
      <div className="pg-head mt0">
        <div className="crumbs">
          <Link href="/admin/customers">Customers</Link> / {c.name}
        </div>
        <h1>{c.name}</h1>
        <p>
          {c.email} · {c.mobile}
        </p>
      </div>
      <section className="panel">
        <div className="inline">
          <span className={"badge t-" + c.tier}>{c.tier === "gold" ? "Gold" : "Silver"}</span>
          {c.blocked && <span className="badge b-disputed">Blocked from discounts</span>}
        </div>
        <dl className="facts" style={{ marginTop: 12 }}>
          <dt>Verified bookings (last {months} months)</dt>
          <dd>
            {c.verified_in_window} {c.has_venue ? "(includes a venue)" : "(no venue yet)"}
          </dd>
          <dt>All requests</dt>
          <dd>
            {c.requests} ({c.verified} verified)
          </dd>
          {tierInfo && (
            <>
              <dt>Tier set by admin</dt>
              <dd>
                {tierInfo.tier === "gold" ? "Gold" : "Silver"}: {tierInfo.reason}
              </dd>
            </>
          )}
        </dl>
      </section>
      <section className="panel stack">
        <h2>Bookings</h2>
        <RequestsTable rows={list} hrefBase="/admin/requests" showVendor />
      </section>
      <CustomerAdmin email={c.email!} mobile={c.mobile!} override={c.tier_override} blocks={blocks ?? []} />
    </div>
  );
}
