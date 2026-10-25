/** Public configuration (safe in the browser). */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** Cloudflare Images delivery hash; when unset, images come from the Supabase Storage fallback. */
export const CF_IMAGES_HASH = process.env.NEXT_PUBLIC_CF_IMAGES_HASH ?? "";

/** Cloudflare Turnstile site key; when unset the captcha is skipped (development). */
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
