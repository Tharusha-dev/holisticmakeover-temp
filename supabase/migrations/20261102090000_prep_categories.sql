-- Event prep vendors (physical fitness, mental fitness, skin care, dental care) now answer two linked
-- questions: a Category (for example "Personal trainer"), then for every chosen category one or more
-- of that category's Specialties (for example "Weight loss"). These are the final lists from MentSpire.
--
--   * The old "Specialties" question becomes "Category" (key provider_category).
--   * The old "Goals" question becomes "Specialties" (key specialty) and depends on Category: every
--     specialty option belongs to one category option, and a vendor can only hold a specialty when they
--     hold its category.
--   * A dependent question that is required needs at least one answer for each chosen parent option.
--
-- Old answers are carried over where there is a clear match; the rest are dropped with the old options.

-- ---------------------------------------------------------------------------
-- Dependent questions
-- ---------------------------------------------------------------------------

alter table public.attribute_defs
  add column parent_def_id smallint references public.attribute_defs (id) on delete restrict,
  add constraint attribute_defs_parent_not_self check (parent_def_id is distinct from id);

alter table public.attribute_options
  add column parent_option_id integer references public.attribute_options (id) on delete restrict;
create index attribute_options_parent_idx on public.attribute_options (parent_option_id) where parent_option_id is not null;

-- an option of a dependent question needs a parent from the parent question (same vendor type);
-- an option of an ordinary question has none
create function private.attribute_options_parent_check() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_parent_def smallint;
  p record;
begin
  select d.parent_def_id into v_parent_def from public.attribute_defs d where d.id = new.attribute_def_id;
  if v_parent_def is null then
    if new.parent_option_id is not null then
      raise exception 'this question does not depend on another' using errcode = '23514';
    end if;
    return new;
  end if;
  if new.parent_option_id is null then
    raise exception 'choose which option this one belongs to' using errcode = '23514';
  end if;
  select o.attribute_def_id, o.vendor_type_id into p from public.attribute_options o where o.id = new.parent_option_id;
  if p.attribute_def_id is distinct from v_parent_def or p.vendor_type_id is distinct from new.vendor_type_id then
    raise exception 'the parent option belongs to another question or vendor type' using errcode = '23514';
  end if;
  return new;
end
$$;
create trigger attribute_options_parent_check before insert or update of parent_option_id, attribute_def_id, vendor_type_id
  on public.attribute_options for each row execute function private.attribute_options_parent_check();

-- ---------------------------------------------------------------------------
-- The two questions
-- ---------------------------------------------------------------------------

update public.attribute_defs set key = 'provider_category', label = 'Category', kind = 'multi', required = true where key = 'specialty';
update public.attribute_defs
   set key = 'specialty', label = 'Specialties', kind = 'multi', required = true,
       parent_def_id = (select id from public.attribute_defs where key = 'provider_category')
 where key = 'goal';

-- old options are renamed out of the way, so new values never collide while answers move over
update public.attribute_options o set value = 'old_' || o.value
 where o.attribute_def_id in (select id from public.attribute_defs where key in ('provider_category', 'specialty'));

create temporary table prep_lists (type_key text, sort int, value text, label text, specialties text[]) on commit drop;
insert into prep_lists values
  ('physical_fitness', 1, 'gym_fitness_centre', 'Gym and fitness centre', array['Gym membership', 'Couples’ package', 'Women-only hours']),
  ('physical_fitness', 2, 'personal_trainer', 'Personal trainer', array['Weight loss', 'Strength', 'Toning', 'Wedding fitness', 'Home visits']),
  ('physical_fitness', 3, 'group_fitness', 'Group fitness classes', array['Zumba', 'Aerobics', 'Dance fitness', 'HIIT', 'Bootcamp']),
  ('physical_fitness', 4, 'dance_lessons', 'Wedding and first-dance lessons', array['Couple’s first dance', 'Family dance', 'Choreography']),
  ('physical_fitness', 5, 'running_club', 'Running club', array['5K', '10K', 'Half marathon', 'Beginners']),
  ('physical_fitness', 6, 'pilates_studio', 'Pilates studio', array['Mat', 'Reformer', 'Posture']),
  ('physical_fitness', 7, 'boxing_martial_arts', 'Boxing and martial arts', array['Boxing', 'Kickboxing', 'Karate', 'Self-defence']),
  ('physical_fitness', 8, 'swimming_coach', 'Swimming coach', array['Adults', 'Beginners', 'Fitness swimming']),
  ('physical_fitness', 9, 'nutritionist', 'Nutritionist and dietitian', array['Meal plans', 'Weight management', 'Couples’ plans']),
  ('physical_fitness', 10, 'physiotherapy', 'Physiotherapy and mobility', array['Injury recovery', 'Mobility', 'Posture']),
  ('mental_fitness', 1, 'yoga', 'Yoga studio or teacher', array['Hatha', 'Vinyasa', 'Prenatal', 'Couples’ yoga']),
  ('mental_fitness', 2, 'meditation_mindfulness', 'Meditation and mindfulness', array['Group classes', 'One-to-one tutoring', 'Online']),
  ('mental_fitness', 3, 'breathwork_sound', 'Breathwork and sound therapy', array['Breathwork', 'Sound bath', 'Relaxation']),
  ('mental_fitness', 4, 'wellbeing_coach', 'Wellbeing and confidence coach', array['Public speaking', 'Confidence', 'Stress management']),
  ('skin_care', 1, 'esthetician', 'Esthetician', array['Facials', 'Pre-event skin plan', 'Trials']),
  ('skin_care', 2, 'skin_clinic', 'Skin care clinic', array['Clinic treatments', 'Skin consultation']),
  ('skin_care', 3, 'spa_ayurveda', 'Spa and Ayurveda wellness', array['Ayurveda treatments', 'Massage', 'Body care']),
  ('skin_care', 4, 'hair_scalp', 'Hair and scalp care', array['Hair treatments', 'Scalp care', 'Hair health plans']),
  ('dental_care', 1, 'cosmetic_dentist', 'Cosmetic dentist', array['Smile design', 'Veneers', 'Bonding']),
  ('dental_care', 2, 'teeth_whitening', 'Teeth whitening', array['In-clinic whitening', 'Take-home kits']),
  ('dental_care', 3, 'orthodontist', 'Orthodontist', array['Braces', 'Clear aligners']);

insert into public.attribute_options (attribute_def_id, vendor_type_id, value, label, sort)
select d.id, t.id, l.value, l.label, l.sort
from prep_lists l
join public.vendor_types t on t.key = l.type_key
cross join public.attribute_defs d
where d.key = 'provider_category';

-- specialty values are prefixed with their category, so the same label can sit under two categories
insert into public.attribute_options (attribute_def_id, vendor_type_id, value, label, sort, parent_option_id)
select d.id, c.vendor_type_id,
       l.value || '_' || trim(both '_' from regexp_replace(lower(s.label), '[^a-z0-9]+', '_', 'g')),
       s.label, s.n, c.id
from prep_lists l
join public.vendor_types t on t.key = l.type_key
join public.attribute_options c on c.vendor_type_id = t.id and c.value = l.value
  and c.attribute_def_id = (select id from public.attribute_defs where key = 'provider_category')
cross join lateral unnest(l.specialties) with ordinality s(label, n)
cross join public.attribute_defs d
where d.key = 'specialty';

-- ---------------------------------------------------------------------------
-- Carry old answers over where they clearly match, then drop the old options
-- ---------------------------------------------------------------------------

create temporary table prep_map (type_key text, old_value text, new_value text) on commit drop;
insert into prep_map values
  -- old specialties -> categories
  ('physical_fitness', 'gym', 'gym_fitness_centre'),
  ('physical_fitness', 'personal_training', 'personal_trainer'),
  ('physical_fitness', 'strength', 'personal_trainer'),
  ('physical_fitness', 'weight_loss', 'personal_trainer'),
  ('physical_fitness', 'zumba', 'group_fitness'),
  ('physical_fitness', 'pilates', 'pilates_studio'),
  ('physical_fitness', 'boxing', 'boxing_martial_arts'),
  ('physical_fitness', 'swimming', 'swimming_coach'),
  ('physical_fitness', 'nutrition', 'nutritionist'),
  ('physical_fitness', 'rehab', 'physiotherapy'),
  ('mental_fitness', 'meditation', 'meditation_mindfulness'),
  ('mental_fitness', 'breathwork', 'breathwork_sound'),
  ('mental_fitness', 'stress_management', 'wellbeing_coach'),
  ('mental_fitness', 'life_coaching', 'wellbeing_coach'),
  ('skin_care', 'facials', 'esthetician'),
  ('skin_care', 'bridal_skin', 'esthetician'),
  ('skin_care', 'dermatology', 'skin_clinic'),
  ('skin_care', 'acne', 'skin_clinic'),
  ('skin_care', 'pigmentation', 'skin_clinic'),
  ('dental_care', 'cosmetic', 'cosmetic_dentist'),
  ('dental_care', 'orthodontics', 'orthodontist'),
  -- old goals -> specialties (kept only when the vendor has the category)
  ('physical_fitness', 'build_strength', 'personal_trainer_strength'),
  ('physical_fitness', 'lose_weight', 'personal_trainer_weight_loss'),
  ('physical_fitness', 'wedding_fitness', 'personal_trainer_wedding_fitness'),
  ('physical_fitness', 'recover_injury', 'physiotherapy_injury_recovery'),
  ('physical_fitness', 'get_flexible', 'physiotherapy_mobility'),
  ('mental_fitness', 'reduce_stress', 'wellbeing_coach_stress_management'),
  ('mental_fitness', 'build_confidence', 'wellbeing_coach_confidence'),
  ('dental_care', 'whitening', 'teeth_whitening_in_clinic_whitening'),
  ('dental_care', 'veneers', 'cosmetic_dentist_veneers'),
  ('dental_care', 'braces', 'orthodontist_braces');

-- categories first, so the specialties below find their parent
insert into public.vendor_attributes (vendor_id, attribute_option_id)
select distinct va.vendor_id, n.id
from public.vendor_attributes va
join public.attribute_options o on o.id = va.attribute_option_id
join public.attribute_defs d on d.id = o.attribute_def_id and d.key = 'provider_category'
join public.vendor_types t on t.id = o.vendor_type_id
join prep_map m on m.type_key = t.key and 'old_' || m.old_value = o.value
join public.attribute_options n on n.attribute_def_id = o.attribute_def_id and n.vendor_type_id = t.id and n.value = m.new_value
on conflict do nothing;

insert into public.vendor_attributes (vendor_id, attribute_option_id)
select distinct va.vendor_id, n.id
from public.vendor_attributes va
join public.attribute_options o on o.id = va.attribute_option_id
join public.attribute_defs d on d.id = o.attribute_def_id and d.key = 'specialty'
join public.vendor_types t on t.id = o.vendor_type_id
join prep_map m on m.type_key = t.key and 'old_' || m.old_value = o.value
join public.attribute_options n on n.attribute_def_id = o.attribute_def_id and n.vendor_type_id = t.id and n.value = m.new_value
where exists (select 1 from public.vendor_attributes p where p.vendor_id = va.vendor_id and p.attribute_option_id = n.parent_option_id)
on conflict do nothing;

delete from public.vendor_attributes va
using public.attribute_options o
where o.id = va.attribute_option_id and o.value like 'old\_%'
  and o.attribute_def_id in (select id from public.attribute_defs where key in ('provider_category', 'specialty'));
delete from public.attribute_options o
where o.value like 'old\_%'
  and o.attribute_def_id in (select id from public.attribute_defs where key in ('provider_category', 'specialty'));

-- ---------------------------------------------------------------------------
-- Vendor answers: a specialty needs its category
-- ---------------------------------------------------------------------------

create or replace function private.vendor_attributes_check() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_type smallint;
  o record;
begin
  select v.vendor_type_id into v_type from public.vendors v where v.id = new.vendor_id;
  select ao.attribute_def_id, ao.vendor_type_id, ao.parent_option_id, d.kind, d.key into o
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
  if o.parent_option_id is not null and not exists (
       select 1 from public.vendor_attributes va where va.vendor_id = new.vendor_id and va.attribute_option_id = o.parent_option_id) then
    raise exception 'answer % needs the answer it belongs to (for example its category) first', new.attribute_option_id using errcode = '23514';
  end if;
  return new;
end
$$;

-- Saves parent questions before the questions that depend on them, and drops answers whose parent
-- answer was removed.
create or replace function public.vendor_save_profile(p_vendor uuid, p jsonb) returns void
language plpgsql set search_path = '' as $$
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
    for k, vals in
      select a.key, a.value
      from jsonb_each(p -> 'attrs') a
      left join public.attribute_defs d on d.key = a.key
      order by d.parent_def_id is not null, a.key
    loop
      delete from public.vendor_attributes va
      using public.attribute_options o, public.attribute_defs d
      where va.vendor_id = p_vendor
        and o.id = va.attribute_option_id
        and d.id = o.attribute_def_id
        and d.key = k
        and o.value not in (select jsonb_array_elements_text(vals));
      -- answers that depend on a removed answer go with it
      delete from public.vendor_attributes va
      using public.attribute_options o
      where va.vendor_id = p_vendor
        and o.id = va.attribute_option_id
        and o.parent_option_id is not null
        and not exists (select 1 from public.vendor_attributes x where x.vendor_id = p_vendor and x.attribute_option_id = o.parent_option_id);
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

-- A required dependent question is missing while any chosen parent answer (that has visible options
-- under it) has no answer of its own.
create or replace function private.vendor_missing(p_vendor uuid) returns text[]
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
        and case
              when d.parent_def_id is null then not exists (
                select 1
                from public.vendor_attributes va
                join public.attribute_options o on o.id = va.attribute_option_id
                where va.vendor_id = v.id and o.attribute_def_id = d.id)
              else exists (
                select 1
                from public.vendor_attributes pa
                join public.attribute_options po on po.id = pa.attribute_option_id
                where pa.vendor_id = v.id and po.attribute_def_id = d.parent_def_id
                  and exists (select 1 from public.attribute_options c where c.parent_option_id = po.id and not c.hidden)
                  and not exists (
                    select 1
                    from public.vendor_attributes ca
                    join public.attribute_options co on co.id = ca.attribute_option_id
                    where ca.vendor_id = v.id and co.parent_option_id = po.id))
            end
    ), '{}'::text[])
  from public.vendors v
  where v.id = p_vendor
$$;

revoke all on function private.attribute_options_parent_check() from public, anon, authenticated;
