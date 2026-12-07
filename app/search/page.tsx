import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { Suspense } from "react";
import FilterToggle from "@/components/FilterToggle";
import FlashBanner from "@/components/flash/FlashBanner";
import ProviderCard from "@/components/ProviderCard";
import SearchFilters from "@/components/SearchFilters";
import { getCatalog } from "@/lib/catalog";
import { categoryByKey, CATEGORY, focusAreas } from "@/lib/catalog-types";
import { evUrl } from "@/lib/env";
import { getLiveFlash } from "@/lib/flash";
import { focusOf } from "@/lib/focus";
import { PAGE_SIZE, searchProviders } from "@/lib/search";
import { caller, partner } from "@/lib/partner";
import { buildSearch, filterCount, parseSearch, usedFilters, type SearchState } from "@/lib/search-params";
import { formatDate } from "@/lib/time";

export const metadata: Metadata = {
  title: "Find a provider",
  description: "Search Event Prep providers in Sri Lanka by focus area, location, specialty and the date you want to start.",
};

export default function SearchPage(props: PageProps<"/search">) {
  return (
    <Suspense fallback={<SearchSkeleton />}>
      <Results {...props} />
    </Suspense>
  );
}

async function Results({ searchParams }: PageProps<"/search">) {
  const state = parseSearch(await searchParams);
  const catalog = await getCatalog();
  const { type, rows, total, timed } = await searchProviders(catalog, state);
  if (!type) state.type = "";
  const flashLive = (await getLiveFlash()).some((o) => o.groups.includes(CATEGORY));

  // counted in the eventvendors.lk admin's analytics, with that site's searches
  const who = await caller();
  const categoryId = categoryByKey(catalog, CATEGORY)?.id;
  if (categoryId) after(() => partner("event", { type: "search", categoryId, filters: usedFilters(state), resultCount: total }, who).catch((e) => console.error("search event", e)));

  // the provider's profile opens on the same date and location
  const carry = new URLSearchParams();
  if (state.date) {
    carry.set("date", state.date);
    if (timed) {
      carry.set("start", state.start);
      carry.set("end", state.end);
    }
  }
  if (state.loc && state.loc !== "online") carry.set("loc", state.loc);
  const carryQs = carry.size ? "?" + carry.toString() : "";
  const pageHref = (p: number) => `/search?${buildSearch({ ...state, page: p })}`;
  const pages = Math.ceil(total / PAGE_SIZE);

  return (
    <>
      <div className="pg-head">
        <div className="wrap">
          <div className="crumbs">
            <Link href="/">Home</Link> / Find a provider
          </div>
          <h1>{type ? type.name : "Find a provider"}</h1>
          <p className="muted">{type ? focusOf(type.key).blurb : "Body, mind, skin, hair and smile: every Event Prep provider, on both websites."}</p>
          <nav className="tabs" aria-label="Focus area">
            <Link href={`/search?${buildSearch({ ...state, type: "", attrs: {}, gender: "", page: 1 })}`} aria-current={!type ? "page" : undefined}>
              All
            </Link>
            {focusAreas(catalog).map((t) => (
              <Link key={t.key} href={`/search?${buildSearch({ ...state, type: t.key, attrs: {}, page: 1 })}`} aria-current={type?.key === t.key ? "page" : undefined}>
                {t.name}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      <div className="wrap dir">
        <FilterToggle count={filterCount(state)}>
          <SearchFilters key={buildSearch(state).toString()} catalog={catalog} initial={state} />
        </FilterToggle>

        <section aria-live="polite" aria-label="Results">
          <FlashBanner category={CATEGORY} />
          {(flashLive || state.flash) && (
            <nav className="pill-row" aria-label="Flash offer">
              <Link href={`/search?${buildSearch({ ...state, flash: false, page: 1 })}`} aria-current={!state.flash ? "page" : undefined}>
                All providers
              </Link>
              <Link href={`/search?${buildSearch({ ...state, flash: true, page: 1 })}`} aria-current={state.flash ? "page" : undefined}>
                Flash offer providers
              </Link>
            </nav>
          )}
          <div className="res-top">
            <p className="res-count">
              {total === 1 ? "1 provider" : `${total} providers`}
              {state.date && (
                <span className="muted small" style={{ fontWeight: 500 }}>
                  {" "}
                  free on {formatDate(state.date)}
                  {timed ? `, ${state.start} to ${state.end}` : " (all day)"}
                </span>
              )}
            </p>
            <span className="muted small">Verified first, then the most complete profiles</span>
          </div>

          <div className="grid">{rows.length === 0 ? <EmptyState state={state} /> : rows.map((r) => <ProviderCard key={r.id} row={r} query={carryQs} />)}</div>

          {pages > 1 && (
            <nav className="pager" aria-label="Pages">
              {state.page > 1 ? (
                <Link className="btn ghost sm" href={pageHref(state.page - 1)}>
                  Previous
                </Link>
              ) : (
                <span />
              )}
              <span className="muted small">
                Page {state.page} of {pages}
              </span>
              {state.page < pages ? (
                <Link className="btn ghost sm" href={pageHref(state.page + 1)}>
                  Next
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}

          <p className="ev-note">
            Every provider here is also listed in Event Prep on eventvendors.lk. Are you a provider? <a href={evUrl("/join", "?category=event_prep")}>List your service</a>.
          </p>
        </section>
      </div>
    </>
  );
}

function EmptyState({ state }: { state: SearchState }) {
  const hasFilters = filterCount(state) > 0;
  return (
    <div className="empty">
      <strong>{hasFilters ? "No providers match these filters yet." : state.type ? "No providers in this focus area yet." : "No providers listed yet."}</strong>
      <span>{hasFilters ? "Try another date, a nearby town or Online." : "Providers are joining now. Try another focus area."}</span>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
        {state.date && (
          <Link className="btn primary sm" href={`/search?${buildSearch({ ...state, date: "", start: "", end: "", page: 1 })}`}>
            Remove the date
          </Link>
        )}
        {state.loc && (
          <Link className="btn ghost sm" href={`/search?${buildSearch({ ...state, loc: "", page: 1 })}`}>
            Any location
          </Link>
        )}
        {!hasFilters && (
          <a className="btn ghost sm" href={evUrl("/join", "?category=event_prep")}>
            List your service
          </a>
        )}
      </div>
    </div>
  );
}

function SearchSkeleton() {
  return (
    <>
      <div className="pg-head">
        <div className="wrap" style={{ paddingBottom: 24 }}>
          <div className="sk" style={{ height: 18, width: 160 }} />
          <div className="sk" style={{ height: 44, width: "min(420px, 100%)" }} />
        </div>
      </div>
      <div className="wrap dir" aria-busy="true" aria-label="Loading providers">
        <div className="sk side-sk" />
        <div className="grid">
          {Array.from({ length: 6 }, (_, i) => (
            <div className="sk card-sk" key={i} />
          ))}
        </div>
      </div>
    </>
  );
}
