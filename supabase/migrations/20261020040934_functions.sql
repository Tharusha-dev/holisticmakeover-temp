-- Functions, views and triggers. Business rules live here so every caller gets the same answer.

-- ---------------------------------------------------------------------------
-- Time helpers (Asia/Colombo)
-- ---------------------------------------------------------------------------

create function private.colombo_today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Colombo')::date
$$;

create function private.day_start(p_day date) returns timestamptz
language sql immutable set search_path = '' as $$
  select p_day::timestamp at time zone 'Asia/Colombo'
$$;

-- ---------------------------------------------------------------------------
-- Roles
-- ---------------------------------------------------------------------------

-- The single admin is marked with app_metadata.role = 'admin', which only the service role can set.
create function public.is_admin() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin', false)
$$;

create function private.is_privileged_role() returns boolean
language sql stable set search_path = '' as $$
  select current_user in ('postgres', 'service_role', 'supabase_admin')
$$;

-- ---------------------------------------------------------------------------
-- Vendor completeness and status (computed, never stored)
-- ---------------------------------------------------------------------------

-- Missing required items, e.g. {bio, locations, attr:venue_type}. Empty means complete.
create function private.vendor_missing(p_vendor uuid) returns text[]
language sql stable security definer set search_path = '' as $$
  select array_remove(array[
      case when coalesce(btrim(v.bio), '') = '' then 'bio' end,
      case when not exists (select 1 from public.vendor_locations l where l.vendor_id = v.id) then 'locations' end,
      case when not exists (select 1 from public.vendor_languages l where l.vendor_id = v.id) then 'languages' end,
      case when not exists (select 1 from public.vendor_images i where i.vendor_id = v.id and i.kind = 'profile') then 'profile_picture' end
    ]::text[], null)
    || coalesce((
      select array_agg('attr:' || d.key order by ta.sort)
      from public.type_attributes ta
      join public.attribute_defs d on d.id = ta.attribute_def_id
      where ta.vendor_type_id = v.vendor_type_id
        and coalesce(ta.required, d.required)
        and not exists (
          select 1
          from public.vendor_attributes va
          join public.attribute_options o on o.id = va.attribute_option_id
          where va.vendor_id = v.id and o.attribute_def_id = d.id
        )
    ), '{}'::text[])
  from public.vendors v
  where v.id = p_vendor
$$;

create function private.vendor_status(p_vendor uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when v.suspended then 'suspended'
    when v.email_confirmed_at is null then 'pending_email'
    when v.listing_paid_until is null then 'pending_payment'
    when v.listing_paid_until <= now() then 'expired'
    when cardinality(private.vendor_missing(v.id)) > 0 then 'incomplete'
    else 'live'
  end
  from public.vendors v
  where v.id = p_vendor
$$;

create function private.vendor_is_live(p_vendor uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.vendor_status(p_vendor) = 'live', false)
$$;

-- Dashboard overview for the signed-in vendor (or the admin): status, missing items, view count.
create function public.vendor_overview(p_vendor uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_vendor is distinct from (select auth.uid()) and not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'status', private.vendor_status(p_vendor),
    'missing', to_jsonb(private.vendor_missing(p_vendor)),
    'profile_views', (select count(*) from public.analytics_events e where e.vendor_id = p_vendor and e.type = 'profile_view'),
    'profile_views_30d', (select count(*) from public.analytics_events e
                          where e.vendor_id = p_vendor and e.type = 'profile_view' and e.created_at > now() - interval '30 days')
  );
end
$$;

-- ---------------------------------------------------------------------------
-- Public vendor view: live vendors only, public columns only
-- ---------------------------------------------------------------------------

create view public.vendor_public with (security_invoker = true) as
select
  v.id,
  v.slug,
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
  v.updated_at
from public.vendors v
join public.vendor_types t on t.id = v.vendor_type_id
join public.categories c on c.id = t.category_id
where private.vendor_is_live(v.id);

-- Admin vendor list with computed status
create view public.admin_vendor_list with (security_invoker = true) as
select
  v.id,
  v.slug,
  v.display_name,
  v.email,
  v.phone,
  v.verified,
  v.verified_at,
  v.suspended,
  v.listing_paid_until,
  v.email_confirmed_at,
  v.created_at,
  v.vendor_type_id,
  t.key as type_key,
  t.name as type_name,
  c.key as category_key,
  c.name as category_name,
  private.vendor_status(v.id) as status,
  coalesce((select array_agg(vl.location_id) from public.vendor_locations vl where vl.vendor_id = v.id), '{}') as location_ids
from public.vendors v
join public.vendor_types t on t.id = v.vendor_type_id
join public.categories c on c.id = t.category_id;

-- ---------------------------------------------------------------------------
-- Availability
-- ---------------------------------------------------------------------------

-- Every blocked range (one-off blocks and expanded weekly rules) that touches [p_from, p_to).
create function private.busy_ranges(p_vendor uuid, p_from timestamptz, p_to timestamptz)
returns setof tstzrange
language sql stable security definer set search_path = '' as $$
  select tstzrange(b.starts_at, b.ends_at)
  from public.availability_blocks b
  where b.vendor_id = p_vendor
    and tstzrange(b.starts_at, b.ends_at) && tstzrange(p_from, p_to)
  union all
  select tstzrange((x.d + r.start_time) at time zone 'Asia/Colombo', (x.d + r.end_time) at time zone 'Asia/Colombo')
  from generate_series(
         (p_from at time zone 'Asia/Colombo')::date,
         (p_to at time zone 'Asia/Colombo')::date,
         interval '1 day') g(ts)
  cross join lateral (select g.ts::date as d) x
  join public.availability_rules r
    on r.vendor_id = p_vendor
   and r.weekday = extract(dow from x.d)
   and x.d >= r.valid_from
   and (r.valid_to is null or x.d <= r.valid_to)
  where not exists (select 1 from public.availability_rule_exceptions e where e.rule_id = r.id and e.day = x.d)
    and p_to - p_from <= interval '800 days'
$$;

-- True when no block or weekly rule overlaps [p_starts_at, p_ends_at). Booking requests never block time.
create function public.vendor_is_free(p_vendor uuid, p_starts_at timestamptz, p_ends_at timestamptz)
returns boolean
language sql stable security definer set search_path = '' as $$
  select p_starts_at < p_ends_at
     and not exists (
       select 1 from private.busy_ranges(p_vendor, p_starts_at, p_ends_at) r
       where r && tstzrange(p_starts_at, p_ends_at)
     )
$$;

-- Free windows per day as [["HH:MM","HH:MM"], ...] for the customer's date and time pickers.
-- Only live vendors are visible to customers; vendors and the admin can read their own.
create function public.vendor_free_windows(p_vendor uuid, p_from date, p_to date)
returns table (day date, free jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_to < p_from or p_to - p_from > 62 then
    raise exception 'range too long' using errcode = '22023';
  end if;
  if not (private.vendor_is_live(p_vendor) or p_vendor = (select auth.uid()) or public.is_admin()) then
    return;
  end if;
  return query
  with busy as (
    select coalesce(range_agg(r), '{}'::tstzmultirange) as m
    from private.busy_ranges(p_vendor, private.day_start(p_from), private.day_start(p_to + 1)) r
  )
  select d.day,
    coalesce((
      select jsonb_agg(jsonb_build_array(
               to_char(lower(x) at time zone 'Asia/Colombo', 'HH24:MI'),
               case when upper(x) >= private.day_start(d.day + 1) then '24:00'
                    else to_char(upper(x) at time zone 'Asia/Colombo', 'HH24:MI') end)
             order by lower(x))
      from unnest(tstzmultirange(tstzrange(private.day_start(d.day), private.day_start(d.day + 1))) - (select m from busy)) x
    ), '[]'::jsonb)
  from (select g::date as day from generate_series(p_from, p_to, interval '1 day') g) d
  order by d.day;
end
$$;

-- Merge overlapping or touching blocks on one day; a block covering the whole day becomes all-day.
create function private.merge_day(p_vendor uuid, p_day date) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  ds timestamptz := private.day_start(p_day);
  de timestamptz := private.day_start(p_day + 1);
  m tstzmultirange;
  has_all_day boolean;
  r tstzrange;
begin
  select range_agg(tstzrange(b.starts_at, b.ends_at)), bool_or(b.all_day)
    into m, has_all_day
  from public.availability_blocks b
  where b.vendor_id = p_vendor and b.starts_at >= ds and b.ends_at <= de;

  if m is null then
    return;
  end if;

  delete from public.availability_blocks b
  where b.vendor_id = p_vendor and b.starts_at >= ds and b.ends_at <= de;

  if has_all_day or m = tstzmultirange(tstzrange(ds, de)) then
    insert into public.availability_blocks (vendor_id, starts_at, ends_at, all_day) values (p_vendor, ds, de, true);
    return;
  end if;

  for r in select unnest(m) loop
    insert into public.availability_blocks (vendor_id, starts_at, ends_at, all_day)
    values (p_vendor, lower(r), upper(r), false);
  end loop;
end
$$;

-- One entry point for the calendar: block whole days, add slots, replace slots or clear days.
-- p_slots is [["HH:MM","HH:MM"], ...] in Colombo time, 30-minute steps, end may be 24:00.
create function public.availability_apply(p_vendor uuid, p_days date[], p_action text, p_slots jsonb default '[]'::jsonb)
returns void
language plpgsql security invoker set search_path = '' as $$
declare
  d date;
  s jsonb;
  st time;
  en time;
  today date := private.colombo_today();
  horizon_months int := coalesce((select (value #>> '{}')::int from public.settings where key = 'booking_horizon_months'), 24);
  ds timestamptz;
  de timestamptz;
begin
  if p_vendor is null or not (p_vendor = (select auth.uid()) or public.is_admin()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_action not in ('block_day', 'add_slots', 'set_slots', 'clear') then
    raise exception 'unknown action %', p_action using errcode = '22023';
  end if;
  if coalesce(array_length(p_days, 1), 0) = 0 or array_length(p_days, 1) > 800 then
    raise exception 'choose between 1 and 800 days' using errcode = '22023';
  end if;
  if p_action in ('add_slots', 'set_slots') then
    if jsonb_typeof(p_slots) <> 'array' or jsonb_array_length(p_slots) > 48 then
      raise exception 'invalid slots' using errcode = '22023';
    end if;
    if p_action = 'add_slots' and jsonb_array_length(p_slots) = 0 then
      raise exception 'add at least one slot' using errcode = '22023';
    end if;
    for s in select * from jsonb_array_elements(p_slots) loop
      if jsonb_typeof(s) <> 'array' or jsonb_array_length(s) <> 2
         or (s ->> 0) !~ '^([01][0-9]|2[0-3]):(00|30)$'
         or (s ->> 1) !~ '^(([01][0-9]|2[0-3]):(00|30)|24:00)$'
         or (s ->> 1)::time <= (s ->> 0)::time and (s ->> 1) <> '24:00' then
        raise exception 'invalid slot %', s using errcode = '22023';
      end if;
    end loop;
  end if;

  foreach d in array p_days loop
    if d < today then
      raise exception 'past dates are read-only' using errcode = '22023';
    end if;
    if d > (today + make_interval(months => horizon_months))::date then
      raise exception 'date is beyond the booking horizon' using errcode = '22023';
    end if;
    ds := private.day_start(d);
    de := private.day_start(d + 1);

    if p_action in ('block_day', 'set_slots', 'clear') then
      delete from public.availability_blocks b
      where b.vendor_id = p_vendor and b.starts_at >= ds and b.ends_at <= de;
    end if;

    if p_action = 'block_day' then
      insert into public.availability_blocks (vendor_id, starts_at, ends_at, all_day) values (p_vendor, ds, de, true);
    elsif p_action in ('add_slots', 'set_slots') then
      for s in select * from jsonb_array_elements(p_slots) loop
        st := (s ->> 0)::time;
        en := (s ->> 1)::time;
        insert into public.availability_blocks (vendor_id, starts_at, ends_at, all_day)
        values (p_vendor, (d + st) at time zone 'Asia/Colombo', (d + en) at time zone 'Asia/Colombo', false);
      end loop;
      perform private.merge_day(p_vendor, d);
    end if;
  end loop;
end
$$;

-- ---------------------------------------------------------------------------
-- Search (section 12)
-- ---------------------------------------------------------------------------

-- p_filters: {q, location (id), online (bool), language (id), gender, verified_only, attrs: {def_key: [values]}}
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
  slug text,
  display_name text,
  type_key text,
  type_name text,
  verified boolean,
  profile_image_id text,
  locations text[],
  languages text[],
  highlights text[],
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
      case when jsonb_typeof(p_filters -> 'attrs') = 'object' then p_filters -> 'attrs' else '{}'::jsonb end as attrs
  ),
  pat as (
    select '%' || replace(replace(replace(f.q, '\', '\\'), '%', '\%'), '_', '\_') || '%' as like_q from f
  ),
  matched as (
    select
      vp.*,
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
    m.id, m.slug, m.display_name, m.type_key, m.type_name, m.verified, m.profile_image_id,
    array(select l.name from public.vendor_locations vl join public.locations l on l.id = vl.location_id
          where vl.vendor_id = m.id order by l.is_online, l.sort limit 3),
    array(select lg.name from public.vendor_languages vg join public.languages lg on lg.id = vg.language_id
          where vg.vendor_id = m.id order by lg.sort),
    array(select o.label from public.vendor_attributes va
          join public.attribute_options o on o.id = va.attribute_option_id
          join public.type_attributes ta on ta.attribute_def_id = o.attribute_def_id and ta.vendor_type_id = m.vendor_type_id
          where va.vendor_id = m.id
          order by ta.sort, o.sort limit 3),
    count(*) over ()
  from matched m
  order by m.verified desc, m.completeness desc, m.created_at desc
  limit least(greatest(p_page_size, 1), 50)
  offset (greatest(p_page, 1) - 1) * least(greatest(p_page_size, 1), 50)
$$;

-- ---------------------------------------------------------------------------
-- Admin analytics (section 9, basic v1)
-- ---------------------------------------------------------------------------

create function public.admin_analytics() returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  wk timestamptz[];
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select array_agg(w order by w) into wk
  from generate_series(
    date_trunc('week', now() at time zone 'Asia/Colombo') - interval '11 weeks',
    date_trunc('week', now() at time zone 'Asia/Colombo'),
    interval '1 week') w;

  return jsonb_build_object(
    'weeks', (select jsonb_agg(to_char(w, 'YYYY-MM-DD')) from unnest(wk) w),
    'vendors_total', (select count(*) from public.vendors),
    'vendors_by_status', (
      select coalesce(jsonb_object_agg(s, n), '{}') from (
        select private.vendor_status(v.id) s, count(*) n from public.vendors v group by 1) x),
    'vendors_verified', (
      select jsonb_build_object('verified', count(*) filter (where verified), 'unverified', count(*) filter (where not verified))
      from public.vendors),
    'vendors_by_category', (
      select coalesce(jsonb_agg(jsonb_build_object('label', name, 'total', total, 'live', live) order by sort), '[]') from (
        select c.name, c.sort, count(v.id) total, count(v.id) filter (where private.vendor_is_live(v.id)) live
        from public.categories c
        left join public.vendor_types t on t.category_id = c.id
        left join public.vendors v on v.vendor_type_id = t.id
        group by c.id) x),
    'vendors_by_type', (
      select coalesce(jsonb_agg(jsonb_build_object('label', name, 'total', total, 'live', live) order by csort, sort), '[]') from (
        select t.name, t.sort, c.sort csort, count(v.id) total, count(v.id) filter (where private.vendor_is_live(v.id)) live
        from public.vendor_types t
        join public.categories c on c.id = t.category_id
        left join public.vendors v on v.vendor_type_id = t.id
        group by t.id, c.sort) x),
    'live_by_location', (
      select coalesce(jsonb_agg(jsonb_build_object('label', name, 'live', live) order by live desc, name), '[]') from (
        select l.name, count(*) live
        from public.vendor_locations vl
        join public.locations l on l.id = vl.location_id
        where private.vendor_is_live(vl.vendor_id)
        group by l.id
        order by 2 desc
        limit 15) x),
    'signups_per_week', (
      select jsonb_agg((select count(*) from public.vendors v
                        where date_trunc('week', v.created_at at time zone 'Asia/Colombo') = w) order by w)
      from unnest(wk) w),
    'requests_per_week', (
      select jsonb_agg((select count(*) from public.booking_requests b
                        where date_trunc('week', b.created_at at time zone 'Asia/Colombo') = w) order by w)
      from unnest(wk) w),
    'views_per_week', (
      select jsonb_agg((select count(*) from public.analytics_events e
                        where e.type = 'profile_view' and date_trunc('week', e.created_at at time zone 'Asia/Colombo') = w) order by w)
      from unnest(wk) w),
    'searches_per_week', (
      select jsonb_agg((select count(*) from public.analytics_events e
                        where e.type = 'search' and date_trunc('week', e.created_at at time zone 'Asia/Colombo') = w) order by w)
      from unnest(wk) w),
    'requests_total', (select count(*) from public.booking_requests),
    'requests_by_category', (
      select coalesce(jsonb_agg(jsonb_build_object('label', name, 'n', n) order by sort), '[]') from (
        select c.name, c.sort, count(b.id) n
        from public.categories c
        left join public.vendor_types t on t.category_id = c.id
        left join public.vendors v on v.vendor_type_id = t.id
        left join public.booking_requests b on b.vendor_id = v.id
        group by c.id) x),
    'vendor_funnel', (
      select coalesce(jsonb_agg(x order by x.views desc, x.requests desc), '[]') from (
        select v.id, v.display_name as name,
          (select count(*) from public.analytics_events e where e.vendor_id = v.id and e.type = 'profile_view') views,
          (select count(*) from public.analytics_events e where e.vendor_id = v.id and e.type = 'profile_view'
             and e.created_at > now() - interval '7 days') views_7d,
          (select count(*) from public.analytics_events e where e.vendor_id = v.id and e.type = 'book_click') clicks,
          (select count(*) from public.booking_requests b where b.vendor_id = v.id) requests
        from public.vendors v
        order by 3 desc, 6 desc
        limit 25) x),
    'searches_by_category', (
      select coalesce(jsonb_agg(jsonb_build_object('label', name, 'n', n, 'zero', zero) order by sort), '[]') from (
        select c.name, c.sort, count(e.id) n, count(e.id) filter (where e.result_count = 0) zero
        from public.categories c
        left join public.analytics_events e on e.category_id = c.id and e.type = 'search'
        group by c.id) x),
    'zero_result_searches', (select count(*) from public.analytics_events where type = 'search' and result_count = 0),
    'top_filters', (
      select coalesce(jsonb_agg(jsonb_build_object('label', k, 'n', n) order by n desc), '[]') from (
        select k, count(*) n
        from public.analytics_events e
        cross join lateral jsonb_object_keys(coalesce(e.filters, '{}'::jsonb)) k
        where e.type = 'search'
        group by k
        order by 2 desc
        limit 12) x),
    'expiring_soon', (
      select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'name', v.display_name, 'until', v.listing_paid_until)
                                order by v.listing_paid_until), '[]')
      from public.vendors v
      where v.listing_paid_until between now() and now() + interval '30 days')
  );
end
$$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end
$$;

create trigger vendors_updated_at before update on public.vendors
  for each row execute function private.set_updated_at();
create trigger signup_drafts_updated_at before update on public.signup_drafts
  for each row execute function private.set_updated_at();

-- Mirror the auth user's email confirmation onto a new vendor row.
create function private.vendors_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select u.email_confirmed_at into new.email_confirmed_at from auth.users u where u.id = new.id;
  new.verified := false;
  new.verified_at := null;
  return new;
end
$$;
create trigger vendors_before_insert before insert on public.vendors
  for each row execute function private.vendors_before_insert();

-- Vendors may not change their verification, suspension, listing period, plan, type, email or slug.
create function private.vendors_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if private.is_privileged_role() or public.is_admin() then
    if new.verified is distinct from old.verified then
      new.verified_at := case when new.verified then now() end;
    end if;
    return new;
  end if;
  if new.verified is distinct from old.verified
     or new.verified_at is distinct from old.verified_at
     or new.suspended is distinct from old.suspended
     or new.listing_paid_until is distinct from old.listing_paid_until
     or new.vendor_type_id is distinct from old.vendor_type_id
     or new.plan_id is distinct from old.plan_id
     or new.email is distinct from old.email
     or new.email_confirmed_at is distinct from old.email_confirmed_at
     or new.slug is distinct from old.slug
     or new.created_at is distinct from old.created_at then
    raise exception 'only the admin can change this field' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger vendors_guard before update on public.vendors
  for each row execute function private.vendors_guard();

-- Keep vendors.email and email_confirmed_at in step with auth.users.
create function private.sync_auth_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.vendors v
     set email = new.email,
         email_confirmed_at = new.email_confirmed_at
   where v.id = new.id
     and (v.email is distinct from new.email or v.email_confirmed_at is distinct from new.email_confirmed_at);
  return new;
end
$$;
create trigger on_auth_user_updated after update of email, email_confirmed_at on auth.users
  for each row execute function private.sync_auth_user();

-- An attribute option must belong to a question of the vendor's type; single questions take one answer.
create function private.vendor_attributes_check() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_type smallint;
  o record;
begin
  select v.vendor_type_id into v_type from public.vendors v where v.id = new.vendor_id;
  select ao.attribute_def_id, ao.vendor_type_id, d.kind, d.key into o
  from public.attribute_options ao join public.attribute_defs d on d.id = ao.attribute_def_id
  where ao.id = new.attribute_option_id;
  if o.vendor_type_id is not null and o.vendor_type_id <> v_type then
    raise exception 'option % is not offered to this vendor type', new.attribute_option_id using errcode = '23514';
  end if;
  if not exists (select 1 from public.type_attributes ta where ta.vendor_type_id = v_type and ta.attribute_def_id = o.attribute_def_id) then
    raise exception 'question % does not apply to this vendor type', o.key using errcode = '23514';
  end if;
  if o.kind = 'single' and exists (
       select 1 from public.vendor_attributes va
       join public.attribute_options x on x.id = va.attribute_option_id
       where va.vendor_id = new.vendor_id and x.attribute_def_id = o.attribute_def_id
         and va.attribute_option_id <> new.attribute_option_id) then
    raise exception 'question % takes one answer', o.key using errcode = '23514';
  end if;
  return new;
end
$$;
create trigger vendor_attributes_check before insert or update on public.vendor_attributes
  for each row execute function private.vendor_attributes_check();

create function private.vendor_languages_check() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.languages l where l.id = new.language_id and l.extended)
     and not exists (select 1 from public.vendors v join public.vendor_types t on t.id = v.vendor_type_id
                     where v.id = new.vendor_id and t.extended_languages) then
    raise exception 'this language is only offered to academies' using errcode = '23514';
  end if;
  return new;
end
$$;
create trigger vendor_languages_check before insert or update on public.vendor_languages
  for each row execute function private.vendor_languages_check();

create function private.vendor_locations_check() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.locations l where l.id = new.location_id and l.is_online)
     and not exists (select 1 from public.vendors v
                     join public.vendor_types t on t.id = v.vendor_type_id
                     join public.categories c on c.id = t.category_id
                     where v.id = new.vendor_id and c.allows_online) then
    raise exception 'online is only offered to Event Prep and Vendor Support' using errcode = '23514';
  end if;
  return new;
end
$$;
create trigger vendor_locations_check before insert or update on public.vendor_locations
  for each row execute function private.vendor_locations_check();

-- One profile picture (unique index) and at most five portfolio images.
create function private.vendor_images_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.kind = 'portfolio' and (
       select count(*) from public.vendor_images i
       where i.vendor_id = new.vendor_id and i.kind = 'portfolio' and i.id <> new.id) >= 5 then
    raise exception 'a vendor can have at most 5 portfolio images' using errcode = '23514';
  end if;
  return new;
end
$$;
create trigger vendor_images_limit before insert or update of kind, vendor_id on public.vendor_images
  for each row execute function private.vendor_images_limit();

-- Reference numbers like EV-2026-000123
create function private.booking_ref() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.ref_no := 'EV-' || to_char(now() at time zone 'Asia/Colombo', 'YYYY') || '-'
                || lpad(nextval('public.booking_ref_seq')::text, 6, '0');
  return new;
end
$$;
create trigger booking_requests_ref before insert on public.booking_requests
  for each row execute function private.booking_ref();

-- Option lists: never delete an option that a vendor has chosen (the FK also refuses).
create function private.option_in_use_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.vendor_attributes va where va.attribute_option_id = old.id) then
    raise exception 'this option is in use; hide it instead' using errcode = '23503';
  end if;
  return old;
end
$$;
create trigger attribute_options_in_use before delete on public.attribute_options
  for each row execute function private.option_in_use_guard();

-- Audit log: who changed what and when, for admin and vendor edits.
create function private.audit() returns trigger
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
          coalesce(v_row ->> 'id', v_row ->> 'vendor_id', v_row ->> 'key', v_row ->> 'rule_id'),
          tg_op, v_diff);
  return coalesce(new, old);
end
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'vendors', 'vendor_attributes', 'vendor_locations', 'vendor_languages', 'vendor_images',
    'availability_blocks', 'availability_rules', 'availability_rule_exceptions', 'payments',
    'attribute_options', 'locations', 'languages', 'admin_notification_emails', 'settings', 'price_plans'
  ] loop
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function private.audit()',
                   t || '_audit', t);
  end loop;
end
$$;

-- ---------------------------------------------------------------------------
-- Function privileges: nothing is callable by default
-- ---------------------------------------------------------------------------

revoke all on all functions in schema private from public, anon, authenticated;
revoke execute on function public.vendor_overview(uuid) from public, anon;
revoke execute on function public.availability_apply(uuid, date[], text, jsonb) from public, anon;
revoke execute on function public.admin_analytics() from public, anon;

grant execute on function private.colombo_today() to anon, authenticated, service_role;
grant execute on function private.day_start(date) to anon, authenticated, service_role;
grant execute on function private.is_privileged_role() to anon, authenticated, service_role;
grant execute on function private.vendor_is_live(uuid) to anon, authenticated, service_role;
grant execute on function private.vendor_status(uuid) to authenticated, service_role;
grant execute on function private.vendor_missing(uuid) to authenticated, service_role;
grant execute on function private.merge_day(uuid, date) to authenticated, service_role;
grant execute on function private.busy_ranges(uuid, timestamptz, timestamptz) to service_role;

grant execute on function public.vendor_overview(uuid) to authenticated, service_role;
grant execute on function public.availability_apply(uuid, date[], text, jsonb) to authenticated, service_role;
grant execute on function public.admin_analytics() to authenticated, service_role;
grant execute on function public.search_vendors(text, text, jsonb, timestamptz, timestamptz, int, int) to anon, authenticated, service_role;
grant execute on function public.vendor_is_free(uuid, timestamptz, timestamptz) to anon, authenticated, service_role;
grant execute on function public.vendor_free_windows(uuid, date, date) to anon, authenticated, service_role;
grant execute on function public.is_admin() to anon, authenticated, service_role;
