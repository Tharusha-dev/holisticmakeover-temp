import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { CheckIcon } from "@/components/icons";
import BookingPanel from "@/components/profile/BookingPanel";
import Gallery from "@/components/profile/Gallery";
import ViewTracker from "@/components/profile/ViewTracker";
import { getCatalog } from "@/lib/catalog";
import { type Catalog, CATEGORY, categoryByKey, optionsUnder, typeById } from "@/lib/catalog-types";
import { eventTypesFor, LINK_FIELDS, noticeFor } from "@/lib/content";
import { pct } from "@/lib/discount-labels";
import { evUrl } from "@/lib/env";
import { focusOf } from "@/lib/focus";
import { imageUrl } from "@/lib/image-url";
import { shortLabel } from "@/lib/locations";
import { getPublicProfile, type ProfileData } from "@/lib/profile";
import { createAnonClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/time";
import { youtubeEmbed } from "@/lib/youtube";

/**
 * An Event Prep provider's profile: holisticmakeover.lk/<username>. The same page as eventvendors.lk's
 * app/(site)/[username]/page.tsx for a provider (without the venue parts), with the booking request
 * form; the request itself goes to eventvendors.lk (app/actions/public.ts). Profiles in other
 * categories live on eventvendors.lk, so those addresses go there.
 */

export async function generateMetadata({ params }: PageProps<"/[username]">): Promise<Metadata> {
  const { username } = await params;
  const p = await getPublicProfile(username);
  if (!p) return { title: "Provider" };
  return {
    title: `${p.displayName}, ${p.typeName}`,
    description: p.bio.slice(0, 160),
    openGraph: { images: p.profileImageId ? [imageUrl(p.profileImageId, "card")!] : undefined },
  };
}

export default function ProviderPage(props: PageProps<"/[username]">) {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <Profile {...props} />
    </Suspense>
  );
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";

async function Profile({ params, searchParams }: PageProps<"/[username]">) {
  const { username } = await params;
  const sp = await searchParams;
  const profile = await getPublicProfile(username);
  // a provider who is not live yet previews their profile on eventvendors.lk, where they are signed in
  if (!profile) notFound();
  if (profile.categoryKey !== CATEGORY) {
    const qs = new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (v === undefined ? [] : [v].flat().map((x) => [k, x] as [string, string])))).toString();
    redirect(evUrl("/" + encodeURIComponent(profile.username), qs ? "?" + qs : ""));
  }

  const catalog = await getCatalog();
  const type = typeById(catalog, profile.vendorTypeId)!;
  const cat = categoryByKey(catalog, profile.categoryKey)!;
  const pic = imageUrl(profile.profileImageId, "card");
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const prefill = { date: one("date"), start: one("start"), end: one("end"), loc: one("loc"), to: "", guests: "", space: "" };

  const anon = createAnonClient();
  const [{ data: blackouts }, { data: flashPct }] = await Promise.all([
    anon.rpc("vendor_blackout_dates", { p_vendor: profile.id }),
    anon.rpc("vendor_flash_pct", { p_vendor: profile.id }),
  ]);
  const notice = noticeFor(cat.key, type.key);

  return (
    <>
      <ViewTracker vendorId={profile.id} categoryId={cat.id} />
      <div className="pg-head">
        <div className="wrap">
          <div className="crumbs">
            <Link href="/">Home</Link> / <Link href={`/search?type=${type.key}`}>{type.name}</Link>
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
              <p className="ptype">
                <span className="muted">@{profile.username}</span> · {type.name}
              </p>
              <p className="muted small">{focusOf(type.key).blurb}</p>
              <div className="inline" style={{ marginTop: 10 }}>
                {profile.verified ? (
                  <span className="pill ok">
                    <CheckIcon />
                    Verified
                  </span>
                ) : (
                  <span className="pill plain">Unverified</span>
                )}
                {flashPct != null && <span className="pill flash">Flash offer: {pct(Number(flashPct))} off</span>}
                {profile.loyaltyPartner && <span className="badge t-gold">Customer discounts</span>}
              </div>
            </div>
          </section>
        </div>
      </div>

      <div className="wrap prof-grid">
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

          {profile.youtubeVideoId && (
            <section className="panel prof-video" aria-labelledby="prof-video-h">
              <h2 id="prof-video-h">Watch {profile.displayName}</h2>
              <div className="yt-frame">
                <iframe
                  src={youtubeEmbed(profile.youtubeVideoId)}
                  title={`${profile.displayName} on YouTube`}
                  loading="lazy"
                  allow="encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                />
              </div>
            </section>
          )}

          {profile.portfolio.length > 0 && (
            <section className="panel">
              <h2>Portfolio</h2>
              <Gallery name={profile.displayName} images={profile.portfolio.map((p) => ({ thumb: imageUrl(p.cfImageId, "card")!, full: imageUrl(p.cfImageId, "full")! }))} />
            </section>
          )}

          {LINK_FIELDS.some(([k]) => profile.links[k]) && (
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
            eventTypes={eventTypesFor(cat.key)}
            locations={catalog.locations.filter((l) => !l.hidden && (!l.isOnline || cat.allowsOnline))}
            prefill={prefill}
            venue={null}
            blackouts={blackouts ?? []}
          />
          {!!blackouts?.length && (
            <section className="panel">
              <h2>Discount blackout dates</h2>
              <p className="small muted mt0">Customer discounts don&apos;t apply on a few peak dates, and flash offers don&apos;t either. You can still send a request.</p>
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

      <section className="band notice-band" id="notice" aria-labelledby="notice-h">
        <div className="wrap">
          <div className="head">
            <p className="eyebrow">Important notice</p>
            <h2 id="notice-h">{notice.title}</h2>
            <p className="lead">{notice.lead}</p>
          </div>
          <div className="notice">
            {notice.items.map(([h, p], i) => (
              <div key={h} className={i === notice.items.length - 1 ? "n-item n-wide" : "n-item"}>
                <h3>{h}</h3>
                <p>{p}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

/** The provider's answers, as on eventvendors.lk: "Category: Personal trainer; Specialties: Strength, Toning". */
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
  const locs = catalog.locations.filter((l) => profile.locationIds.includes(l.id)).map(shortLabel);
  if (locs.length) rows.push(["Locations served", locs.join(", ")]);
  const langs = catalog.languages.filter((l) => profile.languageIds.includes(l.id)).map((l) => l.name);
  if (langs.length) rows.push(["Languages", langs.join(", ")]);
  if (!rows.length) return <p className="muted">No details yet.</p>;
  return (
    <dl className="pfacts">
      {rows.map(([k, v]) => (
        <div key={k} style={{ display: "contents" }}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function ProfileSkeleton() {
  return (
    <>
      <div className="pg-head">
        <div className="wrap" style={{ paddingBottom: 28 }}>
          <div className="sk" style={{ height: 18, width: 160 }} />
          <div style={{ display: "flex", gap: 20, alignItems: "center" }}>
            <div className="sk" style={{ width: 120, height: 120, borderRadius: 24 }} />
            <div className="sk" style={{ height: 44, width: "min(360px, 60%)" }} />
          </div>
        </div>
      </div>
      <div className="wrap prof-grid" aria-busy="true" aria-label="Loading profile">
        <div className="sk" style={{ height: 420 }} />
        <div className="sk" style={{ height: 300 }} />
      </div>
    </>
  );
}
