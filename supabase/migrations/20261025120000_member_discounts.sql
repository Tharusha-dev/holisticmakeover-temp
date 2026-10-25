-- Phase 2, part 2 (deadline 10 November 2026): Silver / Gold member tiers from the customer's
-- email + mobile, the one discount rule, vendor blackout dates, flash offers, the Loyalty Partner
-- switch, blocked customers and manual tier changes. Every number comes from settings.

-- ---------------------------------------------------------------------------
-- Settings
-- ---------------------------------------------------------------------------

insert into public.settings (key, value) values
  ('discount_silver_event_services', '0'),
  ('discount_silver_event_prep', '0'),
  ('discount_gold_event_services', '0'),
  ('discount_gold_event_prep', '0'),
  -- Gold: a verified booking with this vendor type, plus this many other verified bookings
  ('gold_required_type', '"venue"'),
  ('gold_other_bookings', '4'),
  ('gold_window_months', '24'),
  -- discounts apply to requests sent on or after this date (null: always)
  ('discount_start_date', 'null'),
  ('flash_max_pct', '40'),
  -- null: no limit
  ('blackout_max_days_per_year', 'null'),
  ('tier_checks_per_hour', '10')
on conflict (key) do nothing;

create function private.num_setting(p_key text) returns numeric
language sql stable security definer set search_path = '' as $$
  select nullif(s.value #>> '{}', '')::numeric from public.settings s where s.key = p_key
$$;
grant execute on function private.num_setting(text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Vendors: Loyalty Partner (on by default)
-- ---------------------------------------------------------------------------

alter table public.vendors add column loyalty_partner boolean not null default true;
grant select (loyalty_partner) on public.vendors to anon;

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
  v.company_name,
  v.loyalty_partner
from public.vendors v
join public.vendor_types t on t.id = v.vendor_type_id
join public.categories c on c.id = t.category_id
where private.vendor_is_live(v.id);

-- ---------------------------------------------------------------------------
-- Booking requests: the discount saved when the request is sent
-- ---------------------------------------------------------------------------

-- the old self-reported "Booked this vendor before?" answer is replaced by the tier; kept nullable for old rows
alter table public.booking_requests
  alter column prior_bookings drop not null,
  add column flash_offer_id uuid,
  add column discount_removed_by uuid,
  add column discount_removed_at timestamptz,
  add column discount_removed_reason text check (char_length(discount_removed_reason) <= 500);

-- ---------------------------------------------------------------------------
-- Vendor blackout dates: no discount at all (flash included); bookings still allowed
-- ---------------------------------------------------------------------------

create table public.vendor_blackouts (
  id bigint generated always as identity primary key,
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  start_date date not null,
  end_date date not null,
  reason text check (char_length(reason) <= 120),
  created_at timestamptz not null default now(),
  check (end_date >= start_date),
  check (end_date - start_date < 366)
);
create index vendor_blackouts_vendor_idx on public.vendor_blackouts (vendor_id, start_date, end_date);

-- Today or later only, no overlaps, and at most blackout_max_days_per_year days in any calendar year.
create function private.vendor_blackouts_check() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_max int := private.int_setting('blackout_max_days_per_year', null);
  y int;
  n int;
begin
  if new.start_date < private.colombo_today() then
    raise exception 'blackout dates must be today or later' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.vendor_blackouts b
    where b.vendor_id = new.vendor_id and b.id <> new.id
      and daterange(b.start_date, b.end_date, '[]') && daterange(new.start_date, new.end_date, '[]')
  ) then
    raise exception 'these dates overlap blackout dates you already added' using errcode = '22023';
  end if;
  if v_max is not null then
    for y in extract(year from new.start_date)::int .. extract(year from new.end_date)::int loop
      select coalesce(sum(least(b.end_date, make_date(y, 12, 31)) - greatest(b.start_date, make_date(y, 1, 1)) + 1), 0)
        into n
      from (
        select x.start_date, x.end_date from public.vendor_blackouts x where x.vendor_id = new.vendor_id and x.id <> new.id
        union all
        select new.start_date, new.end_date
      ) b
      where b.start_date <= make_date(y, 12, 31) and b.end_date >= make_date(y, 1, 1);
      if n > v_max then
        raise exception 'you can add up to % blackout days in %', v_max, y using errcode = '22023';
      end if;
    end loop;
  end if;
  return new;
end
$$;
create trigger vendor_blackouts_check before insert or update on public.vendor_blackouts
  for each row execute function private.vendor_blackouts_check();

-- Public: a live vendor's blackout dates, by default for the next 12 months.
create function public.vendor_blackout_dates(p_vendor uuid, p_from date default null, p_to date default null)
returns table (start_date date, end_date date, reason text)
language sql stable security definer set search_path = '' as $$
  select b.start_date, b.end_date, b.reason
  from public.vendor_blackouts b
  where b.vendor_id = p_vendor
    and private.vendor_is_live(p_vendor)
    and b.end_date >= coalesce(p_from, private.colombo_today())
    and b.start_date <= coalesce(p_to, (private.colombo_today() + interval '12 months')::date)
  order by b.start_date
$$;

-- ---------------------------------------------------------------------------
-- Blocked customers and manual tier changes (admin)
-- ---------------------------------------------------------------------------

create table public.blocked_customers (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('email', 'mobile')),
  value text not null check (char_length(value) between 3 and 254),
  reason text not null check (char_length(reason) between 3 and 500),
  blocked_by uuid,
  blocked_at timestamptz not null default now(),
  unblocked_by uuid,
  unblocked_at timestamptz
);
create unique index blocked_customers_active_idx on public.blocked_customers (kind, value) where unblocked_at is null;

create function private.blocked_customers_normalize() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.value := case when new.kind = 'email' then lower(btrim(new.value)) else private.normalize_mobile(new.value) end;
  return new;
end
$$;
create trigger blocked_customers_normalize before insert or update of kind, value on public.blocked_customers
  for each row execute function private.blocked_customers_normalize();

create table public.customer_overrides (
  customer_key text primary key,
  tier text not null check (tier in ('silver', 'gold')),
  reason text not null check (char_length(reason) between 3 and 500),
  set_by uuid,
  set_at timestamptz not null default now()
);

-- Tier checks from the booking form, for the per-hour limit (email + mobile, and device).
create table public.tier_checks (
  id bigint generated always as identity primary key,
  customer_key text not null,
  device text not null,
  created_at timestamptz not null default now()
);
create index tier_checks_key_idx on public.tier_checks (customer_key, created_at);
create index tier_checks_device_idx on public.tier_checks (device, created_at);
select cron.schedule('tier-checks-cleanup', '23 3 * * *', $$ delete from public.tier_checks where created_at < now() - interval '2 days' $$);

-- ---------------------------------------------------------------------------
-- Flash offers
-- ---------------------------------------------------------------------------

create table public.flash_offers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 120),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  groups text[] not null check (cardinality(groups) > 0 and groups <@ array['event_services', 'event_prep']),
  max_pct numeric(5, 2) not null check (max_pct > 0 and max_pct <= 40),
  ended_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index flash_offers_time_idx on public.flash_offers (starts_at, ends_at);

create table public.flash_offer_vendors (
  offer_id uuid not null references public.flash_offers (id) on delete cascade,
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  status text not null default 'invited' check (status in ('invited', 'joined', 'skipped')),
  pct numeric(5, 2) check (pct > 0 and pct <= 40),
  invited_at timestamptz not null default now(),
  responded_at timestamptz,
  primary key (offer_id, vendor_id),
  check ((status = 'joined') = (pct is not null))
);
create index flash_offer_vendors_vendor_idx on public.flash_offer_vendors (vendor_id, status);

alter table public.booking_requests
  add constraint booking_requests_flash_fk foreign key (flash_offer_id) references public.flash_offers (id) on delete set null;
create index booking_requests_flash_idx on public.booking_requests (flash_offer_id) where flash_offer_id is not null;

create function private.flash_offers_check() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.max_pct > coalesce(private.num_setting('flash_max_pct'), 40) then
    raise exception 'the maximum flash discount is %', coalesce(private.num_setting('flash_max_pct'), 40)::text || '%' using errcode = '22023';
  end if;
  return new;
end
$$;
create trigger flash_offers_check before insert or update of max_pct on public.flash_offers
  for each row execute function private.flash_offers_check();

-- The flash discount a vendor gives on a request sent at p_at (the best one if offers overlap).
create function private.flash_for(p_vendor uuid, p_at timestamptz default now())
returns table (offer_id uuid, pct numeric)
language sql stable security definer set search_path = '' as $$
  select o.id, fv.pct
  from public.flash_offers o
  join public.flash_offer_vendors fv on fv.offer_id = o.id
  where fv.vendor_id = p_vendor
    and fv.status = 'joined'
    and o.starts_at <= p_at
    and p_at < o.ends_at
    and (o.ended_at is null or p_at < o.ended_at)
  order by fv.pct desc
  limit 1
$$;

-- Public: offers live now (banner and countdown), with how many vendors joined.
create function public.flash_live() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', o.id, 'name', o.name, 'starts_at', o.starts_at,
           'ends_at', case when o.ended_at is not null and o.ended_at < o.ends_at then o.ended_at else o.ends_at end,
           'max_pct', o.max_pct, 'groups', o.groups,
           'vendors', (select count(*) from public.flash_offer_vendors fv where fv.offer_id = o.id and fv.status = 'joined'))
         order by o.ends_at), '[]'::jsonb)
  from public.flash_offers o
  where o.starts_at <= now() and now() < o.ends_at and (o.ended_at is null or now() < o.ended_at)
$$;

-- Public: a vendor's flash discount right now, or null.
create function public.vendor_flash_pct(p_vendor uuid) returns numeric
language sql stable security definer set search_path = '' as $$
  select f.pct from private.flash_for(p_vendor, now()) f where private.vendor_is_live(p_vendor)
$$;

-- Admin: create an offer and invite every vendor in the chosen groups who is not suspended.
create function public.admin_create_flash_offer(p_name text, p_starts_at timestamptz, p_ends_at timestamptz, p_groups text[], p_max_pct numeric)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'only the admin can do this' using errcode = '42501';
  end if;
  if p_starts_at <= now() then
    raise exception 'the offer must start in the future, so vendors have time to join' using errcode = '22023';
  end if;
  insert into public.flash_offers (name, starts_at, ends_at, groups, max_pct, created_by)
  values (btrim(p_name), p_starts_at, p_ends_at, p_groups, p_max_pct, (select auth.uid()))
  returning id into v_id;
  insert into public.flash_offer_vendors (offer_id, vendor_id)
  select v_id, v.id
  from public.vendors v
  join public.vendor_types t on t.id = v.vendor_type_id
  join public.categories c on c.id = t.category_id
  where c.key = any (p_groups) and not v.suspended;
  return v_id;
end
$$;

-- Vendor: join (with their own %, up to the maximum) or skip, until the offer starts.
create function public.vendor_flash_respond(p_offer uuid, p_join boolean, p_pct numeric default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  o public.flash_offers;
begin
  select * into o from public.flash_offers f where f.id = p_offer;
  if not found or not exists (
    select 1 from public.flash_offer_vendors fv where fv.offer_id = p_offer and fv.vendor_id = (select auth.uid())
  ) then
    raise exception 'flash offer not found' using errcode = 'P0002';
  end if;
  if o.starts_at <= now() or o.ended_at is not null then
    raise exception 'joining closed when the offer started' using errcode = '22023';
  end if;
  if p_join and (p_pct is null or p_pct <= 0 or p_pct > o.max_pct) then
    raise exception 'choose a discount between 1%% and %', o.max_pct::text || '%' using errcode = '22023';
  end if;
  update public.flash_offer_vendors fv
     set status = case when p_join then 'joined' else 'skipped' end,
         pct = case when p_join then round(p_pct, 2) end,
         responded_at = now()
   where fv.offer_id = p_offer and fv.vendor_id = (select auth.uid());
end
$$;

-- ---------------------------------------------------------------------------
-- Tiers and the one discount rule
-- ---------------------------------------------------------------------------

-- Silver by default. Gold: a verified booking with the required type (Venue) plus N other verified
-- bookings with any vendors, under the same email + mobile, with event dates inside the window.
-- A manual tier change by the admin wins. Worked out again on every request.
create function private.customer_tier(p_key text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with s as (
    select coalesce(private.int_setting('gold_other_bookings', 4), 4) as need,
           coalesce(private.int_setting('gold_window_months', 24), 24) as months,
           coalesce((select x.value #>> '{}' from public.settings x where x.key = 'gold_required_type'), 'venue') as req
  ),
  b as (
    select count(*) as total,
           count(*) filter (where t.key = (select s.req from s)) as venue
    from public.booking_requests r
    join public.vendor_types t on t.id = r.vendor_type_id
    where r.customer_key = p_key
      and r.status = 'verified'
      and r.starts_at >= now() - make_interval(months => (select s.months from s))
  ),
  o as (
    select c.tier, c.reason from public.customer_overrides c where c.customer_key = p_key
  ),
  x as (
    select b.total, b.venue > 0 as has_venue,
           greatest(b.total - case when b.venue > 0 then 1 else 0 end, 0) as others,
           s.need, s.months, s.req
    from b, s
  )
  select jsonb_build_object(
    'tier', coalesce((select o.tier from o), case when x.has_venue and x.others >= x.need then 'gold' else 'silver' end),
    'computed', case when x.has_venue and x.others >= x.need then 'gold' else 'silver' end,
    'override', (select o.tier from o),
    'override_reason', (select o.reason from o),
    'verified', x.total,
    'has_venue', x.has_venue,
    'others', x.others,
    'need_others', x.need,
    'window_months', x.months,
    'required_type', x.req
  )
  from x
$$;

create function private.is_blocked(p_email text, p_phone text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.blocked_customers b
    where b.unblocked_at is null
      and ((b.kind = 'email' and b.value = lower(btrim(p_email)))
        or (b.kind = 'mobile' and b.value = private.normalize_mobile(p_phone)))
  )
$$;

-- The discount for a request to p_vendor for an event on p_day, sent at p_at:
--   no group (Vendor Support), blocked customer, blackout date, or before the start date: 0%;
--   otherwise the member % (Silver or Gold for the vendor's group; 0 if Loyalty Partner is off),
--   or the vendor's flash % if it is higher. The two never add together.
create function private.quote_discount(p_vendor uuid, p_email text, p_phone text, p_day date, p_at timestamptz default now())
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  k text := private.customer_key(p_email, p_phone);
  v_loyal boolean;
  v_cat text;
  t jsonb;
  v_tier text;
  grp text;
  member numeric := 0;
  f_id uuid;
  f_pct numeric;
  reason text;
  v_pct numeric := 0;
  src text := 'none';
  start_d date := (select nullif(s.value #>> '{}', '')::date from public.settings s where s.key = 'discount_start_date');
  ret int;
begin
  select v.loyalty_partner, c.key into v_loyal, v_cat
  from public.vendors v
  join public.vendor_types vt on vt.id = v.vendor_type_id
  join public.categories c on c.id = vt.category_id
  where v.id = p_vendor;

  t := private.customer_tier(k);
  v_tier := t ->> 'tier';
  select count(*) into ret from public.booking_requests r
   where r.vendor_id = p_vendor and r.customer_key = k and r.status = 'verified';
  grp := case when v_cat in ('event_services', 'event_prep') then v_cat end;
  select f.offer_id, f.pct into f_id, f_pct from private.flash_for(p_vendor, p_at) f;

  if grp is null then
    reason := 'no_group';
  elsif private.is_blocked(p_email, p_phone) then
    reason := 'blocked';
  elsif p_day is not null and exists (
    select 1 from public.vendor_blackouts b where b.vendor_id = p_vendor and p_day between b.start_date and b.end_date
  ) then
    reason := 'blackout';
  elsif start_d is not null and (p_at at time zone 'Asia/Colombo')::date < start_d then
    reason := 'before_start';
  end if;

  if reason is null then
    if coalesce(v_loyal, true) then
      member := coalesce(private.num_setting('discount_' || v_tier || '_' || grp), 0);
    end if;
    if f_id is not null and f_pct > member then
      v_pct := f_pct;
      src := 'flash';
    elsif member > 0 then
      v_pct := member;
      src := 'tier';
    elsif not coalesce(v_loyal, true) then
      reason := 'loyalty_off';
    end if;
  end if;

  return jsonb_build_object(
    'tier', v_tier,
    'pct', v_pct,
    'source', src,
    'reason', reason,
    'flash_offer_id', case when src = 'flash' then f_id end,
    'flash_pct', f_pct,
    'member_pct', member,
    'group', grp,
    'loyalty_partner', coalesce(v_loyal, true),
    'returning_count', ret,
    'progress', t
  );
end
$$;

-- Server only (the booking form's background check): the quote plus the % values for the messages.
create function public.booking_quote(p_vendor uuid, p_email text, p_phone text, p_day date default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.quote_discount(p_vendor, p_email, p_phone, p_day, now()) || jsonb_build_object(
    'rates', jsonb_build_object(
      'silver', jsonb_build_object('event_services', coalesce(private.num_setting('discount_silver_event_services'), 0),
                                   'event_prep', coalesce(private.num_setting('discount_silver_event_prep'), 0)),
      'gold', jsonb_build_object('event_services', coalesce(private.num_setting('discount_gold_event_services'), 0),
                                 'event_prep', coalesce(private.num_setting('discount_gold_event_prep'), 0))))
$$;

-- Fix the discount on the booking when the request is saved.
create or replace function private.booking_requests_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  q jsonb;
begin
  select v.vendor_type_id,
         lower(v.email::text) = lower(new.customer_email::text)
           or private.normalize_mobile(v.phone) = private.normalize_mobile(new.customer_phone)
    into new.vendor_type_id, new.shared_contact
  from public.vendors v
  where v.id = new.vendor_id;
  new.status := 'pending';
  new.status_changed_at := now();

  q := private.quote_discount(new.vendor_id, new.customer_email::text, new.customer_phone,
                              (new.starts_at at time zone 'Asia/Colombo')::date, now());
  new.tier := q ->> 'tier';
  new.discount_pct := (q ->> 'pct')::numeric;
  new.discount_source := q ->> 'source';
  new.no_discount_reason := q ->> 'reason';
  new.flash_offer_id := nullif(q ->> 'flash_offer_id', '')::uuid;
  new.returning_count := (q ->> 'returning_count')::int;
  return new;
end
$$;

-- Admin: take the discount off a booking (for example one under review).
create function public.admin_remove_discount(p_id uuid, p_reason text) returns public.booking_requests
language plpgsql security definer set search_path = '' as $$
declare
  r public.booking_requests;
begin
  if not public.is_admin() then
    raise exception 'only the admin can do this' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'give a reason' using errcode = '22023';
  end if;
  update public.booking_requests b
     set discount_pct = 0,
         discount_source = 'none',
         no_discount_reason = 'removed',
         flash_offer_id = null,
         booking_value_lkr = b.standard_fee_lkr,
         discount_removed_by = (select auth.uid()),
         discount_removed_at = now(),
         discount_removed_reason = btrim(p_reason)
   where b.id = p_id
  returning * into r;
  if not found then
    raise exception 'booking request not found' using errcode = 'P0002';
  end if;
  return r;
end
$$;

-- ---------------------------------------------------------------------------
-- Admin: customers (one row per email + mobile) and booking analytics
-- ---------------------------------------------------------------------------

create view public.admin_customers with (security_invoker = true) as
select
  x.customer_key,
  x.name,
  x.email,
  x.mobile,
  x.first_booking,
  x.last_booking,
  x.requests,
  x.verified,
  t.tier ->> 'tier' as tier,
  (t.tier ->> 'verified')::int as verified_in_window,
  (t.tier ->> 'has_venue')::boolean as has_venue,
  t.tier ->> 'override' as tier_override,
  private.is_blocked(x.email, x.mobile) as blocked
from (
  select
    b.customer_key,
    (array_agg(b.customer_name order by b.created_at desc))[1] as name,
    (array_agg(b.customer_email::text order by b.created_at desc))[1] as email,
    (array_agg(b.customer_mobile order by b.created_at desc))[1] as mobile,
    min(b.created_at) as first_booking,
    max(b.created_at) as last_booking,
    count(*) as requests,
    count(*) filter (where b.status = 'verified') as verified
  from public.booking_requests b
  group by b.customer_key
) x
cross join lateral (select private.customer_tier(x.customer_key) as tier) t
where public.is_admin();

-- New analytics figures; p_type narrows them to one vendor type (Event Coordinator included).
create function public.admin_booking_stats(p_type text default null) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return (
    with b as (
      select r.* from public.booking_requests r
      join public.vendor_types t on t.id = r.vendor_type_id
      where p_type is null or t.key = p_type
    ),
    c as (
      select private.customer_tier(k.customer_key) ->> 'tier' as tier
      from (select distinct b.customer_key from b) k
    )
    select jsonb_build_object(
      'ids_issued', (select count(*) from b),
      'first_issued', (select min(b.created_at) from b),
      'verified_90d', (select count(*) from b where b.status = 'verified' and b.status_changed_at > now() - interval '90 days'),
      'verified_total', (select count(*) from b where b.status = 'verified'),
      'vendor_confirmed', (select count(*) from b where b.vendor_confirmed_at is not null),
      'verification_rate', (select case when count(*) filter (where b.vendor_confirmed_at is not null) = 0 then null
                                        else round(100.0 * count(*) filter (where b.status = 'verified')
                                                   / count(*) filter (where b.vendor_confirmed_at is not null)) end from b),
      'to_review', (select count(*) from b where b.status = 'disputed'),
      'gold_customers', (select count(*) from c where c.tier = 'gold'),
      'silver_customers', (select count(*) from c where c.tier = 'silver'),
      'by_status', (select coalesce(jsonb_object_agg(s, n), '{}') from (select b.status s, count(*) n from b group by 1) z),
      'flash', (
        select coalesce(jsonb_agg(jsonb_build_object(
                 'id', o.id, 'name', o.name, 'starts_at', o.starts_at, 'ends_at', o.ends_at,
                 'joined', (select count(*) from public.flash_offer_vendors fv where fv.offer_id = o.id and fv.status = 'joined'),
                 'requests', (select count(*) from b where b.flash_offer_id = o.id),
                 'verified', (select count(*) from b where b.flash_offer_id = o.id and b.status = 'verified'))
               order by o.starts_at desc), '[]')
        from public.flash_offers o)
    )
  );
end
$$;

-- ---------------------------------------------------------------------------
-- Search: flash and discount filters, and the flash % for the card badge
-- ---------------------------------------------------------------------------

drop function public.search_vendors(text, text, jsonb, timestamptz, timestamptz, int, int);

-- p_filters: {q, location (id), online (bool), language (id), gender, verified_only, flash (bool),
-- discount (bool: Loyalty Partners giving member discounts), attrs: {def_key: [values]}}
-- Groups are ANDed, values within a group ORed. With a time range, only vendors free for all of it.
create function public.search_vendors(
  p_category text,
  p_type text default null,
  p_filters jsonb default '{}'::jsonb,
  p_starts_at timestamptz default null,
  p_ends_at timestamptz default null,
  p_page int default 1,
  p_page_size int default 20
)
returns table (
  id uuid,
  username text,
  display_name text,
  type_key text,
  type_name text,
  verified boolean,
  profile_image_id text,
  locations text[],
  languages text[],
  highlights text[],
  flash_pct numeric,
  loyalty_partner boolean,
  total_count bigint
)
language sql stable security definer set search_path = '' as $$
  with f as (
    select
      nullif(btrim(p_filters ->> 'q'), '') as q,
      nullif(p_filters ->> 'location', '')::int as loc,
      coalesce((p_filters ->> 'online')::boolean, false) as online,
      nullif(p_filters ->> 'language', '')::smallint as lang,
      nullif(p_filters ->> 'gender', '') as gender,
      coalesce((p_filters ->> 'verified_only')::boolean, false) as verified_only,
      coalesce((p_filters ->> 'flash')::boolean, false) as flash,
      coalesce((p_filters ->> 'discount')::boolean, false) as discount,
      case when jsonb_typeof(p_filters -> 'attrs') = 'object' then p_filters -> 'attrs' else '{}'::jsonb end as attrs
  ),
  pat as (
    select '%' || replace(replace(replace(f.q, '\', '\\'), '%', '\%'), '_', '\_') || '%' as like_q from f
  ),
  matched as (
    select
      vp.*,
      (select fl.pct from private.flash_for(vp.id, now()) fl) as flash,
      (select count(*) from public.vendor_images i where i.vendor_id = vp.id and i.kind = 'portfolio')
        + (select count(*) from public.vendor_attributes va where va.vendor_id = vp.id)
        + case when vp.links <> '{}'::jsonb then 1 else 0 end
        + case when char_length(coalesce(vp.bio, '')) > 200 then 1 else 0 end as completeness
    from public.vendor_public vp, f, pat
    where vp.category_key = p_category
      and (p_type is null or vp.type_key = p_type)
      and (f.q is null
           or vp.display_name ilike pat.like_q
           or vp.bio ilike pat.like_q
           or exists (
             select 1 from public.vendor_attributes va
             join public.attribute_options o on o.id = va.attribute_option_id
             where va.vendor_id = vp.id and o.label ilike pat.like_q))
      and (f.gender is null or vp.gender = f.gender)
      and (not f.verified_only or vp.verified)
      and (not f.discount or (vp.loyalty_partner and vp.category_key in ('event_services', 'event_prep')))
      and ((f.loc is null and not f.online) or exists (
             select 1 from public.vendor_locations vl
             join public.locations l on l.id = vl.location_id
             where vl.vendor_id = vp.id and (vl.location_id = f.loc or (f.online and l.is_online))))
      and (f.lang is null or exists (
             select 1 from public.vendor_languages vg where vg.vendor_id = vp.id and vg.language_id = f.lang))
      and not exists (
             select 1 from jsonb_each(f.attrs) g
             where jsonb_typeof(g.value) = 'array' and jsonb_array_length(g.value) > 0
               and not exists (
                 select 1
                 from public.vendor_attributes va
                 join public.attribute_options o on o.id = va.attribute_option_id
                 join public.attribute_defs d on d.id = o.attribute_def_id
                 where va.vendor_id = vp.id
                   and d.key = g.key
                   and o.value in (select jsonb_array_elements_text(g.value))))
      and (p_starts_at is null or p_ends_at is null or public.vendor_is_free(vp.id, p_starts_at, p_ends_at))
  )
  select
    m.id, m.username, m.display_name, m.type_key, m.type_name, m.verified, m.profile_image_id,
    array(select l.name from public.vendor_locations vl join public.locations l on l.id = vl.location_id
          where vl.vendor_id = m.id order by l.is_online, l.sort limit 3),
    array(select lg.name from public.vendor_languages vg join public.languages lg on lg.id = vg.language_id
          where vg.vendor_id = m.id order by lg.sort),
    array(select o.label from public.vendor_attributes va
          join public.attribute_options o on o.id = va.attribute_option_id
          join public.type_attributes ta on ta.attribute_def_id = o.attribute_def_id and ta.vendor_type_id = m.vendor_type_id
          where va.vendor_id = m.id
          order by ta.sort, o.sort limit 3),
    m.flash,
    m.loyalty_partner,
    count(*) over ()
  from matched m, f
  where not f.flash or m.flash is not null
  order by m.verified desc, m.completeness desc, m.created_at desc
  limit least(greatest(p_page_size, 1), 50)
  offset (greatest(p_page, 1) - 1) * least(greatest(p_page_size, 1), 50)
$$;

-- ---------------------------------------------------------------------------
-- Audit, RLS and privileges
-- ---------------------------------------------------------------------------

-- row_id also covers tables keyed by customer_key or offer_id
create or replace function private.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_diff jsonb;
  v_row jsonb := to_jsonb(coalesce(new, old));
  v_actor uuid := auth.uid();
  v_role text;
begin
  v_role := case
    when public.is_admin() then 'admin'
    when v_actor is not null then 'vendor'
    else 'system'
  end;
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(n.key, jsonb_build_object('old', o.value, 'new', n.value))
      into v_diff
    from jsonb_each(to_jsonb(new)) n
    join jsonb_each(to_jsonb(old)) o using (key)
    where n.value is distinct from o.value and n.key not in ('updated_at', 'search_tsv');
    if v_diff is null then
      return new;
    end if;
  elsif tg_op = 'INSERT' then
    v_diff := to_jsonb(new) - 'search_tsv';
  else
    v_diff := to_jsonb(old) - 'search_tsv';
  end if;
  insert into public.audit_log (actor_id, actor_role, "table", row_id, action, diff)
  values (v_actor, v_role, tg_table_name,
          coalesce(v_row ->> 'id', v_row ->> 'vendor_id', v_row ->> 'key', v_row ->> 'rule_id',
                   v_row ->> 'customer_key', v_row ->> 'offer_id'),
          tg_op, v_diff);
  return coalesce(new, old);
end
$$;

do $$
declare
  t text;
begin
  foreach t in array array['vendor_blackouts', 'blocked_customers', 'customer_overrides', 'flash_offers', 'flash_offer_vendors'] loop
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function private.audit()',
                   t || '_audit', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end
$$;

alter table public.tier_checks enable row level security;
revoke all on public.tier_checks from anon, authenticated;

create policy "own or admin" on public.vendor_blackouts
  for all to authenticated
  using (vendor_id = (select auth.uid()) or (select public.is_admin()))
  with check (vendor_id = (select auth.uid()) or (select public.is_admin()));

create policy "admin all" on public.blocked_customers
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin all" on public.customer_overrides
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "invited vendors read, admin all" on public.flash_offers
  for select to authenticated using (
    (select public.is_admin())
    or exists (select 1 from public.flash_offer_vendors fv where fv.offer_id = flash_offers.id and fv.vendor_id = (select auth.uid())));
create policy "admin writes" on public.flash_offers
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin deletes" on public.flash_offers
  for delete to authenticated using ((select public.is_admin()));
-- vendors answer through vendor_flash_respond(); the admin creates offers through admin_create_flash_offer()
create policy "own or admin read" on public.flash_offer_vendors
  for select to authenticated using (vendor_id = (select auth.uid()) or (select public.is_admin()));

revoke all on public.admin_customers from anon, authenticated;
grant select on public.admin_customers to authenticated;

revoke all on function private.num_setting(text) from public, anon;
revoke all on function private.customer_tier(text) from public, anon;
revoke all on function private.is_blocked(text, text) from public, anon;
revoke all on function private.quote_discount(uuid, text, text, date, timestamptz) from public, anon, authenticated;
revoke all on function private.flash_for(uuid, timestamptz) from public;
grant execute on function private.customer_tier(text) to authenticated, service_role;
grant execute on function private.is_blocked(text, text) to authenticated, service_role;
grant execute on function private.quote_discount(uuid, text, text, date, timestamptz) to service_role;
grant execute on function private.flash_for(uuid, timestamptz) to anon, authenticated, service_role;

revoke all on function public.vendor_blackout_dates(uuid, date, date) from public;
revoke all on function public.flash_live() from public;
revoke all on function public.vendor_flash_pct(uuid) from public;
revoke all on function public.admin_create_flash_offer(text, timestamptz, timestamptz, text[], numeric) from public, anon;
revoke all on function public.vendor_flash_respond(uuid, boolean, numeric) from public, anon;
revoke all on function public.booking_quote(uuid, text, text, date) from public, anon, authenticated;
revoke all on function public.admin_remove_discount(uuid, text) from public, anon;
revoke all on function public.admin_booking_stats(text) from public, anon;
grant execute on function public.vendor_blackout_dates(uuid, date, date) to anon, authenticated, service_role;
grant execute on function public.flash_live() to anon, authenticated, service_role;
grant execute on function public.vendor_flash_pct(uuid) to anon, authenticated, service_role;
grant execute on function public.admin_create_flash_offer(text, timestamptz, timestamptz, text[], numeric) to authenticated, service_role;
grant execute on function public.vendor_flash_respond(uuid, boolean, numeric) to authenticated, service_role;
grant execute on function public.booking_quote(uuid, text, text, date) to service_role;
grant execute on function public.admin_remove_discount(uuid, text) to authenticated, service_role;
grant execute on function public.admin_booking_stats(text) to authenticated, service_role;
grant execute on function public.search_vendors(text, text, jsonb, timestamptz, timestamptz, int, int) to anon, authenticated, service_role;
