import "server-only";
import { cacheLife } from "next/cache";
import { CATEGORY, type Catalog, typeByKey } from "@/lib/catalog-types";
import type { SearchState } from "@/lib/search-params";
import { createAnonClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";
import { toInstant } from "@/lib/time";

export const PAGE_SIZE = 18;

/**
 * Event Prep providers through the eventvendors.lk search_vendors RPC: only live providers, verified
 * first, then the most complete profiles. With a date, only those free for the chosen time.
 */
export async function searchProviders(catalog: Catalog, state: SearchState) {
  const type = typeByKey(catalog, state.type);
  // only filters that apply to the chosen focus area are sent
  const questions = (type?.questions ?? []).filter((q) => q.filterable);
  const attrs = Object.fromEntries(Object.entries(state.attrs).filter(([k]) => questions.some((q) => q.key === k)));
  const timed = !!(state.start && state.end && state.end > state.start);

  const { data, error } = await createAnonClient().rpc("search_vendors", {
    p_category: CATEGORY,
    p_type: type?.key,
    p_filters: {
      q: state.q || null,
      location: state.loc && state.loc !== "online" ? state.loc : null,
      online: state.loc === "online",
      language: state.lang || null,
      gender: state.gender || null,
      attrs,
    } as Json,
    p_starts_at: state.date ? toInstant(state.date, timed ? state.start : "00:00") : undefined,
    p_ends_at: state.date ? toInstant(state.date, timed ? state.end : "24:00") : undefined,
    p_page: state.page,
    p_page_size: PAGE_SIZE,
  });
  if (error) throw error;
  const rows = data ?? [];
  return { type, rows, total: Number(rows[0]?.total_count ?? 0), timed };
}

/** A few providers for the home page, refreshed every few minutes. */
export async function featuredProviders() {
  "use cache";
  cacheLife("minutes");
  const { data, error } = await createAnonClient().rpc("search_vendors", { p_category: CATEGORY, p_page: 1, p_page_size: 6 });
  if (error) {
    console.error("featured providers", error);
    return [];
  }
  return data ?? [];
}
