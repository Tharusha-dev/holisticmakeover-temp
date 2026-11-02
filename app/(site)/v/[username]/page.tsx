import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import BookingPanel from "@/components/profile/BookingPanel";
import Gallery from "@/components/profile/Gallery";
import ViewTracker from "@/components/profile/ViewTracker";
import { Notice } from "@/components/site/sections";
import { initials, StatusBadge, VerifiedBadge } from "@/components/ui/badges";
import { getSessionUser } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog";
import { categoryByKey, optionsUnder, typeById, type Catalog } from "@/lib/catalog-types";
import { COORDINATOR, eventTypesFor, LINK_FIELDS, noticeFor } from "@/lib/content";
import { imageUrl } from "@/lib/image-url";
import { createAnonClient, createClient } from "@/lib/supabase/server";
import { pct } from "@/lib/discount-labels";
import { formatDate } from "@/lib/time";
import { getOverview, getPublicProfile, getVendorRecord, type ProfileData } from "@/lib/vendors";
import { SkProfilePage } from "@/components/ui/Skeleton";

export async function generateMetadata({ params }: PageProps<"/v/[username]">): Promise<Metadata> {
  const { username } = await params;
  const p = await getPublicProfile(username);
  if (!p) return { title: "Vendor | eventvendors.lk" };
  return {
    title: `${p.displayName}, ${p.typeName} | eventvendors.lk`,
    description: p.bio.slice(0, 160),
    openGraph: { images: p.profileImageId ? [imageUrl(p.profileImageId, "card")!] : undefined },
  };
}

export default function VendorPage(props: PageProps<"/v/[username]">) {
  return (
    <Suspense fallback={<SkProfilePage />}>
      <Profile {...props} />
    </Suspense>
  );
}

/** A live vendor's profile, or (for the vendor themselves and the admin) a preview of one that is not live yet. */
async function Profile({ params, searchParams }: PageProps<"/v/[username]">) {
  const { username } = await params;
  const sp = await searchParams;
  const catalog = await getCatalog();

  let profile: ProfileData | null = await getPublicProfile(username);
  let previewStatus: string | null = null;
  if (!profile) {
    const user = await getSessionUser();
    if (!user) notFound();
    const sb = await createClient();
    const rec = await getVendorRecord(sb, { username });
    if (!rec || (rec.id !== user.id && !user.isAdmin)) notFound();
    profile = rec;
    previewStatus = (await getOverview(sb, rec.id)).status;
  }

  const type = typeById(catalog, profile.vendorTypeId)!;
  const cat = categoryByKey(catalog, profile.categoryKey)!;
  const pic = imageUrl(profile.profileImageId, "card");
  const prefill = {
    date: typeof sp.date === "string" ? sp.date : "",
    start: typeof sp.start === "string" ? sp.start : "",
    end: typeof sp.end === "string" ? sp.end : "",
    loc: typeof sp.loc === "string" ? sp.loc : "",
  };

  const anon = createAnonClient();
  const [{ data: blackouts }, { data: flashPct }] = await Promise.all([
    anon.rpc("vendor_blackout_dates", { p_vendor: profile.id }),
    anon.rpc("vendor_flash_pct", { p_vendor: profile.id }),
  ]);
  const discounts = profile.loyaltyPartner && (cat.key === "event_services" || cat.key === "event_prep");

  return (
    <>
      {previewStatus && (
        <div className="preview-bar" data-notranslate>
          <div className="wrap row-between">
            <span>
              Preview: this is how customers will see your profile. Status: <StatusBadge status={previewStatus} />
            </span>
            <Link href="/dashboard" className="btn-g">
              Back to dashboard
            </Link>
          </div>
        </div>
      )}
      {!previewStatus && <ViewTracker vendorId={profile.id} categoryId={cat.id} />}

      <div className="wrap page">
        <div className="pg-head">
          <div className="crumbs">
            <Link href="/">Home</Link> / <Link href={`/search/${cat.key}`}>{cat.name}</Link> /{" "}
            <Link href={`/search/${cat.key}?type=${type.key}`}>{type.plural}</Link>
          </div>
        </div>

        <section className="prof-hero">
          <div className="prof-pic">
            {pic ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={pic} alt={profile.displayName} width={148} height={148} />
            ) : (
              initials(profile.displayName)
            )}
          </div>
          <div>
            <h1>{profile.displayName}</h1>
            {profile.companyName && type.key === COORDINATOR && <div className="ptype">{profile.companyName}</div>}
            <div className="ptype">
              <span className="muted">@{profile.username}</span> · {type.name}
            </div>
            <div className="inline" style={{ marginTop: 10 }}>
              <VerifiedBadge verified={profile.verified} />
              {flashPct != null && <span className="badge f-flash">Flash offer: {pct(Number(flashPct))} off</span>}
              {discounts && <span className="badge t-gold">Member discounts</span>}
            </div>
          </div>
        </section>

        <div className="prof-grid">
          <div className="stack">
            {profile.bio && (
              <section className="panel">
                <h2>About</h2>
                <p className="bio">{profile.bio}</p>
              </section>
            )}

            <section className="panel">
              <h2>Details</h2>
              <Facts profile={profile} catalog={catalog} />
            </section>

            {profile.portfolio.length > 0 && (
              <section className="panel">
                <h2>Portfolio</h2>
                <Gallery
                  name={profile.displayName}
                  images={profile.portfolio.map((p) => ({ thumb: imageUrl(p.cfImageId, "card")!, full: imageUrl(p.cfImageId, "full")! }))}
                />
              </section>
            )}

            {Object.keys(profile.links).length > 0 && (
              <section className="panel">
                <h2>Links</h2>
                <div className="links-list">
                  {LINK_FIELDS.filter(([k]) => profile.links[k]).map(([k, label]) => (
                    <a key={k} href={profile.links[k]} target="_blank" rel="noopener nofollow ugc">
                      {label} ↗
                    </a>
                  ))}
                </div>
              </section>
            )}
          </div>

          <aside>
            <BookingPanel
              vendorId={profile.id}
              vendorName={profile.displayName}
              categoryId={cat.id}
              disabled={!!previewStatus}
              eventTypes={eventTypesFor(cat.key)}
              locations={catalog.locations.filter((l) => !l.hidden && (!l.isOnline || cat.allowsOnline))}
              prefill={prefill}
              blackouts={blackouts ?? []}
            />
            {!!blackouts?.length && (
              <section className="panel">
                <h2>Discount blackout dates</h2>
                <p className="small muted mt0">Member and flash discounts do not apply on these dates. You can still request a booking.</p>
                <ul className="bo-list">
                  {blackouts.map((b) => (
                    <li key={b.start_date}>
                      {b.start_date === b.end_date ? formatDate(b.start_date) : formatDate(b.start_date) + " to " + formatDate(b.end_date)}
                      {b.reason && <span className="muted"> · {b.reason}</span>}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </aside>
        </div>
      </div>

      <Notice id="notice" {...noticeFor(cat.key, type.key)} />
    </>
  );
}

function Facts({ profile, catalog }: { profile: ProfileData; catalog: Catalog }) {
  const type = typeById(catalog, profile.vendorTypeId)!;
  const rows: [string, string][] = [];
  for (const q of type.questions) {
    const chosen = profile.attrs[q.key] ?? [];
    // a dependent answer (Specialties) reads under its parent (Category): "Personal trainer: Strength, Toning"
    const opts = optionsUnder(type, q, profile.attrs).filter((o) => chosen.includes(o.value));
    const heads = [...new Set(opts.map((o) => o.group))];
    const text = heads.map((h) => (h ? `${h}: ` : "") + opts.filter((o) => o.group === h).map((o) => o.label).join(", ")).join("; ");
    if (text) rows.push([q.label, text]);
  }
  if (type.hasGender && profile.gender) rows.push([type.key === "coach" ? "Coach" : "Provider", profile.gender === "female" ? "Female" : "Male"]);
  const locs = catalog.locations.filter((l) => profile.locationIds.includes(l.id)).map((l) => l.name);
  if (locs.length) rows.push(["Locations served", locs.join(", ")]);
  const langs = catalog.languages.filter((l) => profile.languageIds.includes(l.id)).map((l) => l.name);
  if (langs.length) rows.push(["Languages", langs.join(", ")]);
  if (!rows.length) return <p className="muted">No details yet.</p>;
  return (
    <dl className="facts">
      {rows.map(([k, v]) => (
        <div key={k} style={{ display: "contents" }}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
