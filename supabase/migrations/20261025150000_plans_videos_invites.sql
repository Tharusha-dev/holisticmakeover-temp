-- Phase 2, part 3: plan promotions, the one-time profile video add-on (at sign-up or later from the
-- dashboard), the admin's Profile videos tab, and vendors registered by the admin with an invite link.
-- Payments stay a mock (dummy provider) for now.

-- ---------------------------------------------------------------------------
-- Plans: listing plans and add-ons, each with an optional promotional price until a date
-- ---------------------------------------------------------------------------

alter table public.price_plans
  add column kind text not null default 'listing' check (kind in ('listing', 'addon')),
  add column promo_amount_lkr int check (promo_amount_lkr >= 0),
  add column promo_until date,
  add column note text check (char_length(note) <= 300),
  add constraint price_plans_promo_check check ((promo_amount_lkr is null) = (promo_until is null));

-- The price is set by the admin in Plans and payments; the add-on is offered once it has a price.
insert into public.price_plans (key, name, amount_lkr, period_months, kind, note)
values ('profile_video', 'Profile video', 0, 1, 'addon', 'One-time fee. Transport to the filming location is charged separately.')
on conflict (key) do nothing;

-- vendor types only ever point at listing plans
create function private.vendor_types_plan_check() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select p.kind from public.price_plans p where p.id = new.price_plan_id) <> 'listing' then
    raise exception 'a vendor type needs a listing plan' using errcode = '22023';
  end if;
  return new;
end
$$;
create trigger vendor_types_plan_check before insert or update of price_plan_id on public.vendor_types
  for each row execute function private.vendor_types_plan_check();

-- ---------------------------------------------------------------------------
-- Payments: what each payment was for
-- ---------------------------------------------------------------------------

alter table public.payments
  add column purpose text not null default 'listing' check (purpose in ('listing', 'profile_video'));

alter table public.signup_drafts
  add column video_addon boolean not null default false,
  add column video_payment_id uuid;

-- ---------------------------------------------------------------------------
-- Profile videos: one per vendor; the admin marks them delivered
-- ---------------------------------------------------------------------------

create table public.profile_videos (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null unique references public.vendors (id) on delete cascade,
  payment_id uuid references public.payments (id) on delete set null,
  source text not null check (source in ('signup', 'dashboard', 'admin')),
  amount_lkr int not null default 0 check (amount_lkr >= 0),
  status text not null default 'not_delivered' check (status in ('not_delivered', 'delivered')),
  delivered_at timestamptz,
  updated_by uuid,
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create index profile_videos_status_idx on public.profile_videos (status, created_at);
create index profile_videos_payment_idx on public.profile_videos (payment_id);

alter table public.profile_videos enable row level security;
revoke all on public.profile_videos from anon;
create policy "own or admin read" on public.profile_videos
  for select to authenticated using (vendor_id = (select auth.uid()) or (select public.is_admin()));
create policy "admin updates" on public.profile_videos
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create trigger profile_videos_audit after insert or update or delete on public.profile_videos
  for each row execute function private.audit();

-- ---------------------------------------------------------------------------
-- Vendors registered by the admin (same funnel, no payment, invite link to set a password)
-- ---------------------------------------------------------------------------

alter table public.vendors
  add column created_by_admin boolean not null default false,
  add column invited_at timestamptz;

-- ---------------------------------------------------------------------------
-- Tidier % in flash offer messages (40% rather than 40.00%)
-- ---------------------------------------------------------------------------

create or replace function private.flash_offers_check() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_max numeric := coalesce(private.num_setting('flash_max_pct'), 40);
begin
  if new.max_pct > v_max then
    raise exception 'the maximum flash discount is %', trim_scale(v_max)::text || '%' using errcode = '22023';
  end if;
  return new;
end
$$;

create or replace function public.vendor_flash_respond(p_offer uuid, p_join boolean, p_pct numeric default null) returns void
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
    raise exception 'choose a discount between 1%% and %', trim_scale(o.max_pct)::text || '%' using errcode = '22023';
  end if;
  update public.flash_offer_vendors fv
     set status = case when p_join then 'joined' else 'skipped' end,
         pct = case when p_join then round(p_pct, 2) end,
         responded_at = now()
   where fv.offer_id = p_offer and fv.vendor_id = (select auth.uid());
end
$$;
