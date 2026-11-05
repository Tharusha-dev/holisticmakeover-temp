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

/** "payhere" sends payments to PayHere; anything else (development, end-to-end tests) uses the test provider. */
export const PAYMENT_PROVIDER = process.env.PAYMENT_PROVIDER === "payhere" ? "payhere" : "dummy";
/** "live" uses www.payhere.lk; anything else the sandbox. */
export const PAYHERE_MODE = process.env.PAYHERE_MODE === "live" ? "live" : "sandbox";
export const PAYHERE_MERCHANT_ID = process.env.PAYHERE_MERCHANT_ID ?? "";
/** Each approved domain has its own merchant secret (PayHere › Integrations). */
export const PAYHERE_MERCHANT_SECRET = process.env.PAYHERE_MERCHANT_SECRET ?? "";
/** Local development only: a public tunnel URL for the notification route (PayHere cannot reach localhost). */
export const PAYHERE_NOTIFY_URL = process.env.PAYHERE_NOTIFY_URL ?? "";
