-- Vendor usernames: a unique, social-media-style handle chosen at sign-up, used in /v/<username>.
-- Lowercase letters, numbers, ".", "_" and "-"; 3 to 30 characters; starts and ends with a letter or number.
-- Vendors may change their own username; uniqueness is enforced by the unique constraint.

drop view public.vendor_public;
drop view public.admin_vendor_list;
drop function public.search_vendors(text, text, jsonb, timestamptz, timestamptz, int, int);

alter table public.vendors rename column slug to username;
alter table public.vendors rename constraint vendors_slug_key to vendors_username_key;
alter table public.vendors drop constraint vendors_slug_check;

create function private.is_valid_username(u text) returns boolean
language sql immutable set search_path = '' as $$
  select u ~ '^[a-z0-9]([a-z0-9._-]{1,28})[a-z0-9]$'
$$;
grant execute on function private.is_valid_username(text) to anon, authenticated, service_role;

-- existing vendors: their name-based handle already fits; normalise anything that does not
update public.vendors v
   set username = left(regexp_replace(regexp_replace(lower(v.username), '[^a-z0-9._-]+', '-', 'g'), '^[^a-z0-9]+|[^a-z0-9]+$', '', 'g'), 30)
 where not private.is_valid_username(v.username);

alter table public.vendors add constraint vendors_username_check check (private.is_valid_username(username));

-- the username chosen during sign-up, kept with the other draft details
alter table public.signup_drafts add column username text check (username is null or private.is_valid_username(username));

create or replace function private.vendors_guard() returns trigger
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
     or new.created_at is distinct from old.created_at then
    raise exception 'only the admin can change this field' using errcode = '42501';
  end if;
  return new;
end
$$;

create view public.vendor_public with (security_invoker = true) as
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
  v.updated_at
from public.vendors v
join public.vendor_types t on t.id = v.vendor_type_id
join public.categories c on c.id = t.category_id
where private.vendor_is_live(v.id);


create view public.admin_vendor_list with (security_invoker = true) as
select
  v.id,
  v.username,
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
  username text,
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
    count(*) over ()
  from matched m
  order by m.verified desc, m.completeness desc, m.created_at desc
  limit least(greatest(p_page_size, 1), 50)
  offset (greatest(p_page, 1) - 1) * least(greatest(p_page_size, 1), 50)
$$;


revoke all on public.vendor_public from anon, authenticated;
grant select on public.vendor_public to anon, authenticated;
revoke all on public.admin_vendor_list from anon, authenticated;
grant select on public.admin_vendor_list to authenticated;
grant execute on function public.search_vendors(text, text, jsonb, timestamptz, timestamptz, int, int) to anon, authenticated, service_role;

-- anonymous column grant follows the rename automatically; keep it explicit
grant select (username) on public.vendors to anon;
