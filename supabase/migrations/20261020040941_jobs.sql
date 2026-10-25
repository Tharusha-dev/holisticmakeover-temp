-- Scheduled jobs and storage.
-- Email retries and listing expiry reminders need the app server (Resend), so they run from
-- Vercel Cron (vercel.json -> /api/cron/*). Database-only housekeeping runs here with pg_cron.

create extension if not exists pg_cron;

select cron.schedule(
  'signup-drafts-cleanup',
  '17 3 * * *',
  $$ delete from public.signup_drafts where expires_at < now() $$
);

-- Fallback image store used when Cloudflare Images is not configured (development).
-- Uploads go through one-time signed URLs that the server issues per vendor folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vendor-images', 'vendor-images', true, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
