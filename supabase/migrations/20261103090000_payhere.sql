-- PayHere checkout. A payment starts as one or more `pending` rows sharing an order_id (the listing
-- and the profile video can go through one checkout). PayHere's server notification (notify_url)
-- is the only thing that marks them succeeded, failed or cancelled; the customer's return to the
-- site only reads the result. The dummy provider (development and the end-to-end tests) completes
-- the same orders at once.

alter table public.payments
  add column order_id text check (order_id ~ '^[A-Z0-9-]{6,40}$'),
  add column gateway_payment_id text,
  add column method text,
  add column paid_at timestamptz,
  add column raw_notify jsonb;
create index payments_order_idx on public.payments (order_id) where order_id is not null;

alter table public.payments drop constraint payments_status_check;
alter table public.payments
  add constraint payments_status_check check (status = any (array['pending', 'succeeded', 'failed', 'cancelled', 'refunded']));

-- earlier payments were all completed at once
update public.payments set paid_at = created_at where status = 'succeeded' and paid_at is null;

-- PayHere asks for a billing address and city; kept so the next payment is pre-filled
alter table public.vendors
  add column billing_address text check (char_length(billing_address) <= 200),
  add column billing_city text check (char_length(billing_city) <= 80);
alter table public.signup_drafts
  add column billing_address text check (char_length(billing_address) <= 200),
  add column billing_city text check (char_length(billing_city) <= 80);

-- A checkout nobody finished (closed tab, no notification) is failed after a day, so it never
-- looks like money is still on the way.
select cron.schedule(
  'payments-expire-pending',
  '17 * * * *',
  $$ update public.payments set status = 'failed', note = coalesce(note, 'No payment confirmation within 24 hours')
     where status = 'pending' and created_at < now() - interval '24 hours' $$
);
