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
| `CRON_SECRET` | protects `/api/cron/*`; Supabase pg_cron sends it (the same value is stored in Supabase Vault, see Scheduled jobs) |
| `IP_HASH_SALT` | hashing customer IPs |
| `PAYMENT_PROVIDER` | `payhere` sends payments to PayHere; anything else (or unset) records test payments that succeed at once |
| `PAYHERE_MODE` | `live` uses www.payhere.lk; anything else the PayHere sandbox |
| `PAYHERE_NOTIFY_URL` | local development only: a public tunnel to `/api/payhere/notify`, since PayHere cannot call localhost |
| `PAYHERE_MERCHANT_ID`, `PAYHERE_MERCHANT_SECRET` | PayHere checkout and the payment notification. The secret is per approved domain (PayHere › Integrations), so staging and production have different ones |

## Database

Migrations live in `supabase/migrations` and are applied to project `khqlweoqluiunttrnbnw`:

- `schema`: tables from section 11
- `functions`: computed vendor status, `vendor_public`, `vendor_is_free`, `vendor_free_windows`, `search_vendors`, availability merge, `admin_analytics`, guards and audit triggers
- `rls`: row-level security for every table
- `seed`: categories, vendor types, questions and option lists, locations, languages, settings
- `jobs`: pg_cron draft cleanup and the Storage fallback bucket
- `profile_rpcs`: atomic profile save, image reorder, admin type change
- `usernames`: vendor usernames (`/v/<username>`): 3 to 30 lowercase letters, numbers, `.`, `_` or `-`, starting and ending with a letter or number; unique. Chosen at sign-up, changeable from Account (and by the admin)
- `booking_lifecycle` (phase 2): random Booking IDs (`EV-XXXX-XXXX`), the request lifecycle (`pending → confirmed → verified`, or `declined`, `cancelled`, `disputed` for review, `unverified`), the customer's single-use Yes / No link (`booking_tokens`, server only), Event Coordinator and `company_name`
- `member_discounts` (phase 2): Silver / Gold tiers, `private.quote_discount()` (the one discount rule, fixed on the booking by the insert trigger), blackout dates, flash offers, Loyalty Partner, blocked customers, manual tiers, `admin_customers` and `admin_booking_stats()`
- `plans_videos_invites` (phase 2): promotional plan prices, the one-time profile video add-on and `profile_videos`, vendors registered by the admin
- `explicit_grants`: the Data API privileges for `anon`, `authenticated` and `service_role`, spelled out. Newer Supabase stacks no longer grant them by default, so without this a fresh database (local, branch or new project) cannot read anything. New tables and functions must grant what they need

### Member discounts (phase 2)

There are no customer accounts. A customer is their **email and mobile together** (`booking_requests.customer_key`, mobile normalised to +94). Every value below is an admin setting (Admin › Settings: member discounts):

- **Silver** is everyone's tier. **Gold** needs a verified booking with the required type (Venue) plus N other verified bookings (4) with event dates in the window (24 months). A manual tier change by the admin wins.
- **The rule**: no discount for Vendor Support, blocked customers, the vendor's blackout dates, or requests sent before the start date. Otherwise the Silver or Gold % for the vendor's group (Event Services or Event Prep; 0 when Loyalty Partner is off), or the vendor's flash offer % if that is higher. They never add together.
- The discount is saved on the booking when the request is sent; later setting or blackout changes do not alter it.
- "Returning client" is information for the vendor only (earlier verified bookings with the same vendor); it adds no discount.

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

## End-to-end tests (Playwright)

`e2e/` tests every feature as each user: customers (search, profiles, the two-tab booking form, the Yes / No confirmation page), vendors (dashboard, booking requests, blackout dates, flash offers, Loyalty Partner, profile video) and the admin (customers, bookings to review, flash offers, member discount settings, plans and payments, profile videos, Register new vendor, analytics), on desktop and at 360 px.

```bash
pnpm exec playwright install chromium   # once
supabase start                          # a local stack with every migration applied
pnpm test:e2e                           # builds the app, runs it on :3200 against the local stack
pnpm test:e2e --project=admin           # Playwright options pass through
pnpm test:e2e:report                    # the HTML report of the last run

# against the hosted project in .env.local, with real accounts, watching the browser
E2E_SLOWMO=200 pnpm test:e2e:remote --headed
```

The remote run creates real auth accounts (admin, vendors) on `@e2e.eventvendors.test`, real bookings, flash offers and Cloudflare image uploads, and removes all of them (and restores the settings) at the end; while it runs, the "E2E" vendors and the "E2E Live Flash" offer are visible on the site. Audit log rows from the run stay, as the log is append-only.

The suite seeds its own users and data (emails on `@e2e.eventvendors.test`, names starting "E2E"), sets the discount values it needs, and at the end restores the settings and deletes everything it created. `scripts/e2e-local.sh` points the app and the tests at the local stack, so `.env.local` (the hosted project) is never written to. Emails are logged, not sent, and the captcha is off for the run. `E2E_DEV=1` uses `next dev` instead of a production build, `E2E_KEEP_DATA=1` keeps the seeded data for inspection, and `E2E_BASE_URL` tests a server that is already running.

## Supabase dashboard settings (production)

1. **Authentication → URL configuration**: Site URL = `NEXT_PUBLIC_SITE_URL`; add `https://<domain>/auth/confirm` to the redirect URLs.
2. **Authentication → SMTP**: use Resend's SMTP (`smtp.resend.com`, port 465, user `resend`, password = Resend API key). The app sends its own confirmation, reset and email-change emails through the Resend API; SMTP covers anything Supabase sends itself.
3. **Email templates** (only used if Supabase sends them): point links at `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=<signup|recovery|email_change>&next=/dashboard`.
4. Keep **Confirm email** on.

## Cloudflare and Resend

- Cloudflare Images: the app requests the named variants `thumbnail` (320×320 cover), `card` (800×600 cover) and `full` (1600×1600 scale-down), all public and without metadata. They are created on the current account; a new account without them returns `403 ERROR 9425 ... doesn't have variant with this name`.
- Resend: verify the sending domain (SPF, DKIM, DMARC) and set `EMAIL_FROM` to an address on it.

## PayHere

Payments (sign-up, renewal, profile video) go through PayHere's hosted checkout:

1. The pay action creates the order (`pending` rows in `payments` sharing an `order_id`), signs it and posts the browser to PayHere.
2. PayHere calls `POST /api/payhere/notify` server to server. Only this marks the order paid, after checking the signature, merchant, currency and amount; it then extends the listing, books the video and emails the receipt. Repeats are harmless.
3. The customer comes back to `/pay/return?order=…`, which waits for that confirmation and continues (the sign-up's password step, or the account page). `/pay/cancel` closes the order.

Setup: add the domain under PayHere › Integrations (approval takes up to a day), copy that domain's secret into `PAYHERE_MERCHANT_SECRET`, and set `PAYMENT_PROVIDER=payhere`. PayHere rejects a `localhost` notification URL (its page just says "Something went wrong"), so locally set `PAYHERE_NOTIFY_URL` to a public tunnel (for example `cloudflared tunnel --url http://localhost:3000`, plus `/api/payhere/notify`); the sandbox integration for the `localhost` domain covers the checkout itself. Otherwise test on a deployed staging domain; sandbox test cards are listed at support.payhere.lk › Sandbox & Testing. Refunds are made in the PayHere merchant portal, then recorded with Mark refunded on Admin › Plans and payments. A chargeback notification marks the payment refunded and emails the admin list; the listing period is left for the admin to decide.

## Scheduled jobs

Every schedule runs in Supabase with pg_cron (nothing in Vercel, so Vercel Hobby is fine):

| Job | When | What |
|---|---|---|
| `app-cron-emails` | every 10 minutes | calls `POST /api/cron/emails`: retries failed emails (3 retries with back-off) |
| `app-cron-reminders` | daily 02:30 UTC (08:00 Sri Lanka) | calls `POST /api/cron/reminders`: the booking confirmation reminder on day 3, listing expiry reminders 14 days and 1 day before `listing_paid_until` |
| `payments-expire-pending` | hourly | payments still waiting for PayHere after 24 hours are marked failed |
| `bookings-expire-unanswered` | hourly | confirmed bookings whose 14-day link expired unanswered go to Bookings to review |
| `signup-drafts-cleanup`, `tier-checks-cleanup`, `cron-history-cleanup` | daily | delete expired sign-up drafts, old tier checks and pg_cron history older than 14 days |

The two `app-cron-*` jobs call the app through pg_net. Give them the production URL and the `CRON_SECRET` (the same value as on Vercel) once, in the Supabase SQL editor:

```sql
select private.set_app_cron('https://eventvendors.lk', '<CRON_SECRET>');
```

Until then they do nothing. Check them with `select * from cron.job_run_details order by start_time desc limit 20;` and the app's answers with `select id, status_code, content from net._http_response order by created desc limit 20;`.

## Routes

| Area | Routes |
|---|---|
| Public | `/`, `/search/[category]`, `/v/[username]`, `/join`, `/signin`, `/reset-password`, `/auth/confirm` |
| Customer | `/b/confirm/[token]` (Yes, I booked / No, from the email; no login) |
| Vendor | `/dashboard` (overview, `setup`, `profile`, `photos`, `availability` incl. blackout dates, `requests`, `flash`, `account` incl. profile video) |
| Admin | `/admin/login`, `/admin` (dashboard, `vendors`, `vendors/new`, `customers`, `requests`, `reviews`, `flash`, `plans`, `videos`, `drafts`, `emails`, `discounts`, `settings`, `options`, `audit`, `account`), `/admin/payments.csv` |

Payments are a stub behind `lib/payments.ts` (`PaymentProvider`); adding PayHere changes only that step. The profile video add-on is offered once it has a price in Admin › Plans and payments.

The home page background video is switched on in `lib/site-config.ts` (`HERO_VIDEO`) once the clip is in `public/hero/`.
