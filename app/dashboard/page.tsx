import Link from "next/link";
import { redirect } from "next/navigation";
import { StatusBadge, VerifiedBadge } from "@/components/ui/badges";
import RequestsTable from "@/components/vendor/RequestsTable";
import { requireVendorPage } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog";
import { formatLkr, planDue, typeById, videoAddon } from "@/lib/catalog-types";
import { STATUS_HELP } from "@/lib/content";
import { createClient } from "@/lib/supabase/server";
import { colomboToday, formatDay, formatStamp } from "@/lib/time";
import { getOverview, getVendorRecord, missingLabel } from "@/lib/vendors";

function daysUntil(iso: string | null) {
  return iso ? Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000) : 0;
}

/** Status, verification, completion checklist, listing expiry, last 5 requests and profile views. */
export default async function DashboardOverview() {
  const user = await requireVendorPage();
  const sb = await createClient();
  const rec = await getVendorRecord(sb, { id: user.id });
  if (!rec) redirect("/signin");
  if (!rec.onboardedAt) redirect("/dashboard/setup");

  const [overview, catalog, requests, invites, video] = await Promise.all([
    getOverview(sb, rec.id),
    getCatalog(),
    sb.from("booking_requests").select("id, ref_no, customer_name, occasion, event_type, starts_at, ends_at, created_at, status, tier, discount_pct, discount_source, no_discount_reason, returning_count").eq("vendor_id", rec.id).order("created_at", { ascending: false }).limit(5),
    sb.from("flash_offer_vendors").select("status, flash_offers!inner(id, name, starts_at, max_pct)").eq("vendor_id", rec.id).eq("status", "invited").gt("flash_offers.starts_at", new Date().toISOString()),
    sb.from("profile_videos").select("vendor_id").eq("vendor_id", rec.id).maybeSingle(),
  ]);
  const openInvites = (invites.data ?? []).map((r) => r.flash_offers as unknown as { id: string; name: string; starts_at: string; max_pct: number });
  const type = typeById(catalog, rec.vendorTypeId)!;
  const labels = Object.fromEntries(type.questions.map((q) => [q.key, q.label]));
  const requiredItems = ["bio", "locations", "languages", "profile_picture", ...type.questions.filter((q) => q.required).map((q) => "attr:" + q.key)];
  const daysLeft = daysUntil(rec.listingPaidUntil);
  const expired = daysLeft <= 0;
  // the profile video can be added any time after sign-up, until one is booked
  const addon = videoAddon(catalog);
  const videoDue = addon && !video.data ? planDue(addon, false, colomboToday()) : null;
  // the checklist only appears while something is still missing (for example, skipped setup steps)
  const allDone = overview.missing.length === 0 && !!rec.emailConfirmedAt && !expired;

  return (
    <div className="stack">
      <div className="pg-head mt0">
        <h1>Hello, {rec.displayName}</h1>
        <p>
          {type.name} · <Link href={`/v/${rec.username}`}>eventvendors.lk/v/{rec.username}</Link>
        </p>
      </div>

      {openInvites.map((o) => (
        <div key={o.id} className="alert err" role="status">
          <strong>You are invited to a flash offer: {o.name}.</strong> Join before {formatStamp(o.starts_at)} and choose your discount, up to {Number(o.max_pct)}%.{" "}
          <Link href="/dashboard/flash">Join or skip</Link>
        </div>
      ))}

      <div className="kpis">
        <div className="kpi">
          <div className="k-l">Status</div>
          <div style={{ marginTop: 8 }}>
            <StatusBadge status={overview.status} />
          </div>
          <div className="k-s">{STATUS_HELP[overview.status]}</div>
        </div>
        <div className="kpi">
          <div className="k-l">Verification</div>
          <div style={{ marginTop: 8 }}>
            <VerifiedBadge verified={rec.verified} />
          </div>
          <div className="k-s">{rec.verified ? "The eventvendors.lk team has verified you." : "The eventvendors.lk team verifies vendors. You can be booked meanwhile."}</div>
        </div>
        <div className="kpi">
          <div className="k-l">Listing paid until</div>
          <div className="k-v" style={{ fontSize: "1.3rem" }}>
            {rec.listingPaidUntil ? formatDay(rec.listingPaidUntil) : "Not paid"}
          </div>
          <div className="k-s">
            {expired ? (
              <Link href="/dashboard/account#renew">Renew now</Link>
            ) : daysLeft <= 30 ? (
              <>
                {daysLeft} days left. <Link href="/dashboard/account#renew">Renew</Link>
              </>
            ) : (
              `${daysLeft} days left`
            )}
          </div>
        </div>
        <div className="kpi">
          <div className="k-l">Profile views</div>
          <div className="k-v">{overview.profile_views}</div>
          <div className="k-s">{overview.profile_views_30d} in the last 30 days</div>
        </div>
      </div>

      {!allDone && (
        <section className="panel">
          <h2>Profile checklist</h2>
          <p className="lead2">Complete the open items to go live.</p>
          <ul className="checklist">
            {requiredItems.map((item) => {
              const m = missingLabel(item, labels);
              const done = !overview.missing.includes(item);
              return (
                <li key={item} className={done ? "done" : undefined}>
                  {done ? <span>{m.label}</span> : <Link href={m.href}>{m.label}</Link>}
                  {done && <span className="sr">(done)</span>}
                </li>
              );
            })}
            <li className={rec.emailConfirmedAt ? "done" : undefined}>Confirm your email</li>
            <li className={!expired ? "done" : undefined}>{!expired ? "Listing fee paid" : <Link href="/dashboard/account#renew">Pay the listing fee</Link>}</li>
          </ul>
          <p className="small muted">
            Next: keep your <Link href="/dashboard/availability">availability calendar</Link> up to date so customers only find you when you are free.
          </p>
        </section>
      )}

      {videoDue && (
        <section className="panel">
          <div className="row-between">
            <div>
              <h2>Add a profile video</h2>
              <p className="muted mt0">We film a short video for your profile, a one-time {formatLkr(videoDue.amount)}.</p>
            </div>
            <Link href="/dashboard/account#video" className="btn-p">
              Get a profile video
            </Link>
          </div>
        </section>
      )}

      <section className="panel">
        <div className="row-between">
          <h2>Latest booking requests</h2>
          <Link href="/dashboard/requests" className="btn-g">
            See all
          </Link>
        </div>
        <RequestsTable rows={requests.data ?? []} hrefBase="/dashboard/requests" />
      </section>
    </div>
  );
}
