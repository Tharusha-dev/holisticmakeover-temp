-- Every schedule runs in Supabase (pg_cron), so the app works on Vercel Hobby, which allows only one
-- Vercel Cron run a day. Database-only jobs run here directly; the two that send email call the
-- app's routes through pg_net with the shared CRON_SECRET:
--
--   app-cron-emails     every 10 minutes      POST <app_url>/api/cron/emails      (email retries)
--   app-cron-reminders  daily 02:30 UTC       POST <app_url>/api/cron/reminders   (08:00 in Sri Lanka:
--                                             booking reminders on day 3, listing expiry reminders)
--
-- The site URL and the secret live in Supabase Vault, never in a migration. Set them once:
--
--   select private.set_app_cron('https://eventvendors.lk', '<the CRON_SECRET set on Vercel>');
--
-- Until they are set, the two jobs do nothing (and say so in cron.job_run_details).

create extension if not exists pg_net with schema extensions;

-- Stores (or replaces) the app URL and the cron secret in Vault. Only the database owner can call it.
create function private.set_app_cron(p_url text, p_secret text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if p_url !~ '^https?://[^/]+' then
    raise exception 'give the site URL, for example https://eventvendors.lk' using errcode = '22023';
  end if;
  if char_length(coalesce(p_secret, '')) < 16 then
    raise exception 'the cron secret must be at least 16 characters' using errcode = '22023';
  end if;

  select s.id into v_id from vault.secrets s where s.name = 'app_url';
  if v_id is null then
    perform vault.create_secret(rtrim(p_url, '/'), 'app_url', 'eventvendors.lk site URL for scheduled jobs');
  else
    perform vault.update_secret(v_id, rtrim(p_url, '/'));
  end if;

  select s.id into v_id from vault.secrets s where s.name = 'cron_secret';
  if v_id is null then
    perform vault.create_secret(p_secret, 'cron_secret', 'CRON_SECRET sent to /api/cron/*');
  else
    perform vault.update_secret(v_id, p_secret);
  end if;
end
$$;

-- Calls one of the app's cron routes. Returns the pg_net request id (the response lands in
-- net._http_response), or null when the URL or secret is not set yet.
create function private.call_app_cron(p_path text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_url text := (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'app_url');
  v_secret text := (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'cron_secret');
begin
  if v_url is null or v_secret is null then
    raise notice 'app cron %: app_url / cron_secret are not set; run private.set_app_cron(url, secret)', p_path;
    return null;
  end if;
  return net.http_post(
    url := v_url || p_path,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret, 'Content-Type', 'application/json'),
    -- the reminders run can take a while; keep the request open long enough for it to finish
    timeout_milliseconds := 120000
  );
end
$$;

revoke all on function private.set_app_cron(text, text) from public, anon, authenticated, service_role;
revoke all on function private.call_app_cron(text) from public, anon, authenticated, service_role;

select cron.schedule('app-cron-emails', '*/10 * * * *', $$ select private.call_app_cron('/api/cron/emails') $$);
select cron.schedule('app-cron-reminders', '30 2 * * *', $$ select private.call_app_cron('/api/cron/reminders') $$);

-- pg_cron's own run history grows forever; keep two weeks of it
select cron.schedule('cron-history-cleanup', '41 3 * * *', $$ delete from cron.job_run_details where end_time < now() - interval '14 days' $$);
