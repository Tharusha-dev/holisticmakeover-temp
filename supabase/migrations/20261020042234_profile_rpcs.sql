-- Atomic profile writes. These run as the caller (security invoker), so RLS decides whose rows change.

-- p keys are all optional: display_name, phone, bio, gender, links, location_ids, language_ids,
-- attrs {def_key: [values]} (only the questions present are replaced).
create function public.vendor_save_profile(p_vendor uuid, p jsonb) returns void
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
    links = case when p ? 'links' then p -> 'links' else v.links end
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

create function public.vendor_reorder_images(p_vendor uuid, p_ids uuid[]) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if p_vendor is null or not (p_vendor = (select auth.uid()) or public.is_admin()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.vendor_images i
     set sort = x.n
    from unnest(p_ids) with ordinality as x (id, n)
   where i.id = x.id and i.vendor_id = p_vendor and i.kind = 'portfolio';
end
$$;

-- Admin only: move a vendor to another type, dropping answers that no longer apply.
create function public.admin_change_vendor_type(p_vendor uuid, p_type smallint) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  t record;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select vt.id, vt.price_plan_id, vt.has_gender, vt.extended_languages, c.allows_online into t
  from public.vendor_types vt join public.categories c on c.id = vt.category_id
  where vt.id = p_type;
  if t.id is null then
    raise exception 'unknown vendor type' using errcode = 'P0002';
  end if;

  delete from public.vendor_attributes va
  using public.attribute_options o
  where va.vendor_id = p_vendor
    and o.id = va.attribute_option_id
    and ((o.vendor_type_id is not null and o.vendor_type_id <> p_type)
         or not exists (select 1 from public.type_attributes ta
                        where ta.vendor_type_id = p_type and ta.attribute_def_id = o.attribute_def_id));

  if not t.extended_languages then
    delete from public.vendor_languages vl using public.languages l
    where vl.vendor_id = p_vendor and l.id = vl.language_id and l.extended;
  end if;
  if not t.allows_online then
    delete from public.vendor_locations vl using public.locations l
    where vl.vendor_id = p_vendor and l.id = vl.location_id and l.is_online;
  end if;

  update public.vendors v
     set vendor_type_id = p_type,
         plan_id = t.price_plan_id,
         gender = case when t.has_gender then v.gender end
   where v.id = p_vendor;
end
$$;

revoke execute on function public.vendor_save_profile(uuid, jsonb) from public, anon;
revoke execute on function public.vendor_reorder_images(uuid, uuid[]) from public, anon;
revoke execute on function public.admin_change_vendor_type(uuid, smallint) from public, anon;
grant execute on function public.vendor_save_profile(uuid, jsonb) to authenticated, service_role;
grant execute on function public.vendor_reorder_images(uuid, uuid[]) to authenticated, service_role;
grant execute on function public.admin_change_vendor_type(uuid, smallint) to authenticated, service_role;
