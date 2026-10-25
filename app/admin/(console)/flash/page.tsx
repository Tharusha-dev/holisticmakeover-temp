import Link from "next/link";
import { EndFlashButton, FlashOfferForm } from "@/components/admin/FlashOfferForm";
import { requireAdminPage } from "@/lib/auth";
import { pct } from "@/lib/discount-labels";
import { FLASH_STATE_LABELS, flashState } from "@/lib/flash-state";
import { createClient } from "@/lib/supabase/server";
import { formatStamp } from "@/lib/time";

export default async function FlashOffersPage() {
  await requireAdminPage("/admin/flash");
  const sb = await createClient();
  const [{ data: offers }, { data: stats }, { data: maxRow }] = await Promise.all([
    sb.from("flash_offers").select("id, name, starts_at, ends_at, ended_at, max_pct, groups").order("starts_at", { ascending: false }),
    sb.rpc("admin_booking_stats"),
    sb.from("settings").select("value").eq("key", "flash_max_pct").maybeSingle(),
  ]);
  const byId = new Map(((stats as unknown as { flash: { id: string; joined: number; requests: number; verified: number }[] })?.flash ?? []).map((f) => [f.id, f]));
  const maxPct = Math.min(40, Number(maxRow?.value) || 40);

  return (
    <div className="stack">
      <div className="pg-head mt0">
        <h1>Flash offers</h1>
        <p>Create a flash offer. Vendors in the chosen groups are invited and choose their own discount, up to the maximum.</p>
      </div>
      <FlashOfferForm maxPct={maxPct} />
      {!offers?.length ? (
        <div className="empty-s">No flash offers yet.</div>
      ) : (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Offer</th>
                <th>When</th>
                <th>Status</th>
                <th>Vendors joined</th>
                <th>Requests</th>
                <th>Verified</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {offers.map((o) => {
                const st = flashState(o);
                const s = byId.get(o.id);
                return (
                  <tr key={o.id}>
                    <td>
                      <strong>{o.name}</strong>
                      <div className="small muted">up to {pct(Number(o.max_pct))}</div>
                    </td>
                    <td className="small">
                      {formatStamp(o.starts_at)} to {formatStamp(o.ended_at && o.ended_at < o.ends_at ? o.ended_at : o.ends_at)}
                    </td>
                    <td>
                      <span className={"badge " + (st === "live" ? "f-flash" : st === "scheduled" ? "b-pending" : "n")}>{FLASH_STATE_LABELS[st]}</span>
                    </td>
                    <td>{s?.joined ?? 0}</td>
                    <td>{s?.requests ?? 0}</td>
                    <td>{s?.verified ?? 0}</td>
                    <td className="nowrap">
                      <Link href={`/admin/flash/${o.id}`}>View</Link>
                      {st !== "ended" && (
                        <>
                          {" · "}
                          <EndFlashButton id={o.id} />
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
