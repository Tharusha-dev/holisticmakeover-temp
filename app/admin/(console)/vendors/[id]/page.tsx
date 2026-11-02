import Link from "next/link";
import { notFound } from "next/navigation";
import { AccountFields, VendorActions } from "@/components/admin/VendorAdminPanels";
import VerifyButton from "@/components/admin/VerifyButton";
import { StatusBadge, VerifiedBadge } from "@/components/ui/badges";
import AvailabilityTabs from "@/components/vendor/AvailabilityTabs";
import LoyaltySwitch from "@/components/vendor/LoyaltySwitch";
import ResendInvite from "@/components/admin/ResendInvite";
import PaymentsTable from "@/components/vendor/PaymentsTable";
import PhotosManager from "@/components/vendor/PhotosManager";
import ProfileForm from "@/components/vendor/ProfileForm";
import { toProfileValues } from "@/components/vendor/profile-values";
import RequestsTable from "@/components/vendor/RequestsTable";
import { requireAdminPage } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog";
import { categoryByKey, typeById } from "@/lib/catalog-types";
import { createClient } from "@/lib/supabase/server";
import { colomboDate, formatDay, formatStamp } from "@/lib/time";
import { getOverview, getVendorRecord, missingLabel } from "@/lib/vendors";

const TABS = [
  ["manage", "Manage"],
  ["profile", "Profile"],
  ["photos", "Photos"],
  ["availability", "Availability"],
  ["requests", "Requests"],
  ["payments", "Payments"],
] as const;

export default async function AdminVendorPage({ params, searchParams }: PageProps<"/admin/vendors/[id]">) {
  const { id } = await params;
  await requireAdminPage("/admin/vendors/" + id);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.tab) ? (sp.tab as string) : "manage";

  const sb = await createClient();
  const [rec, catalog] = await Promise.all([getVendorRecord(sb, { id }), getCatalog()]);
  if (!rec) notFound();
  const overview = await getOverview(sb, id);
  const type = typeById(catalog, rec.vendorTypeId)!;
  const plan = catalog.plans.find((p) => p.id === (rec.planId ?? type.planId))!;
  const labels = Object.fromEntries(type.questions.map((q) => [q.key, q.label]));

  return (
    <div className="stack">
      <div className="pg-head mt0">
        <div className="crumbs">
          <Link href="/admin/vendors">Vendors</Link> / {rec.displayName}
        </div>
        <div className="row-between">
          <div>
            <h1>{rec.displayName}</h1>
            <p>
              {categoryByKey(catalog, type.categoryKey)!.name} · {type.name} · joined {formatDay(rec.createdAt)}
            </p>
            <div className="inline" style={{ marginTop: 8 }}>
              <StatusBadge status={overview.status} />
              <VerifiedBadge verified={rec.verified} />
              {rec.verifiedAt && <span className="small muted">verified {formatStamp(rec.verifiedAt)}</span>}
            </div>
          </div>
          <div className="inline">
            <VerifyButton vendorId={rec.id} name={rec.displayName} verified={rec.verified} />
            <a className="btn-s" href={`/v/${rec.username}`} target="_blank" rel="noopener">
              View profile ↗
            </a>
          </div>
        </div>
      </div>

      <nav className="search-top" aria-label="Vendor sections">
        {TABS.map(([k, l]) => (
          <Link key={k} href={`/admin/vendors/${id}?tab=${k}`} aria-current={tab === k ? "page" : undefined}>
            {l}
          </Link>
        ))}
      </nav>

      {tab === "manage" && (
        <>
          <section className="panel">
            <h2>Summary</h2>
            <dl className="facts">
              <dt>Email</dt>
              <dd>
                {rec.email} {rec.emailConfirmedAt ? <span className="badge v">confirmed</span> : <span className="badge u">not confirmed</span>}
              </dd>
              <dt>Phone</dt>
              <dd>{rec.phone}</dd>
              <dt>Listing paid until</dt>
              <dd>{rec.listingPaidUntil ? formatStamp(rec.listingPaidUntil) : "Not paid"}</dd>
              <dt>Profile views</dt>
              <dd>
                {overview.profile_views} ({overview.profile_views_30d} in 30 days)
              </dd>
              <dt>Missing to go live</dt>
              <dd>{overview.missing.length ? overview.missing.map((m) => missingLabel(m, labels).label).join("; ") : "Nothing"}</dd>
            </dl>
          </section>
          {rec.createdByAdmin && !rec.emailConfirmedAt && (
            <section className="panel stack">
              <div className="alert warn">
                <strong>Invited, not yet accepted.</strong> Registered by the admin
                {rec.invitedAt ? "; the last invite link was sent " + formatStamp(rec.invitedAt) : ""}. Invite links expire after a while.
              </div>
              <ResendInvite vendorId={rec.id} />
            </section>
          )}
          <LoyaltySwitch on={rec.loyaltyPartner} vendorId={rec.id} eligible={type.categoryKey !== "vendor_support"} />
          <AccountFields
            v={{
              id: rec.id,
              displayName: rec.displayName,
              username: rec.username,
              email: rec.email,
              phone: rec.phone,
              suspended: rec.suspended,
              emailConfirmed: !!rec.emailConfirmedAt,
              vendorTypeId: rec.vendorTypeId,
              paidUntilDate: rec.listingPaidUntil ? colomboDate(rec.listingPaidUntil) : "",
            }}
          />
          <VendorActions
            catalog={catalog}
            planAmount={plan.amountLkr}
            v={{
              id: rec.id,
              displayName: rec.displayName,
              username: rec.username,
              email: rec.email,
              phone: rec.phone,
              suspended: rec.suspended,
              emailConfirmed: !!rec.emailConfirmedAt,
              vendorTypeId: rec.vendorTypeId,
              paidUntilDate: rec.listingPaidUntil ? colomboDate(rec.listingPaidUntil) : "",
            }}
          />
        </>
      )}

      {tab === "profile" && (
        <section className="panel">
          <ProfileForm catalog={catalog} initial={toProfileValues(rec)} vendorId={rec.id} />
        </section>
      )}

      {tab === "photos" && <PhotosManager profileImageId={rec.profileImageId} portfolio={rec.portfolio} vendorId={rec.id} />}

      {tab === "availability" && <AvailabilityTabs vendorId={rec.id} requestHref="/admin/requests" />}

      {tab === "requests" && <VendorRequests vendorId={rec.id} />}

      {tab === "payments" && <VendorPayments vendorId={rec.id} />}
    </div>
  );
}

async function VendorRequests({ vendorId }: { vendorId: string }) {
  const sb = await createClient();
  const { data } = await sb
    .from("booking_requests")
    .select("id, ref_no, customer_name, occasion, event_type, starts_at, ends_at, created_at, status, tier, discount_pct, discount_source, no_discount_reason, returning_count")
    .eq("vendor_id", vendorId)
    .order("created_at", { ascending: false })
    .limit(200);
  return <RequestsTable rows={data ?? []} hrefBase="/admin/requests" />;
}

async function VendorPayments({ vendorId }: { vendorId: string }) {
  const sb = await createClient();
  const { data } = await sb.from("payments").select("*").eq("vendor_id", vendorId).order("created_at", { ascending: false });
  return <PaymentsTable rows={data ?? []} />;
}
