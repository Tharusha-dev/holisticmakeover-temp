# eventvendors.lk

Directory where vendors pay to list, customers search for free and send tentative booking requests, and one admin oversees everything. See `specification.md`.

Next.js 16 (App Router, Cache Components) + Supabase (Auth + Postgres). Images on Cloudflare Images, email through Resend.

## Setup

```bash
pnpm install                 # needs Node 22+
cp .env.example .env.local   # fill in the keys (see below)
pnpm seed:admin              # creates the single admin login from ADMIN_EMAIL / ADMIN_INITIAL_PASSWORD
pnpm dev
```

### Environment

| Variable | Needed for |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | everything |
| `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`) | sign-up, booking inserts, emails, analytics (server only) |
| `NEXT_PUBLIC_SITE_URL` | links in emails |
| `ADMIN_EMAIL`, `ADMIN_INITIAL_PASSWORD` | `pnpm seed:admin`; `ADMIN_EMAIL` is also the fallback booking-notification address |
| `RESEND_API_KEY`, `EMAIL_FROM` | sending email. Without it every email is logged with status `skipped` and printed to the server console (links included) |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_IMAGES_API_TOKEN`, `NEXT_PUBLIC_CF_IMAGES_HASH` | Cloudflare Images. Without them uploads go to the `vendor-images` Supabase Storage bucket |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | captcha on the booking form (skipped when unset) |
| `CRON_SECRET` | protects `/api/cron/*` (Vercel Cron sends it) |
| `IP_HASH_SALT` | hashing customer IPs |

## Database

Migrations live in `supabase/migrations` and are applied to project `khqlweoqluiunttrnbnw`:

- `schema`: tables from section 11
- `functions`: computed vendor status, `vendor_public`, `vendor_is_free`, `vendor_free_windows`, `search_vendors`, availability merge, `admin_analytics`, guards and audit triggers
- `rls`: row-level security for every table
- `seed`: categories, vendor types, questions and option lists, locations, languages, settings
- `jobs`: pg_cron draft cleanup and the Storage fallback bucket
- `profile_rpcs`: atomic profile save, image reorder, admin type change
- `usernames`: vendor usernames (`/v/<username>`): 3 to 30 lowercase letters, numbers, `.`, `_` or `-`, starting and ending with a letter or number; unique. Chosen at sign-up, changeable from Account (and by the admin)

`incomplete`, `live` and `expired` are computed, never stored. Anonymous users can read only the public columns of live vendors. Customer free time is exposed only through `vendor_is_free` and `vendor_free_windows`.

Regenerate types after a schema change:

```bash
supabase gen types typescript --db-url "$DB_URL" --schema public > lib/supabase/database.types.ts
```

## Testing locally

None of the dashboard settings below are needed locally. The app builds its own confirmation, reset and email-change links from `NEXT_PUBLIC_SITE_URL`, and `/auth/confirm` checks them with `verifyOtp`. Supabase never sends mail or redirects.

- Set `NEXT_PUBLIC_SITE_URL=http://localhost:3000`, the two Supabase keys, `ADMIN_EMAIL` and `ADMIN_INITIAL_PASSWORD`, then run `pnpm seed:admin` and `pnpm dev`.
- Leave `RESEND_API_KEY` empty: every email, links included, prints in the `pnpm dev` terminal and shows as `skipped` in the admin Email log. Open the link from the terminal to confirm a sign-up or reset a password.
- Without Cloudflare keys, images go to the `vendor-images` Storage bucket; without Turnstile keys, the captcha is skipped.
- The cron routes need no secret outside production: open `/api/cron/emails` or `/api/cron/reminders` to run them.

## Supabase dashboard settings (production)

1. **Authentication → URL configuration**: Site URL = `NEXT_PUBLIC_SITE_URL`; add `https://<domain>/auth/confirm` to the redirect URLs.
2. **Authentication → SMTP**: use Resend's SMTP (`smtp.resend.com`, port 465, user `resend`, password = Resend API key). The app sends its own confirmation, reset and email-change emails through the Resend API; SMTP covers anything Supabase sends itself.
3. **Email templates** (only used if Supabase sends them): point links at `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=<signup|recovery|email_change>&next=/dashboard`.
4. Keep **Confirm email** on.

## Cloudflare and Resend

- Cloudflare Images: the app requests the named variants `thumbnail` (320×320 cover), `card` (800×600 cover) and `full` (1600×1600 scale-down), all public and without metadata. They are created on the current account; a new account without them returns `403 ERROR 9425 ... doesn't have variant with this name`.
- Resend: verify the sending domain (SPF, DKIM, DMARC) and set `EMAIL_FROM` to an address on it.

## Scheduled jobs

`vercel.json`: `/api/cron/emails` every 10 minutes (retries failed emails 3 times with back-off) and `/api/cron/reminders` daily (expiry reminders 14 days and 1 day before `listing_paid_until`). pg_cron deletes expired sign-up drafts daily.

## Routes

| Area | Routes |
|---|---|
| Public | `/`, `/search/[category]`, `/v/[username]`, `/join`, `/signin`, `/reset-password`, `/auth/confirm` |
| Vendor | `/dashboard` (overview, `setup`, `profile`, `photos`, `availability`, `requests`, `account`) |
| Admin | `/admin/login`, `/admin` (dashboard, `vendors`, `requests`, `drafts`, `emails`, `settings`, `options`, `audit`, `account`) |

Payments are a stub behind `lib/payments.ts` (`PaymentProvider`); adding PayHere changes only that step.
