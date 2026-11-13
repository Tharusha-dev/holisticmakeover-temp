/** Public configuration (safe in the browser). */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** Cloudflare Images delivery hash; when unset, images come from the Supabase Storage fallback. */
export const CF_IMAGES_HASH = process.env.NEXT_PUBLIC_CF_IMAGES_HASH ?? "";

/** The main site. Vendor profiles, bookings and provider sign-up all live there. */
export const EVENTVENDORS_URL = (process.env.NEXT_PUBLIC_EVENTVENDORS_URL ?? "http://localhost:3001").replace(/\/$/, "");

/** A link into eventvendors.lk, for example evUrl("/v/lotus-yoga", "?date=2026-12-01"). */
export function evUrl(path: string, query = "") {
  return EVENTVENDORS_URL + path + query;
}

/**
 * Where a search result card sends the customer. "{username}" is replaced with the provider's
 * username; the customer's date, time and location are appended as query parameters.
 * Defaults to the provider's profile on eventvendors.lk.
 */
export const PROFILE_URL = process.env.NEXT_PUBLIC_PROFILE_URL || EVENTVENDORS_URL + "/v/{username}";

/** The link for one provider card, for example profileUrl("lotus-yoga", "?date=2026-12-01"). */
export function profileUrl(username: string, query = "") {
  const url = PROFILE_URL.replaceAll("{username}", encodeURIComponent(username));
  if (!query) return url;
  return url + (url.includes("?") ? "&" + query.replace(/^\?/, "") : query);
}
