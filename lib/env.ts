/** Public configuration (safe in the browser). */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** Cloudflare Images delivery hash; when unset, images come from the Supabase Storage fallback. */
export const CF_IMAGES_HASH = process.env.NEXT_PUBLIC_CF_IMAGES_HASH ?? "";

/** Cloudflare Turnstile site key, the same as eventvendors.lk (which checks the answer); unset, the captcha is skipped. */
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

/**
 * The main site. Provider sign-up, sign-in, the provider dashboard, the admin, the customer's
 * confirmation link and the legal pages live there; so do the profiles of every other category.
 */
export const EVENTVENDORS_URL = (process.env.NEXT_PUBLIC_EVENTVENDORS_URL ?? "http://localhost:3001").replace(/\/$/, "");

/** A link into eventvendors.lk, for example evUrl("/join", "?category=event_prep"). */
export function evUrl(path: string, query = "") {
  return EVENTVENDORS_URL + path + query;
}

/** Where "List your service" goes: the sign-up on eventvendors.lk, open at the Event Prep types. */
export const LIST_URL = evUrl("/join", "?category=event_prep");

/** An Event Prep provider's profile on this site: /<username>, with the customer's date and location. */
export function profilePath(username: string, query = "") {
  return "/" + encodeURIComponent(username) + query;
}
