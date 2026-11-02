import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth";
import { pct } from "@/lib/discount-labels";
import { FLASH_STATE_LABELS, flashState } from "@/lib/flash-state";
import { createClient } from "@/lib/supabase/server";
import { formatStamp } from "@/lib/time";

/** One flash offer: every invited vendor, their answer and %, and their requests and verified bookings. */
export default async function FlashOfferPage({ params }: PageProps<"/admin/flash/[id]">) {
  const { id } = await params;
  await requireAdminPage("/admin/flash/" + id);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const sb = await createClient();
  const [{ data: o }, { data: vendors }, { data: reqs }] = await Promise.all([
    sb.from("flash_offers").select("*").eq("id", id).maybeSingle(),
    sb.from("flash_offer_vendors").select("vendor_id, status, pct, responded_at, vendors(display_name, vendor_types(name))").eq("offer_id", id).order("status"),
    sb.from("booking_requests").select("vendor_id, status").eq("flash_offer_id", id),
  ]);
  if (!o) notFound();
  const st = flashState(o);
  const count = (v: string, verified = false) => (reqs ?? []).filter((r) => r.vendor_id === v && (!verified || r.status === "verified")).length;
  const order = { joined: 0, invited: 1, skipped: 2 } as Record<string, number>;

  return (
    <div className="stack">
      <div className="pg-head mt0">
        <div className="crumbs">
          <Link href="/admin/flash">Flash offers</Link> / {o.name}
        </div>
        <h1>{o.name}</h1>
        <p>
          {FLASH_STATE_LABELS[st]} · requests sent {formatStamp(o.starts_at)} to {formatStamp(o.ended_at && o.ended_at < o.ends_at ? o.ended_at : o.ends_at)} · up to {pct(Number(o.max_pct))} ·{" "}
          {o.audience === "vendors"
            ? `${vendors?.length ?? 0} vendors picked by name`
            : o.audience === "types"
              ? `${vendors?.length ?? 0} vendors of the chosen types`
              : (o.groups as string[]).map((g) => (g === "event_services" ? "Event services" : "Event prep")).join(", ")}
        </p>
      </div>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <th>Vendor</th>
              <th>Answer</th>
              <th>Discount</th>
              <th>Requests</th>
              <th>Verified</th>
            </tr>
          </thead>
          <tbody>
            {[...(vendors ?? [])]
              .sort((a, b) => order[a.status] - order[b.status])
              .map((v) => {
                const vd = v.vendors as unknown as { display_name: string; vendor_types: { name: string } };
                return (
                  <tr key={v.vendor_id}>
                    <td>
                      <Link href={`/admin/vendors/${v.vendor_id}`}>{vd.display_name}</Link>
                      <div className="small muted">{vd.vendor_types.name}</div>
                    </td>
                    <td>{v.status === "joined" ? "Joined" : v.status === "skipped" ? "Skipped" : "No answer"}</td>
                    <td>{v.pct != null ? pct(Number(v.pct)) : "—"}</td>
                    <td>{count(v.vendor_id)}</td>
                    <td>{count(v.vendor_id, true)}</td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
