import "server-only";

/** Server-only secrets. None of these may be prefixed NEXT_PUBLIC_. */
export const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

export const ADMIN_EMAIL = (process.env.ADMIN_EMAIL ?? "").toLowerCase();

export const RESEND_API_KEY = process.env.RESEND_API_KEY ?? "";
export const EMAIL_FROM = process.env.EMAIL_FROM ?? "eventvendors.lk <no-reply@eventvendors.lk>";

export const CF_ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID ?? "";
export const CF_IMAGES_TOKEN = process.env.CLOUDFLARE_IMAGES_API_TOKEN ?? "";

export const TURNSTILE_SECRET_KEY = process.env.TURNSTILE_SECRET_KEY ?? "";

export const CRON_SECRET = process.env.CRON_SECRET ?? "";
export const IP_HASH_SALT = process.env.IP_HASH_SALT ?? "eventvendors.lk";
