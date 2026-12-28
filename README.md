# holisticmakeover.lk

The sister site of eventvendors.lk for **Event Prep** providers (Physical fitness, Mental fitness, Skin care, Hair care, Dental care, Academy, Coach). Their public profiles live here, at `holisticmakeover.lk/<username>`, with search, availability and the booking request form. Provider sign-up ("List your service" opens `/join?category=event_prep` there), sign-in, the provider dashboard, payments, the admin and the customer's confirmation link stay on eventvendors.lk.

Next.js 16 (App Router, Cache Components) reading the eventvendors.lk Supabase project with the publishable key. It has no secret database key: booking requests, free times, discount checks and analytics go to eventvendors.lk's partner API, server to server.

## Setup

```bash
pnpm install                 # needs Node 22+
cp .env.example .env.local   # fill in the keys
pnpm dev                     # http://localhost:3000 (run eventvendors.lk on :3001)
```

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_EVENTVENDORS_URL` | Base URL of eventvendors.lk: the partner API, provider sign-up and sign-in, legal pages and the profiles of other categories. Defaults to `http://localhost:3001` |
| `PARTNER_API_SECRET` | Shared with eventvendors.lk (the same value there). Sent to its `/api/partner/*`; it sends the same to `/api/revalidate` here |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The eventvendors.lk Supabase project |
| `NEXT_PUBLIC_CF_IMAGES_HASH` | Cloudflare Images delivery hash for photos (same as eventvendors.lk) |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | The booking form's captcha, the same site key as eventvendors.lk (which checks the answer). Add this domain to the widget's hostnames in Cloudflare. Unset, the captcha is skipped |

## How it works

- `/`: hero search, focus areas, a few providers, plan-ahead timeline, provider pitch (links to `/join?category=event_prep` on eventvendors.lk).
- `/search`: the same filters as eventvendors.lk's `/search/event_prep` (name or keyword, focus area, date and time, the province, district or town picker, the focus area's questions, language, provider preference, customer discounts, flash offers), through the `search_vendors` RPC with `p_category = 'event_prep'`. Cards open `/<username>` here, carrying the date, time and place.
- `/<username>`: a live Event Prep provider's profile and the booking request form. A username in another category redirects to its profile on eventvendors.lk; one that is not live is not found here (the provider previews it on eventvendors.lk).
- `app/actions/public.ts`: the booking form's server actions, with the same names as on eventvendors.lk; each one calls eventvendors.lk's partner API (`lib/partner.ts`) with the visitor's IP and analytics session (`hm_sid`, set by `proxy.ts`), so rate limits, emails and the admin's analytics are the same as there.
- `app/api/revalidate`: eventvendors.lk calls it when a provider changes, so the cached profile refreshes at once (it also expires on its own within minutes).
- Focus areas are the Event Prep vendor types from the database; their icons and blurbs are in `lib/focus.ts`. The option lists are cached for hours (`lib/catalog.ts`), home page providers for minutes.

### Shared with eventvendors.lk

These are copies of the eventvendors.lk files of the same name; when one changes there, copy it here:

- `components/profile/` (BookingPanel, DatePicker, DayTimePicker, Gallery, ViewTracker), `components/ui/` (PlaceSearch, LocationPicker, Turnstile, form), `components/flash/`.
  BookingPanel has four strings changed to name this site.
- `lib/` time, windows, locations, discount-labels, youtube, validation, flash, and content (with the site name changed). `lib/catalog-types.ts` and `lib/catalog.ts` follow eventvendors.lk's without the price plans.
- `app/ev.css`: the rules for those components from eventvendors.lk's `app/globals.css` and `app/app.css`, with its colour tokens mapped onto this palette.
- `lib/supabase/database.types.ts`: generated in the eventvendors.lk repository, which owns the schema and migrations.

The end-to-end tests for this site run from the eventvendors.lk repository: `E2E_HOLISTIC_DIR=<this folder> pnpm test:e2e --project=holistic` there builds both sites and tests the profile, search, a booking request sent from here and the redirects.

## Brand and copy (December 2026)

- Colours, the Poppins typeface and the logo follow the MentSpire playbook (3 December 2026). The tokens are at the top of `app/globals.css`; the logo files are in `public/brand`.
- Company and contact details are in `lib/company.ts`.
- Prices and customer discounts are never written into the pages. `lib/facts.ts` reads the Event Prep plan, the profile video plan and the `site_facts()` function from the eventvendors.lk database; the discount sections stay hidden while the discounts are 0.
- The hero clip (`public/video/home-bg.*`) is "Peaceful yoga session in the park" from coverr.co (free licence, commercial use allowed, no attribution needed). Replace the three files to change it.
