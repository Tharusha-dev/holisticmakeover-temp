# Live end-to-end suite

The whole app in a real (visible) browser against the **real Supabase project** in `.env.local`, with
**real emails** (Resend → Mailosaur) and **PayHere sandbox** payments. Everything is created through the
UI: vendors sign up and pay, confirm their email from the email, customers book and confirm from the
emailed link, and the admin manages it all. The run ends with a document of results, screenshots and
the emails received.

```bash
scripts/e2e-live.sh                                   # everything (~30–40 min)
scripts/e2e-live.sh e2e-live/09-bookings.spec.ts      # one part (earlier parts must have run in the same run)
LIVE_CRON=1 scripts/e2e-live.sh                       # also the daily reminder job (see below)
LIVE_KEEP_DATA=1 scripts/e2e-live.sh                  # keep the accounts and data to look at
LIVE_HEADLESS=1 / LIVE_SLOWMO=300 / LIVE_CHANNEL=chrome / LIVE_VIDEO=1
scripts/e2e-live-cleanup.sh                           # remove kept or leftover live data
```

Then open `e2e-live/report/index.html` (the document) or `e2e-live/report/html` (Playwright's report
with traces of any failure).

A suite continued over several runs: archive each run's `report/` (`shots`, `index.html`,
`manifest.jsonl`, `results.json`) as `e2e-live/report-runN/` before the next run, then
`node e2e-live/report/build-final.ts` merges them into `e2e-live/report-final/index.html` (each test
from the run where it passed, else its latest real failure), with the findings in
`e2e-live/report/findings.html`.

## Needs

- `.env.local`: Supabase keys, `RESEND_API_KEY` (+ `EMAIL_FROM` on a verified domain), `MAILOSAUR_API_KEY`,
  `MAILOSAUR_SERVER_ID`, `PAYHERE_MERCHANT_ID` / `PAYHERE_MERCHANT_SECRET` (sandbox, domain `localhost`),
  `CRON_SECRET`, Cloudflare Images keys (or uploads go to Supabase Storage).
- `cloudflared` on `PATH` (or `CLOUDFLARED=/path`): PayHere's server sends the payment result through a
  tunnel to the test server (port 3300).
- Port 3300 free, and Node 22 for `pnpm`.

## What it changes on the real project while it runs

- Creates a run admin, three vendors and customers on `live-…-<RUN>@<server>.mailosaur.net`, named `LIVE …`.
- **Pauses the real admin notification addresses** and adds a test inbox, so MentSPIRE gets no test
  emails; resumed at the end. Real bookings made during the run notify the test inbox only.
- Member discounts: starts them if not started, and sets Gold to "1 venue + 1 other" verified booking
  (real customers' tiers follow that rule during the run). Restored at the end.
- Gives the profile video a price (LKR 5,000) if it has none, so it can be bought. Restored at the end.
- Flash offers only ever invite the run's own vendors.
- `LIVE_CRON=1` calls the real daily job, which also sends any reminders genuinely due to real vendors
  and customers at that moment; off by default.

Teardown restores the settings, resumes the notification addresses and deletes everything the run
created (accounts, bookings, payments, images, log rows), unless `LIVE_KEEP_DATA=1`. Mailosaur keeps
the emails. If a run is killed, run it again (setup cleans first) or use `scripts/e2e-live-cleanup.sh`
(settings are only restored by a normal teardown).
