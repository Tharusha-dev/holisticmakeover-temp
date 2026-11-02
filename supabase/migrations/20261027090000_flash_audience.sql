-- Flash offers no longer go to every vendor by default. The admin picks who is invited:
--
--   types    vendors of the chosen vendor types (the default in the form)
--   vendors  only the vendors the admin picked by name
--   groups   every vendor in the chosen groups (the old behaviour, now an explicit option)
--
-- Only event services and event prep vendors can be invited (vendor support has no member discounts),
-- and suspended vendors never are. `groups` keeps holding the groups the invited vendors belong to.

alter table public.flash_offers
  add column audience text not null default 'groups' check (audience in ('groups', 'types', 'vendors'));

drop function public.admin_create_flash_offer(text, timestamptz, timestamptz, text[], numeric);

create function public.admin_create_flash_offer(
  p_name text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_max_pct numeric,
  p_audience text,
  p_groups text[] default '{}',
  p_type_ids int[] default '{}',
  p_vendor_ids uuid[] default '{}'
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_vendors uuid[];
  v_groups text[];
begin
  if not public.is_admin() then
    raise exception 'only the admin can do this' using errcode = '42501';
  end if;
  if p_starts_at <= now() then
    raise exception 'the offer must start in the future, so vendors have time to join' using errcode = '22023';
  end if;
  if p_audience is null or p_audience not in ('groups', 'types', 'vendors') then
    raise exception 'choose who to invite' using errcode = '22023';
  end if;

  select array_agg(v.id), array_agg(distinct c.key)
    into v_vendors, v_groups
  from public.vendors v
  join public.vendor_types t on t.id = v.vendor_type_id
  join public.categories c on c.id = t.category_id
  where not v.suspended
    and c.key in ('event_services', 'event_prep')
    and case p_audience
          when 'groups' then c.key = any (coalesce(p_groups, '{}'))
          when 'types' then t.id = any (coalesce(p_type_ids, '{}'))
          else v.id = any (coalesce(p_vendor_ids, '{}'))
        end;

  if v_vendors is null then
    raise exception 'no vendors match, so nobody would be invited' using errcode = '22023';
  end if;

  insert into public.flash_offers (name, starts_at, ends_at, groups, max_pct, audience, created_by)
  values (btrim(p_name), p_starts_at, p_ends_at, v_groups, p_max_pct, p_audience, (select auth.uid()))
  returning id into v_id;
  insert into public.flash_offer_vendors (offer_id, vendor_id)
  select v_id, unnest(v_vendors);
  return v_id;
end
$$;

revoke all on function public.admin_create_flash_offer(text, timestamptz, timestamptz, numeric, text, text[], int[], uuid[]) from public, anon;
grant execute on function public.admin_create_flash_offer(text, timestamptz, timestamptz, numeric, text, text[], int[], uuid[]) to authenticated, service_role;
