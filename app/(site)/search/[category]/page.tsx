import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { Suspense } from "react";
import FlashBanner from "@/components/flash/FlashBanner";
import SearchForm from "@/components/search/SearchForm";
import FilterToggle from "@/components/search/FilterToggle";
import { initials, VerifiedBadge } from "@/components/ui/badges";
import { getCatalog } from "@/lib/catalog";
import { categoryByKey, isCategoryKey, typeByKey, typesIn } from "@/lib/catalog-types";
import { CATEGORY_SLUG_HELP } from "@/lib/content";
import { pct } from "@/lib/discount-labels";
import { getLiveFlash } from "@/lib/flash";
import { imageUrl } from "@/lib/image-url";
import { analyticsSessionId, logEvent } from "@/lib/request";
import { buildSearch, parseSearch, usedFilters, type SearchState } from "@/lib/search-params";
import { createAnonClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";
import { formatDate, toInstant } from "@/lib/time";
import { SkSearchPage } from "@/components/ui/Skeleton";

const PAGE_SIZE = 20;

export async function generateMetadata({ params }: PageProps<"/search/[category]">): Promise<Metadata> {
  const { category } = await params;
  const names: Record<string, string> = { event_services: "Event Services", event_prep: "Event Prep", vendor_support: "Academies and coaches" };
  return { title: `${names[category] ?? "Search"} | eventvendors.lk` };
}

export default function SearchPage(props: PageProps<"/search/[category]">) {
  return (
    <div className="wrap page">
      <Suspense fallback={<SkSearchPage />}>
        <Results {...props} />
      </Suspense>
    </div>
  );
}

async function Results({ params, searchParams }: PageProps<"/search/[category]">) {
  const { category } = await params;
  if (!isCategoryKey(category)) notFound();
  const state = parseSearch(await searchParams);
  const catalog = await getCatalog();
  const cat = categoryByKey(catalog, category)!;
  const type = typeByKey(catalog, state.type);
  if (state.type && type?.categoryKey !== category) state.type = "";

  // only filters that apply to the chosen type are sent
  const questions = (type?.questions ?? []).filter((q) => q.filterable);
  const attrs = Object.fromEntries(Object.entries(state.attrs).filter(([k]) => questions.some((q) => q.key === k)));
  const withDate = !!state.date && type?.key !== "academy";
  const startsAt = withDate ? toInstant(state.date, state.start || "00:00") : null;
  const endsAt = withDate ? toInstant(state.date, state.start && state.end ? state.end : "24:00") : null;

  const filters = {
    q: state.q || null,
    location: state.loc && state.loc !== "online" ? state.loc : null,
    online: state.loc === "online",
    language: state.lang || null,
    gender: state.gender || null,
    verified_only: state.verified,
    flash: state.flash,
    discount: state.discount,
    attrs,
  };
  const flashLive = (await getLiveFlash()).some((o) => o.groups.includes(category));

  const { data, error } = await createAnonClient().rpc("search_vendors", {
    p_category: category,
    p_type: type?.key ?? undefined,
    p_filters: filters as unknown as Json,
    p_starts_at: startsAt ?? undefined,
    p_ends_at: endsAt ?? undefined,
    p_page: state.page,
    p_page_size: PAGE_SIZE,
  });
  if (error) throw error;
  const rows = data ?? [];
  const total = rows[0]?.total_count ?? 0;

  const sessionId = await analyticsSessionId();
  after(() => logEvent({ type: "search", sessionId, categoryId: cat.id, filters: usedFilters(state), resultCount: total }));

  const carry = new URLSearchParams();
  if (withDate) {
    carry.set("date", state.date);
    if (state.start && state.end) {
      carry.set("start", state.start);
      carry.set("end", state.end);
    }
  }
  if (state.loc && state.loc !== "online") carry.set("loc", state.loc);
  const carryQs = carry.toString() ? "?" + carry.toString() : "";
  const pageHref = (p: number) => `/search/${category}?${buildSearch({ ...state, page: p })}`;
  const activeCount = Object.keys(usedFilters(state)).length - (state.type ? 1 : 0);

  return (
    <>
      <div className="pg-head">
        <div className="crumbs">
          <Link href="/">Home</Link> / {cat.name}
        </div>
        <h1>{type ? type.plural : cat.name}</h1>
        <p>{CATEGORY_SLUG_HELP[category]}</p>
      </div>

      <nav className="search-top" aria-label="Vendor type">
        <Link href={`/search/${category}`} aria-current={!type ? "page" : undefined}>
          All
        </Link>
        {typesIn(catalog, category).map((t) => (
          <Link key={t.key} href={`/search/${category}?${buildSearch({ ...state, type: t.key, attrs: {}, page: 1 })}`} aria-current={type?.key === t.key ? "page" : undefined}>
            {t.plural}
          </Link>
        ))}
      </nav>

      <div className="dir-layout">
        <FilterToggle count={activeCount}>
          <aside className="filters" aria-label="Filters">
            <div className="f-head">
              <h3>Filters</h3>
              <Link className="f-clear" href={`/search/${category}${type ? "?type=" + type.key : ""}`}>
                Clear all
              </Link>
            </div>
            <SearchForm key={buildSearch(state).toString()} catalog={catalog} category={category} initial={state} variant="sidebar" />
          </aside>
        </FilterToggle>

        <section aria-live="polite">
          <FlashBanner category={category} />
          {(flashLive || state.flash) && (
            <nav className="pill-row" aria-label="Flash offer">
              <Link href={`/search/${category}?${buildSearch({ ...state, flash: false, page: 1 })}`} aria-current={!state.flash ? "page" : undefined}>
                All vendors
              </Link>
              <Link href={`/search/${category}?${buildSearch({ ...state, flash: true, page: 1 })}`} aria-current={state.flash ? "page" : undefined}>
                Flash offer vendors
              </Link>
            </nav>
          )}
          <div className="res-top">
            <div className="res-count">
              {total === 1 ? "1 result" : `${total} results`}
              {withDate && (
                <span className="muted small" style={{ fontWeight: 500 }}>
                  {" "}
                  free on {formatDate(state.date)}
                  {state.start && state.end ? `, ${state.start} to ${state.end}` : " (all day)"}
                </span>
              )}
            </div>
            <span className="muted small">Verified first, then most complete profiles</span>
          </div>

          {rows.length === 0 ? (
            <EmptyState state={state} category={category} />
          ) : (
            <div className="res-grid">
              {rows.map((r) => (
                <ResultCard key={r.id} row={r} href={`/v/${r.username}${carryQs}`} />
              ))}
            </div>
          )}

          {total > PAGE_SIZE && (
            <nav className="pager" aria-label="Pages">
              {state.page > 1 ? (
                <Link className="btn-s btn-sm" href={pageHref(state.page - 1)}>
                  Previous
                </Link>
              ) : (
                <span />
              )}
              <span className="muted small">
                Page {state.page} of {Math.ceil(total / PAGE_SIZE)}
              </span>
              {state.page * PAGE_SIZE < total ? (
                <Link className="btn-s btn-sm" href={pageHref(state.page + 1)}>
                  Next
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </section>
      </div>
    </>
  );
}

type Row = {
  id: string;
  username: string;
  display_name: string;
  type_name: string;
  verified: boolean;
  profile_image_id: string | null;
  locations: string[];
  languages: string[];
  highlights: string[];
  flash_pct: number | null;
};

function ResultCard({ row, href }: { row: Row; href: string }) {
  const img = imageUrl(row.profile_image_id, "thumbnail");
  return (
    <Link className="card" href={href}>
      {row.flash_pct != null && <span className="badge f-flash flash-tag">Flash offer: {pct(Number(row.flash_pct))} off</span>}
      <div className="card-top" style={row.flash_pct != null ? { marginTop: 22 } : undefined}>
        <div className="avatar">
          {img ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={img} alt="" width={64} height={64} loading="lazy" />
          ) : (
            initials(row.display_name)
          )}
        </div>
        <div style={{ minWidth: 0 }}>
          <h3>{row.display_name}</h3>
          <div className="ptype">{row.type_name}</div>
        </div>
      </div>
      {row.highlights.length > 0 && (
        <div className="tags">
          {row.highlights.map((h) => (
            <span className="tag-s" key={h}>
              {h}
            </span>
          ))}
        </div>
      )}
      <div className="c-meta">
        {row.locations.length > 0 && (
          <span>
            <b>Serves:</b> {row.locations.join(", ")}
          </span>
        )}
        {row.languages.length > 0 && (
          <span>
            <b>Languages:</b> {row.languages.join(", ")}
          </span>
        )}
      </div>
      <div className="card-foot">
        <VerifiedBadge verified={row.verified} />
        <span className="view">View profile</span>
      </div>
    </Link>
  );
}

function EmptyState({ state, category }: { state: SearchState; category: string }) {
  const withoutDate = buildSearch({ ...state, date: "", start: "", end: "", page: 1 }).toString();
  const withoutLoc = buildSearch({ ...state, loc: "", page: 1 }).toString();
  return (
    <div className="empty">
      <p style={{ margin: 0, fontWeight: 700, color: "var(--ink)" }}>No vendors match these filters yet.</p>
      <p style={{ margin: "6px 0 0" }}>Try removing the date, or widening the location.</p>
      <div className="inline" style={{ justifyContent: "center", marginTop: 12 }}>
        {state.date && (
          <Link className="btn-p btn-sm" href={`/search/${category}?${withoutDate}`}>
            Remove the date
          </Link>
        )}
        {state.loc && (
          <Link className="btn-s btn-sm" href={`/search/${category}?${withoutLoc}`}>
            Any location
          </Link>
        )}
      </div>
    </div>
  );
}
