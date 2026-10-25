-- Phase 2, part 1 (deadline 28 October 2026): random Booking IDs, the two-step confirmation
-- (vendor confirms, customer answers Yes or No by email), Bookings to review, Event Coordinator.

-- ---------------------------------------------------------------------------
-- Booking IDs: EV-XXXX-XXXX, random, without 0/O and 1/I so they cannot be guessed or misread
-- ---------------------------------------------------------------------------

create function private.new_booking_ref() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  b bytea;
  s text;
begin
  loop
    b := extensions.gen_random_bytes(8);
    s := '';
    for i in 0..7 loop
      -- 32 symbols divide 256 evenly, so every symbol is equally likely
      s := s || substr(alphabet, (get_byte(b, i) % 32) + 1, 1);
    end loop;
    s := 'EV-' || left(s, 4) || '-' || right(s, 4);
    exit when not exists (select 1 from public.booking_requests r where r.ref_no = s);
  end loop;
  return s;
end
$$;

create or replace function private.booking_ref() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.ref_no := private.new_booking_ref();
  return new;
end
$$;

update public.booking_requests set ref_no = private.new_booking_ref();
drop sequence public.booking_ref_seq;
alter table public.booking_requests
  add constraint booking_requests_ref_format check (ref_no ~ '^EV-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$');

-- ---------------------------------------------------------------------------
-- Customer identity: the email and the mobile (+94 format) together act as the customer's ID
-- ---------------------------------------------------------------------------

-- 077 123 4567, 94771234567, 0094771234567 and +94 77 123 4567 all become +94771234567.
create function private.normalize_mobile(p text) returns text
language sql immutable set search_path = '' as $$
  select case
    when d ~ '^00\d{9,15}$' then '+' || substr(d, 3)
    when d ~ '^0\d{9}$' then '+94' || substr(d, 2)
    when d ~ '^94\d{9}$' then '+' || d
    when d ~ '^7\d{8}$' then '+94' || d
    when d ~ '^\+\d{9,15}$' then d
    when d ~ '^\d{9,15}$' then '+' || d
    else d
  end
  from (select regexp_replace(coalesce(p, ''), '[\s().-]', '', 'g') as d) x
$$;
grant execute on function private.normalize_mobile(text) to anon, authenticated, service_role;

create function private.customer_key(p_email text, p_phone text) returns text
language sql immutable set search_path = '' as $$
  select lower(btrim(p_email)) || ' ' || private.normalize_mobile(p_phone)
$$;
grant execute on function private.customer_key(text, text) to anon, authenticated, service_role;

alter table public.booking_requests
  add column customer_mobile text generated always as (private.normalize_mobile(customer_phone)) stored,
  add column customer_key text generated always as (private.customer_key(customer_email::text, customer_phone)) stored;
create index booking_requests_mobile_idx on public.booking_requests (customer_mobile);

-- ---------------------------------------------------------------------------
-- Lifecycle
-- ---------------------------------------------------------------------------
-- pending     request sent, waiting for the vendor
-- confirmed   vendor confirmed and entered the standard fee; the customer has the Yes / No link
-- verified    customer tapped Yes (or the admin verified it on review); counts toward Gold
-- declined    vendor declined
-- cancelled   cancelled after confirming; never counts
-- disputed    waiting for the admin: customer tapped No, no reply in 14 days, or shared contact details
-- unverified  the admin decided it was not a real booking

alter table public.booking_requests
  add column status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'verified', 'declined', 'cancelled', 'disputed', 'unverified')),
  add column status_changed_at timestamptz not null default now(),
  -- the vendor type when the request was sent, so a later type change does not rewrite history
  add column vendor_type_id smallint references public.vendor_types (id),
  add column standard_fee_lkr int check (standard_fee_lkr > 0),
  add column booking_value_lkr int check (booking_value_lkr >= 0),
  add column vendor_confirmed_at timestamptz,
  add column customer_response text check (customer_response in ('yes', 'no')),
  add column customer_responded_at timestamptz,
  add column reminder_sent_at timestamptz,
  -- the vendor and the customer share an email or mobile: a Yes goes to review instead of Verified
  add column shared_contact boolean not null default false,
  add column review_reason text check (review_reason in ('customer_no', 'no_reply', 'shared_contact')),
  add column reviewed_by uuid,
  add column reviewed_at timestamptz,
  add column review_note text check (char_length(review_note) <= 500),
  -- the discount fixed when the request was sent (filled in by part 2; zero until then)
  add column tier text not null default 'silver' check (tier in ('silver', 'gold')),
  add column discount_pct numeric(5, 2) not null default 0 check (discount_pct between 0 and 100),
  add column discount_source text not null default 'none' check (discount_source in ('tier', 'flash', 'none')),
  add column no_discount_reason text
    check (no_discount_reason in ('blackout', 'blocked', 'loyalty_off', 'before_start', 'no_group', 'removed')),
  add column returning_count int not null default 0 check (returning_count >= 0);

update public.booking_requests b
   set vendor_type_id = v.vendor_type_id
  from public.vendors v
 where v.id = b.vendor_id;
alter table public.booking_requests alter column vendor_type_id set not null;

create index booking_requests_customer_key_idx on public.booking_requests (customer_key, status);
create index booking_requests_status_idx on public.booking_requests (status, status_changed_at);
create index booking_requests_review_idx on public.booking_requests (created_at) where status = 'disputed';
create index booking_requests_type_idx on public.booking_requests (vendor_type_id);

-- Snapshot the vendor type and flag shared contact details when a request is saved.
create function private.booking_requests_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select v.vendor_type_id,
         lower(v.email::text) = lower(new.customer_email::text)
           or private.normalize_mobile(v.phone) = private.normalize_mobile(new.customer_phone)
    into new.vendor_type_id, new.shared_contact
  from public.vendors v
  where v.id = new.vendor_id;
  new.status := 'pending';
  new.status_changed_at := now();
  return new;
end
$$;
create trigger booking_requests_before_insert before insert on public.booking_requests
  for each row execute function private.booking_requests_before_insert();

create trigger booking_requests_audit after update on public.booking_requests
  for each row execute function private.audit();

-- The customer's single-use Yes / No link. No policies: only the server (service role) reads it,
-- so a vendor can never answer on the customer's behalf.
create table public.booking_tokens (
  booking_request_id uuid primary key references public.booking_requests (id) on delete cascade,
  token text not null unique check (char_length(token) >= 32),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.booking_tokens enable row level security;
revoke all on public.booking_tokens from anon, authenticated;

insert into public.settings (key, value) values
  ('confirm_link_days', '14'),
  ('confirm_reminder_day', '3')
on conflict (key) do nothing;

create function private.int_setting(p_key text, p_default int) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce((select nullif(s.value #>> '{}', '')::int from public.settings s where s.key = p_key), p_default)
$$;
grant execute on function private.int_setting(text, int) to authenticated, service_role;

-- Vendor (own requests) or admin. Pending -> Confirmed (with the standard fee) or Declined;
-- Confirmed, Verified or Disputed -> Cancelled. Confirming issues the customer's link.
create function public.booking_set_status(p_id uuid, p_status text, p_fee int default null)
returns public.booking_requests
language plpgsql security definer set search_path = '' as $$
declare
  r public.booking_requests;
begin
  select * into r from public.booking_requests b where b.id = p_id for update;
  if not found or not (public.is_admin() or r.vendor_id = (select auth.uid())) then
    raise exception 'booking request not found' using errcode = 'P0002';
  end if;

  if p_status = 'confirmed' then
    if r.status <> 'pending' then
      raise exception 'only a pending request can be confirmed' using errcode = '22023';
    end if;
    if p_fee is null or p_fee <= 0 or p_fee > 100000000 then
      raise exception 'enter your standard fee in LKR' using errcode = '22023';
    end if;
    update public.booking_requests b
       set status = 'confirmed',
           status_changed_at = now(),
           standard_fee_lkr = p_fee,
           booking_value_lkr = round(p_fee * (100 - r.discount_pct) / 100),
           vendor_confirmed_at = now()
     where b.id = p_id
    returning * into r;
    insert into public.booking_tokens (booking_request_id, token, expires_at)
    values (p_id, encode(extensions.gen_random_bytes(24), 'hex'),
            now() + make_interval(days => private.int_setting('confirm_link_days', 14)))
    on conflict (booking_request_id) do update
      set token = excluded.token, expires_at = excluded.expires_at, used_at = null, created_at = now();
  elsif p_status = 'declined' then
    if r.status <> 'pending' then
      raise exception 'only a pending request can be declined' using errcode = '22023';
    end if;
    update public.booking_requests b set status = 'declined', status_changed_at = now()
     where b.id = p_id returning * into r;
  elsif p_status = 'cancelled' then
    if r.status not in ('confirmed', 'verified', 'disputed') then
      raise exception 'only a confirmed booking can be cancelled' using errcode = '22023';
    end if;
    update public.booking_requests b set status = 'cancelled', status_changed_at = now()
     where b.id = p_id returning * into r;
    update public.booking_tokens t set used_at = coalesce(t.used_at, now()) where t.booking_request_id = p_id;
  else
    raise exception 'unknown status' using errcode = '22023';
  end if;
  return r;
end
$$;

-- The customer's answer from the emailed link (server only). Yes = Verified, unless the vendor and
-- customer share contact details; No = review. Returns the booking's new status.
create function public.booking_customer_respond(p_token text, p_answer text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  t public.booking_tokens;
  r public.booking_requests;
begin
  if p_answer not in ('yes', 'no') then
    raise exception 'unknown answer' using errcode = '22023';
  end if;
  select * into t from public.booking_tokens bt where bt.token = p_token for update;
  if not found then
    raise exception 'this link is not valid' using errcode = 'P0002';
  end if;
  if t.used_at is not null then
    raise exception 'this link has already been used' using errcode = '22023';
  end if;
  if t.expires_at < now() then
    raise exception 'this link has expired' using errcode = '22023';
  end if;
  select * into r from public.booking_requests b where b.id = t.booking_request_id for update;
  if r.status <> 'confirmed' then
    raise exception 'this booking can no longer be confirmed' using errcode = '22023';
  end if;

  update public.booking_requests b
     set customer_response = p_answer,
         customer_responded_at = now(),
         status_changed_at = now(),
         status = case when p_answer = 'yes' and not r.shared_contact then 'verified' else 'disputed' end,
         review_reason = case
           when p_answer = 'no' then 'customer_no'
           when r.shared_contact then 'shared_contact'
         end
   where b.id = r.id
  returning * into r;
  update public.booking_tokens bt set used_at = now() where bt.booking_request_id = r.id;
  return r.status;
end
$$;

-- Daily: confirmed bookings whose link expired without an answer go to review.
create function public.bookings_expire_unanswered() returns int
language plpgsql security definer set search_path = '' as $$
declare
  n int;
begin
  with x as (
    update public.booking_requests b
       set status = 'disputed', status_changed_at = now(), review_reason = 'no_reply'
      from public.booking_tokens t
     where t.booking_request_id = b.id
       and b.status = 'confirmed'
       and t.used_at is null
       and t.expires_at < now()
    returning b.id
  )
  select count(*) into n from x;
  update public.booking_tokens t set used_at = now()
    from public.booking_requests b
   where b.id = t.booking_request_id and b.status = 'disputed' and b.review_reason = 'no_reply' and t.used_at is null;
  return n;
end
$$;

-- Admin decision on a booking under review.
create function public.admin_review_booking(p_id uuid, p_verified boolean, p_note text default null)
returns public.booking_requests
language plpgsql security definer set search_path = '' as $$
declare
  r public.booking_requests;
begin
  if not public.is_admin() then
    raise exception 'only the admin can do this' using errcode = '42501';
  end if;
  select * into r from public.booking_requests b where b.id = p_id for update;
  if not found then
    raise exception 'booking request not found' using errcode = 'P0002';
  end if;
  if r.status not in ('disputed', 'verified', 'unverified') then
    raise exception 'only a booking under review can be decided' using errcode = '22023';
  end if;
  update public.booking_requests b
     set status = case when p_verified then 'verified' else 'unverified' end,
         status_changed_at = now(),
         reviewed_by = (select auth.uid()),
         reviewed_at = now(),
         review_note = nullif(btrim(p_note), '')
   where b.id = p_id
  returning * into r;
  return r;
end
$$;

revoke all on function public.booking_set_status(uuid, text, int) from public, anon;
revoke all on function public.booking_customer_respond(text, text) from public, anon, authenticated;
revoke all on function public.bookings_expire_unanswered() from public, anon, authenticated;
revoke all on function public.admin_review_booking(uuid, boolean, text) from public, anon;
grant execute on function public.booking_set_status(uuid, text, int) to authenticated, service_role;
grant execute on function public.booking_customer_respond(text, text) to service_role;
grant execute on function public.bookings_expire_unanswered() to service_role;
grant execute on function public.admin_review_booking(uuid, boolean, text) to authenticated, service_role;
revoke all on function private.new_booking_ref() from public, anon, authenticated;

select cron.schedule('bookings-expire-unanswered', '15 * * * *', $$ select public.bookings_expire_unanswered() $$);

-- ---------------------------------------------------------------------------
-- Event Coordinator (Event Services, same discount group as DJs) and the Company name field
-- ---------------------------------------------------------------------------

update public.vendor_types t set sort = t.sort + 1
  from public.categories c
 where c.id = t.category_id and c.key = 'event_services' and t.sort >= 5;

insert into public.vendor_types (category_id, key, name, plural, price_plan_id, has_gender, extended_languages, sort)
select c.id, 'event_coordinator', 'Event Coordinator', 'Event coordinators', p.id, false, false, 5
from public.categories c, public.price_plans p
where c.key = 'event_services' and p.key = 'vendor_standard';

alter table public.vendors add column company_name text check (char_length(company_name) <= 160);
alter table public.signup_drafts add column company_name text check (char_length(company_name) <= 160);
grant select (company_name) on public.vendors to anon;

create or replace view public.vendor_public with (security_invoker = true) as
select
  v.id,
  v.username,
  v.display_name,
  v.bio,
  v.gender,
  v.links,
  v.verified,
  v.vendor_type_id,
  t.key as type_key,
  t.name as type_name,
  c.id as category_id,
  c.key as category_key,
  c.name as category_name,
  (select i.cf_image_id from public.vendor_images i where i.vendor_id = v.id and i.kind = 'profile' limit 1) as profile_image_id,
  v.created_at,
  v.updated_at,
  v.company_name
from public.vendors v
join public.vendor_types t on t.id = v.vendor_type_id
join public.categories c on c.id = t.category_id
where private.vendor_is_live(v.id);

-- company_name joins the atomic profile save
create or replace function public.vendor_save_profile(p_vendor uuid, p jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_type smallint;
  k text;
  vals jsonb;
begin
  if p_vendor is null or not (p_vendor = (select auth.uid()) or public.is_admin()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select v.vendor_type_id into v_type from public.vendors v where v.id = p_vendor;
  if v_type is null then
    raise exception 'vendor not found' using errcode = 'P0002';
  end if;

  update public.vendors v set
    display_name = case when p ? 'display_name' then p ->> 'display_name' else v.display_name end,
    phone = case when p ? 'phone' then p ->> 'phone' else v.phone end,
    bio = case when p ? 'bio' then nullif(btrim(p ->> 'bio'), '') else v.bio end,
    gender = case when p ? 'gender' then nullif(p ->> 'gender', '') else v.gender end,
    links = case when p ? 'links' then p -> 'links' else v.links end,
    company_name = case when p ? 'company_name' then nullif(btrim(p ->> 'company_name'), '') else v.company_name end
  where v.id = p_vendor;

  if p ? 'location_ids' then
    delete from public.vendor_locations vl
    where vl.vendor_id = p_vendor
      and vl.location_id not in (select x::int from jsonb_array_elements_text(p -> 'location_ids') x);
    insert into public.vendor_locations (vendor_id, location_id)
    select p_vendor, x::int from jsonb_array_elements_text(p -> 'location_ids') x
    on conflict do nothing;
  end if;

  if p ? 'language_ids' then
    delete from public.vendor_languages vl
    where vl.vendor_id = p_vendor
      and vl.language_id not in (select x::smallint from jsonb_array_elements_text(p -> 'language_ids') x);
    insert into public.vendor_languages (vendor_id, language_id)
    select p_vendor, x::smallint from jsonb_array_elements_text(p -> 'language_ids') x
    on conflict do nothing;
  end if;

  if jsonb_typeof(p -> 'attrs') = 'object' then
    for k, vals in select * from jsonb_each(p -> 'attrs') loop
      delete from public.vendor_attributes va
      using public.attribute_options o, public.attribute_defs d
      where va.vendor_id = p_vendor
        and o.id = va.attribute_option_id
        and d.id = o.attribute_def_id
        and d.key = k
        and o.value not in (select jsonb_array_elements_text(vals));
      insert into public.vendor_attributes (vendor_id, attribute_option_id)
      select p_vendor, o.id
      from public.attribute_options o
      join public.attribute_defs d on d.id = o.attribute_def_id
      where d.key = k
        and o.value in (select jsonb_array_elements_text(vals))
        and (o.vendor_type_id is null or o.vendor_type_id = v_type)
      on conflict do nothing;
    end loop;
  end if;
end
$$;
