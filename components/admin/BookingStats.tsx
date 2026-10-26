import Link from "next/link";
import { getCatalog } from "@/lib/catalog";
import { BOOKING_STATUS_LABELS } from "@/lib/content";
import { createClient } from "@/lib/supabase/server";
import { formatDay } from "@/lib/time";

type Stats = {
  ids_issued: number;
  first_issued: string | null;
  verified_90d: number;
  verified_total: number;
  vendor_confirmed: number;
  verification_rate: number | null;
  to_review: number;
  gold_customers: number;
  silver_customers: number;
  by_status: Record<string, number>;
  flash: { id: string; name: string; starts_at: string; joined: number; requests: number; verified: number }[];
};

/** Booking IDs issued, verified bookings, verification rate, Gold customers, the tier split and flash results. */
export default async function BookingStats({ type }: { type: string }) {
  const [sb, catalog] = await Promise.all([createClient(), getCatalog()]);
  const t = catalog.types.find((x) => x.key === type);
  const { data, error } = await sb.rpc("admin_booking_stats", { p_type: t?.key });
  if (error) throw error;
  const s = data as unknown as Stats;
  const customers = s.gold_customers + s.silver_customers;
  const goldShare = customers ? (100 * s.gold_customers) / customers : 0;

  return (
    <section className="panel stack">
      <div className="row-between">
        <h2 className="mt0">Booking analytics</h2>
        <form method="get" className="inline">
          <label htmlFor="bs-type" className="small muted">
            Vendor type
          </label>
          <select className="in in-sm" style={{ width: "auto" }} id="bs-type" name="type" defaultValue={t?.key ?? ""}>
            <option value="">All types</option>
            {catalog.categories.map((c) => (
              <optgroup key={c.key} label={c.name}>
                {catalog.types
                  .filter((x) => x.categoryKey === c.key)
                  .map((x) => (
                    <option key={x.key} value={x.key}>
                      {x.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          <button className="btn-s btn-sm">Show</button>
        </form>
      </div>
      <div className="kpis">
        <div className="kpi">
          <div className="k-l">Booking IDs issued</div>
          <div className="k-v">{s.ids_issued}</div>
          <div className="k-s">{s.first_issued ? "since " + formatDay(s.first_issued) : "none yet"}</div>
        </div>
        <div className="kpi">
          <div className="k-l">Verified bookings</div>
          <div className="k-v">{s.verified_90d}</div>
          <div className="k-s">last 90 days ({s.verified_total} in all)</div>
        </div>
        <div className="kpi">
          <div className="k-l">Verification rate</div>
          <div className="k-v">{s.verification_rate == null ? "—" : s.verification_rate + "%"}</div>
          <div className="k-s">verified ÷ vendor-confirmed ({s.vendor_confirmed})</div>
        </div>
        <div className="kpi">
          <div className="k-l">Gold customers</div>
          <div className="k-v">{s.gold_customers}</div>
          <div className="k-s">current</div>
        </div>
      </div>
      <div>
        <h3 className="mt0" style={{ fontSize: "1rem" }}>
          Tier split
        </h3>
        <div className="tier-bar" role="img" aria-label={`Silver ${s.silver_customers}, Gold ${s.gold_customers}`}>
          <span style={{ width: 100 - goldShare + "%" }} className="ts" />
          <span style={{ width: goldShare + "%" }} className="tg" />
        </div>
        <div className="inline small" style={{ marginTop: 6 }}>
          <span>
            <i className="ts-key" /> Silver {s.silver_customers}
          </span>
          <span>
            <i className="tg-key" /> Gold {s.gold_customers}
          </span>
          {s.to_review > 0 && (
            <Link href="/admin/reviews" style={{ marginLeft: "auto" }}>
              {s.to_review} to review
            </Link>
          )}
        </div>
      </div>
      <div className="inline small muted">
        {Object.entries(s.by_status).map(([k, n]) => (
          <span key={k}>
            {BOOKING_STATUS_LABELS[k] ?? k}: {n}
          </span>
        ))}
      </div>
      {s.flash.length > 0 && (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Flash offer</th>
                <th>Vendors joined</th>
                <th>Requests</th>
                <th>Verified</th>
              </tr>
            </thead>
            <tbody>
              {s.flash.map((f) => (
                <tr key={f.id}>
                  <td>
                    <Link href={`/admin/flash/${f.id}`}>{f.name}</Link>
                    <div className="small muted">{formatDay(f.starts_at)}</div>
                  </td>
                  <td>{f.joined}</td>
                  <td>{f.requests}</td>
                  <td>{f.verified}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
