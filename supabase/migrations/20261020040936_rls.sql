-- Row-level security (specification section 11). RLS is on for every table; the service role
-- (server actions for sign-up, booking requests, email and analytics) is the only thing that bypasses it.

do $$
declare
  t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end
$$;

-- ---------------------------------------------------------------------------
-- Lookups: everyone reads, the admin writes
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array['categories', 'vendor_types', 'attribute_defs', 'type_attributes', 'attribute_options',
                           'locations', 'languages', 'price_plans'] loop
    execute format('create policy "lookup read" on public.%I for select to anon, authenticated using (true)', t);
    execute format('create policy "admin insert" on public.%I for insert to authenticated with check ((select public.is_admin()))', t);
    execute format('create policy "admin update" on public.%I for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
    execute format('create policy "admin delete" on public.%I for delete to authenticated using ((select public.is_admin()))', t);
    execute format('revoke insert, update, delete, truncate on public.%I from anon', t);
  end loop;
end
$$;

-- ---------------------------------------------------------------------------
-- Vendors: anonymous users see public columns of live vendors only (through vendor_public)
-- ---------------------------------------------------------------------------

revoke all on public.vendors from anon;
grant select (id, slug, display_name, bio, gender, links, verified, verified_at, vendor_type_id, created_at, updated_at, search_tsv)
  on public.vendors to anon;

create policy "public reads live vendors" on public.vendors
  for select to anon using (private.vendor_is_live(id));
create policy "vendor reads own, admin reads all" on public.vendors
  for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));
create policy "vendor updates own, admin updates all" on public.vendors
  for update to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()))
  with check (id = (select auth.uid()) or (select public.is_admin()));
create policy "admin inserts" on public.vendors
  for insert to authenticated with check ((select public.is_admin()));
create policy "admin deletes" on public.vendors
  for delete to authenticated using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Vendor profile children: public when the vendor is live, own rows for vendors, all for the admin
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array['vendor_attributes', 'vendor_locations', 'vendor_languages', 'vendor_images'] loop
    execute format('revoke insert, update, delete, truncate on public.%I from anon', t);
    execute format('create policy "public reads live" on public.%I for select to anon using (private.vendor_is_live(vendor_id))', t);
    execute format('create policy "own or admin read" on public.%I for select to authenticated using (vendor_id = (select auth.uid()) or (select public.is_admin()))', t);
    execute format('create policy "own or admin insert" on public.%I for insert to authenticated with check (vendor_id = (select auth.uid()) or (select public.is_admin()))', t);
    execute format('create policy "own or admin update" on public.%I for update to authenticated using (vendor_id = (select auth.uid()) or (select public.is_admin())) with check (vendor_id = (select auth.uid()) or (select public.is_admin()))', t);
    execute format('create policy "own or admin delete" on public.%I for delete to authenticated using (vendor_id = (select auth.uid()) or (select public.is_admin()))', t);
  end loop;
end
$$;

-- ---------------------------------------------------------------------------
-- Availability: no anonymous access (free time only through vendor_is_free / vendor_free_windows)
-- ---------------------------------------------------------------------------

revoke all on public.availability_blocks, public.availability_rules, public.availability_rule_exceptions from anon;

do $$
declare
  t text;
begin
  foreach t in array array['availability_blocks', 'availability_rules'] loop
    execute format('create policy "own or admin" on public.%I for all to authenticated using (vendor_id = (select auth.uid()) or (select public.is_admin())) with check (vendor_id = (select auth.uid()) or (select public.is_admin()))', t);
  end loop;
end
$$;

create policy "own or admin" on public.availability_rule_exceptions
  for all to authenticated
  using (exists (select 1 from public.availability_rules r
                 where r.id = rule_id and (r.vendor_id = (select auth.uid()) or (select public.is_admin()))))
  with check (exists (select 1 from public.availability_rules r
                      where r.id = rule_id and (r.vendor_id = (select auth.uid()) or (select public.is_admin()))));

-- ---------------------------------------------------------------------------
-- Booking requests and payments: vendors read their own, the admin manages all
-- ---------------------------------------------------------------------------

revoke all on public.booking_requests, public.payments from anon;
revoke all on sequence public.booking_ref_seq from anon, authenticated;

create policy "vendor reads own, admin reads all" on public.booking_requests
  for select to authenticated using (vendor_id = (select auth.uid()) or (select public.is_admin()));
create policy "admin updates" on public.booking_requests
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin deletes" on public.booking_requests
  for delete to authenticated using ((select public.is_admin()));

create policy "vendor reads own, admin reads all" on public.payments
  for select to authenticated using (vendor_id = (select auth.uid()) or (select public.is_admin()));
create policy "admin inserts" on public.payments
  for insert to authenticated with check ((select public.is_admin()));
create policy "admin updates" on public.payments
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Admin-only tables
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array['admin_notification_emails', 'email_log', 'audit_log', 'signup_drafts', 'settings'] loop
    execute format('revoke all on public.%I from anon', t);
    execute format('create policy "admin all" on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
  end loop;
end
$$;

-- The audit log is append-only, written by triggers.
revoke insert, update, delete, truncate on public.audit_log from authenticated;
grant select on public.audit_log to authenticated;

-- Analytics events: inserted by the server only, read by the admin.
revoke all on public.analytics_events from anon;
revoke insert, update, delete, truncate on public.analytics_events from authenticated;
create policy "admin reads" on public.analytics_events
  for select to authenticated using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Views
-- ---------------------------------------------------------------------------

revoke all on public.vendor_public from anon, authenticated;
grant select on public.vendor_public to anon, authenticated;
revoke all on public.admin_vendor_list from anon, authenticated;
grant select on public.admin_vendor_list to authenticated;
