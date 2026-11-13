# holisticmakeover.lk

A search-only sister site of eventvendors.lk. It lists the **Event Prep** providers (Physical fitness, Mental fitness, Skin care, Dental care) from the eventvendors.lk database. Clicking a provider opens their profile on eventvendors.lk, where availability, booking requests and provider sign-up live.

Next.js 16 (App Router, Cache Components) reading the eventvendors.lk Supabase project with the publishable key only. No accounts, no writes, no emails, no payments.

## Setup

```bash
pnpm install                 # needs Node 22+
cp .env.example .env.local   # fill in the keys
pnpm dev                     # http://localhost:3000 (run eventvendors.lk on :3001)
```

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_EVENTVENDORS_URL` | Base URL of eventvendors.lk; profile, join and legal links point here. Defaults to `http://localhost:3001` |
| `NEXT_PUBLIC_PROFILE_URL` | Where search result cards link, with a `{username}` placeholder (e.g. `https://eventvendors.lk/v/{username}`). Defaults to `<NEXT_PUBLIC_EVENTVENDORS_URL>/v/{username}` |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The eventvendors.lk Supabase project |
| `NEXT_PUBLIC_CF_IMAGES_HASH` | Cloudflare Images delivery hash for profile pictures (same as eventvendors.lk) |

## How it works

- `/`: hero search, focus areas, a few providers, plan-ahead timeline, provider pitch (links to `/join?category=event_prep` on eventvendors.lk).
- `/search`: every Event Prep filter (focus area, keyword, date and time, location, category and specialties, language, provider preference), through the `search_vendors` RPC with `p_category = 'event_prep'`. Cards link to `NEXT_PUBLIC_PROFILE_URL` (default `<eventvendors>/v/<username>`), carrying `date`, `start`, `end` and `loc`.
- Focus areas are the Event Prep vendor types from the database; their icons and blurbs are in `lib/focus.ts`.
- The option lists are cached for hours (`lib/catalog.ts`), home page providers for minutes.

The database schema, migrations and generated types are owned by the eventvendors.lk repository; `lib/supabase/database.types.ts` is a copy. Regenerate it there and copy it here when the schema changes.
