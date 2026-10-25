import FlashRespond from "@/components/vendor/FlashRespond";
import { requireVendorPage } from "@/lib/auth";
import { pct } from "@/lib/discount-labels";
import { createClient } from "@/lib/supabase/server";
import { formatStamp } from "@/lib/time";

type Offer = { id: string; name: string; starts_at: string; ends_at: string; ended_at: string | null; max_pct: number };

function offerState(o: Offer, now = Date.now()) {
  return o.ended_at || new Date(o.ends_at).getTime() <= now ? "ended" : new Date(o.starts_at).getTime() <= now ? "live" : "upcoming";
}

/** Flash offers this vendor is invited to: join (with their own %) or skip until the offer starts. */
export default async function FlashPage() {
  const user = await requireVendorPage("/dashboard/flash");
  const sb = await createClient();
  const { data } = await sb
    .from("flash_offer_vendors")
    .select("status, pct, flash_offers(id, name, starts_at, ends_at, ended_at, max_pct)")
    .eq("vendor_id", user.id)
    .order("invited_at", { ascending: false });
  const rows = (data ?? []).map((r) => ({ ...r, o: r.flash_offers as unknown as Offer }));

  return (
    <div className="stack">
      <div className="pg-head mt0">
        <h1>Flash offers</h1>
        <p>Joining is optional. Your flash discount comes off your standard fee for requests sent during the offer.</p>
      </div>
      {!rows.length && <div className="empty-s">No flash offers yet. When the eventvendors.lk team runs one for your group, it appears here and we email you.</div>}
      {rows.map(({ o, status, pct: mine }) => {
        const st = offerState(o);
        return (
          <section key={o.id} className={"panel stack" + (st === "upcoming" ? " flash-card" : "")}>
            <div className="row-between">
              <h2 className="mt0">{o.name}</h2>
              <span className={"badge " + (st === "live" ? "f-flash" : st === "upcoming" ? "b-pending" : "n")}>{st === "live" ? "Live now" : st === "upcoming" ? "Upcoming" : "Ended"}</span>
            </div>
            <p className="mt0">
              Requests sent from <strong>{formatStamp(o.starts_at)}</strong> to <strong>{formatStamp(o.ended_at && o.ended_at < o.ends_at ? o.ended_at : o.ends_at)}</strong>.
              {st === "upcoming" && <> Join and choose your discount, up to <strong>{pct(o.max_pct)}</strong>. Join before the offer starts.</>}
            </p>
            {st === "upcoming" ? (
              <FlashRespond offerId={o.id} maxPct={Number(o.max_pct)} current={{ status, pct: mine == null ? null : Number(mine) }} />
            ) : (
              <p className="mt0 muted">{status === "joined" ? `You joined with ${pct(Number(mine))} off.` : status === "skipped" ? "You skipped this offer." : "You did not join this offer."}</p>
            )}
            {status === "joined" && st === "upcoming" && <p className="small mt0">You joined with {pct(Number(mine))} off. You can change it until the offer starts.</p>}
            <p className="small muted mt0">Your blackout dates still apply. Customers get your flash discount or their member discount, whichever is higher.</p>
          </section>
        );
      })}
    </div>
  );
}
