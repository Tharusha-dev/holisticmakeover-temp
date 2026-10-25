import Link from "next/link";
import BookingStats from "@/components/admin/BookingStats";
import { HBars, WeekBars } from "@/components/admin/charts";
import { requireAdminPage } from "@/lib/auth";
import { STATUS_LABELS } from "@/lib/content";
import { createClient } from "@/lib/supabase/server";
import { formatDay } from "@/lib/time";

type Analytics = {
  weeks: string[];
  vendors_total: number;
  vendors_by_status: Record<string, number>;
  vendors_verified: { verified: number; unverified: number };
  vendors_by_category: { label: string; total: number; live: number }[];
  vendors_by_type: { label: string; total: number; live: number }[];
  live_by_location: { label: string; live: number }[];
  signups_per_week: number[];
  requests_per_week: number[];
  views_per_week: number[];
  searches_per_week: number[];
  requests_total: number;
  requests_by_category: { label: string; n: number }[];
  vendor_funnel: { id: string; name: string; views: number; views_7d: number; clicks: number; requests: number }[];
  searches_by_category: { label: string; n: number; zero: number }[];
  zero_result_searches: number;
  top_filters: { label: string; n: number }[];
  expiring_soon: { id: string; name: string; until: string }[];
};

function daysUntil(iso: string) {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000));
}

/** Basic analytics (section 9); detailed analytics will be specified later. */
export default async function AdminDashboard({ searchParams }: PageProps<"/admin">) {
  await requireAdminPage();
  const sp = await searchParams;
  const sb = await createClient();
  const { data, error } = await sb.rpc("admin_analytics");
  if (error) throw error;
  const a = data as unknown as Analytics;
  const live = a.vendors_by_status.live ?? 0;
  const searches = a.searches_per_week.reduce((x, y) => x + y, 0);

  return (
    <div className="stack">
      <div className="pg-head mt0">
        <h1>Dashboard</h1>
        <p>Counts come from the platform&#39;s own tables and events. Weeks start on Monday, Sri Lanka time.</p>
      </div>

      <div className="kpis">
        <div className="kpi">
          <div className="k-l">Vendors</div>
          <div className="k-v">{a.vendors_total}</div>
          <div className="k-s">
            {a.vendors_verified.verified} verified, {a.vendors_verified.unverified} unverified
          </div>
        </div>
        <div className="kpi">
          <div className="k-l">Live vendors</div>
          <div className="k-v">{live}</div>
          <div className="k-s">Visible in search</div>
        </div>
        <div className="kpi">
          <div className="k-l">Booking requests</div>
          <div className="k-v">{a.requests_total}</div>
          <div className="k-s">All time</div>
        </div>
        <div className="kpi">
          <div className="k-l">Searches (12 weeks)</div>
          <div className="k-v">{searches}</div>
          <div className="k-s">{a.zero_result_searches} with zero results (all time)</div>
        </div>
      </div>

      <BookingStats type={typeof sp.type === "string" ? sp.type : ""} />

      <div className="grid2">
        <WeekBars title="Vendor sign-ups per week" weeks={a.weeks} values={a.signups_per_week} />
        <WeekBars title="Booking requests per week" weeks={a.weeks} values={a.requests_per_week} />
        <WeekBars title="Profile views per week" weeks={a.weeks} values={a.views_per_week} />
        <WeekBars title="Searches per week" weeks={a.weeks} values={a.searches_per_week} />
      </div>

      <div className="grid2">
        <HBars
          title="Vendors by status"
          rows={Object.entries(STATUS_LABELS).map(([k, label]) => ({ label, n: a.vendors_by_status[k] ?? 0 }))}
        />
        <HBars title="Vendors by category" note="Total, with the number live" rows={a.vendors_by_category.map((r) => ({ label: r.label, n: r.total, sub: `${r.live} live` }))} />
        <HBars title="Vendors by type" note="Total, with the number live" rows={a.vendors_by_type.filter((r) => r.total).map((r) => ({ label: r.label, n: r.total, sub: `${r.live} live` }))} />
        <HBars title="Live vendors by location" note="Top 15" rows={a.live_by_location.map((r) => ({ label: r.label, n: r.live }))} />
        <HBars title="Booking requests by category" rows={a.requests_by_category.map((r) => ({ label: r.label, n: r.n }))} />
        <HBars title="Searches by category" note="With the number that found nothing" rows={a.searches_by_category.map((r) => ({ label: r.label, n: r.n, sub: `${r.zero} zero` }))} />
        <HBars title="Top filters used" rows={a.top_filters} />
      </div>

      <section className="panel">
        <h2>How customers move through each vendor&#39;s profile</h2>
        <p className="lead2">
          For the 25 most viewed vendors: how many times customers opened the profile, then pressed “Request tentative booking” to open the form, then actually sent
          the request. If many people open the form but few send it, customers are giving up on the form (for example, no free time on the date they want).
        </p>
        {a.vendor_funnel.length ? (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Vendor</th>
                  <th className="tnum" title="Times the public profile was opened, all time">
                    Profile opened
                  </th>
                  <th className="tnum" title="Profile opens in the last 7 days">
                    …in last 7 days
                  </th>
                  <th className="tnum" title="Times “Request tentative booking” was pressed">
                    Booking form opened
                  </th>
                  <th className="tnum" title="Booking requests actually submitted">
                    Requests sent
                  </th>
                  <th title="Requests sent as a share of booking forms opened">Form completed</th>
                </tr>
              </thead>
              <tbody>
                {a.vendor_funnel.map((v) => {
                  const done = v.clicks ? Math.min(100, Math.round((v.requests / v.clicks) * 100)) : null;
                  return (
                    <tr key={v.id}>
                      <td>
                        <Link href={`/admin/vendors/${v.id}`}>{v.name}</Link>
                      </td>
                      <td className="tnum">{v.views}</td>
                      <td className="tnum">{v.views_7d}</td>
                      <td className="tnum">{v.clicks}</td>
                      <td className="tnum">{v.requests}</td>
                      <td style={{ minWidth: 150 }}>
                        {done === null ? (
                          <span className="muted small">No one opened the form yet</span>
                        ) : (
                          <div className="hbar" style={{ gridTemplateColumns: "minmax(0,1fr) auto" }} title={`${v.requests} of ${v.clicks} booking forms were sent`}>
                            <span className="t">
                              <i style={{ width: done + "%" }} />
                            </span>
                            <span className="n">{done}%</span>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-s">No vendors yet.</div>
        )}
      </section>

      <section className="panel">
        <h2>Listings that need renewing soon</h2>
        <p className="lead2">
          Vendors whose paid listing period (6 months) ends in the next 30 days. When it ends they disappear from search until they renew. They are emailed a
          reminder 14 days and 1 day before; you can also record a payment on their page.
        </p>
        {a.expiring_soon.length ? (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Vendor</th>
                  <th>Listing ends</th>
                  <th className="tnum">Days left</th>
                </tr>
              </thead>
              <tbody>
                {a.expiring_soon.map((v) => (
                  <tr key={v.id}>
                    <td>
                      <Link href={`/admin/vendors/${v.id}`}>{v.name}</Link>
                    </td>
                    <td className="nowrap">{formatDay(v.until)}</td>
                    <td className="tnum">{daysUntil(v.until)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted mt0">No listings end in the next 30 days.</p>
        )}
      </section>
    </div>
  );
}
