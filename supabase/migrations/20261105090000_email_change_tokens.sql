-- Email changes with "secure email change" need two confirmations: one link to the current address
-- and one to the new address. The app sends both through its own emails, from links made with
-- auth.admin.generateLink. That call's hashed_token for the NEW address does not match the token
-- Supabase stores for it, so that link always failed ("otp_expired") and an email change could
-- never complete. The stored tokens do work as token_hash: once both are set, the app reads them
-- here and builds both links from the same pair.
--
-- Service role only: these tokens let whoever holds them change the account's email.

create function public.email_change_tokens(p_user uuid)
returns table (current_token text, new_token text, new_email text)
language sql stable security definer set search_path = '' as $$
  select nullif(u.email_change_token_current, ''), nullif(u.email_change_token_new, ''), nullif(u.email_change, '')
  from auth.users u
  where u.id = p_user
$$;

revoke all on function public.email_change_tokens(uuid) from public, anon, authenticated;
grant execute on function public.email_change_tokens(uuid) to service_role;
