-- eventvendors.lk core schema (specification sections 2, 3, 5, 7, 8, 9 and 11).
-- All times are stored as timestamptz and interpreted in Asia/Colombo (UTC+05:30, no DST).

create extension if not exists btree_gist with schema extensions;
create extension if not exists citext with schema extensions;

-- Helpers that RLS policies and views call but that must not be reachable through the Data API.
create schema if not exists private;
grant usage on schema private to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Lookup tables (seeded; editable by the admin)
-- ---------------------------------------------------------------------------

create table public.categories (
  id smallint generated always as identity primary key,
  key text not null unique,
  name text not null,
  allows_online boolean not null default false,
  sort int not null default 0
);

create table public.price_plans (
  id smallint generated always as identity primary key,
  key text not null unique,
  name text not null,
  amount_lkr int not null check (amount_lkr >= 0),
  period_months int not null default 6 check (period_months > 0),
  -- vendors who sign up before this date get their first period free
  free_until date
);

create table public.vendor_types (
  id smallint generated always as identity primary key,
  category_id smallint not null references public.categories (id),
  key text not null unique,
  name text not null,
  plural text not null,
  price_plan_id smallint not null references public.price_plans (id),
  has_gender boolean not null default false,
  extended_languages boolean not null default false,
  sort int not null default 0
);
create index vendor_types_category_idx on public.vendor_types (category_id);
create index vendor_types_plan_idx on public.vendor_types (price_plan_id);

create table public.attribute_defs (
  id smallint generated always as identity primary key,
  key text not null unique,
  label text not null,
  kind text not null check (kind in ('single', 'multi')),
  required boolean not null default false
);

-- Which questions each vendor type answers; label and required can be overridden per type.
create table public.type_attributes (
  vendor_type_id smallint not null references public.vendor_types (id) on delete cascade,
  attribute_def_id smallint not null references public.attribute_defs (id) on delete cascade,
  sort int not null default 0,
  filterable boolean not null default true,
  required boolean,
  label text,
  primary key (vendor_type_id, attribute_def_id)
);
create index type_attributes_def_idx on public.type_attributes (attribute_def_id);

create table public.attribute_options (
  id int generated always as identity primary key,
  attribute_def_id smallint not null references public.attribute_defs (id) on delete restrict,
  vendor_type_id smallint references public.vendor_types (id) on delete restrict,
  value text not null check (value ~ '^[a-z0-9_]+$'),
  label text not null,
  sort int not null default 0,
  hidden boolean not null default false,
  unique nulls not distinct (attribute_def_id, vendor_type_id, value)
);
create index attribute_options_type_idx on public.attribute_options (vendor_type_id);

create table public.locations (
  id int generated always as identity primary key,
  country text not null,
  name text not null,
  is_online boolean not null default false,
  sort int not null default 0,
  hidden boolean not null default false,
  unique (country, name)
);

create table public.languages (
  id smallint generated always as identity primary key,
  name text not null unique,
  -- only offered to academies (Hindi, Arabic, Spanish, French)
  extended boolean not null default false,
  sort int not null default 0,
  hidden boolean not null default false
);

create table public.settings (
  key text primary key,
  value jsonb not null
);

-- ---------------------------------------------------------------------------
-- Vendors
-- ---------------------------------------------------------------------------

create table public.vendors (
  id uuid primary key references auth.users (id) on delete cascade,
  vendor_type_id smallint not null references public.vendor_types (id),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  display_name text not null check (char_length(display_name) between 2 and 120),
  email extensions.citext not null unique,
  phone text not null check (char_length(phone) between 7 and 20),
  bio text check (char_length(bio) <= 5000),
  gender text check (gender in ('female', 'male')),
  links jsonb not null default '{}'::jsonb check (jsonb_typeof(links) = 'object'),
  verified boolean not null default false,
  verified_at timestamptz,
  suspended boolean not null default false,
  listing_paid_until timestamptz,
  plan_id smallint references public.price_plans (id),
  -- mirrored from auth.users by trigger so RLS and search never read the auth schema
  email_confirmed_at timestamptz,
  -- set when the vendor finishes or skips the guided setup
  onboarded_at timestamptz,
  search_tsv tsvector generated always as (
    to_tsvector('simple', coalesce(display_name, '') || ' ' || coalesce(bio, ''))
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index vendors_type_idx on public.vendors (vendor_type_id);
create index vendors_plan_idx on public.vendors (plan_id);
create index vendors_tsv_idx on public.vendors using gin (search_tsv);
create index vendors_paid_until_idx on public.vendors (listing_paid_until);

create table public.vendor_attributes (
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  attribute_option_id int not null references public.attribute_options (id) on delete restrict,
  primary key (vendor_id, attribute_option_id)
);
create index vendor_attributes_option_idx on public.vendor_attributes (attribute_option_id, vendor_id);

create table public.vendor_locations (
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  location_id int not null references public.locations (id) on delete restrict,
  primary key (vendor_id, location_id)
);
create index vendor_locations_location_idx on public.vendor_locations (location_id, vendor_id);

create table public.vendor_languages (
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  language_id smallint not null references public.languages (id) on delete restrict,
  primary key (vendor_id, language_id)
);
create index vendor_languages_language_idx on public.vendor_languages (language_id, vendor_id);

create table public.vendor_images (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  kind text not null check (kind in ('profile', 'portfolio')),
  cf_image_id text not null unique,
  width int check (width > 0),
  height int check (height > 0),
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create unique index vendor_images_one_profile on public.vendor_images (vendor_id) where kind = 'profile';
create index vendor_images_vendor_idx on public.vendor_images (vendor_id, kind, sort);

-- ---------------------------------------------------------------------------
-- Availability: vendors are free unless they block time
-- ---------------------------------------------------------------------------

create table public.availability_blocks (
  id bigint generated always as identity primary key,
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  all_day boolean not null default false,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index availability_blocks_range_idx on public.availability_blocks
  using gist (vendor_id, tstzrange(starts_at, ends_at));

create table public.availability_rules (
  id bigint generated always as identity primary key,
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  -- 0 = Sunday ... 6 = Saturday
  weekday smallint not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  valid_from date not null default (now() at time zone 'Asia/Colombo')::date,
  valid_to date,
  created_at timestamptz not null default now(),
  check (end_time > start_time),
  check (valid_to is null or valid_to >= valid_from)
);
create index availability_rules_vendor_idx on public.availability_rules (vendor_id, weekday);

-- A day on which a weekly rule does not apply
create table public.availability_rule_exceptions (
  rule_id bigint not null references public.availability_rules (id) on delete cascade,
  day date not null,
  primary key (rule_id, day)
);

-- ---------------------------------------------------------------------------
-- Sign-up and payments
-- ---------------------------------------------------------------------------

create table public.signup_drafts (
  token uuid primary key default gen_random_uuid(),
  vendor_type_id smallint references public.vendor_types (id),
  name text,
  email extensions.citext,
  phone text,
  plan_id smallint references public.price_plans (id),
  payment_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days'
);
create index signup_drafts_expires_idx on public.signup_drafts (expires_at);
create index signup_drafts_type_idx on public.signup_drafts (vendor_type_id);
create index signup_drafts_plan_idx on public.signup_drafts (plan_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid references public.vendors (id) on delete set null,
  draft_token uuid,
  plan_id smallint not null references public.price_plans (id),
  amount_lkr int not null check (amount_lkr >= 0),
  provider text not null check (provider in ('dummy', 'manual', 'free', 'payhere')),
  provider_ref text,
  status text not null check (status in ('pending', 'succeeded', 'failed', 'refunded')),
  period_start timestamptz,
  period_end timestamptz,
  note text,
  created_by uuid,
  created_at timestamptz not null default now()
);
create index payments_vendor_idx on public.payments (vendor_id, created_at desc);
create index payments_draft_idx on public.payments (draft_token);
create index payments_plan_idx on public.payments (plan_id);

-- ---------------------------------------------------------------------------
-- Booking requests and email
-- ---------------------------------------------------------------------------

create sequence public.booking_ref_seq;

create table public.booking_requests (
  id uuid primary key default gen_random_uuid(),
  ref_no text not null unique,
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  customer_name text not null check (char_length(customer_name) between 2 and 120),
  customer_email extensions.citext not null,
  customer_phone text not null check (char_length(customer_phone) between 7 and 20),
  occasion text not null,
  event_type text not null check (char_length(event_type) <= 120),
  location_id int not null references public.locations (id),
  location_detail text check (char_length(location_detail) <= 300),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  special_requirements text check (char_length(special_requirements) <= 2000),
  -- 0 first time, 1 second, 2 third, 3 more than three
  prior_bookings smallint not null check (prior_bookings between 0 and 3),
  prior_bookings_count int check (prior_bookings_count >= 4),
  source_search jsonb,
  ip_hash text,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check ((prior_bookings = 3) = (prior_bookings_count is not null))
);
create index booking_requests_vendor_idx on public.booking_requests (vendor_id, created_at desc);
create index booking_requests_email_idx on public.booking_requests (customer_email, created_at desc);
create index booking_requests_ip_idx on public.booking_requests (ip_hash, created_at desc);
create index booking_requests_location_idx on public.booking_requests (location_id);
create index booking_requests_starts_idx on public.booking_requests (starts_at);

create table public.admin_notification_emails (
  id uuid primary key default gen_random_uuid(),
  email extensions.citext not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.email_log (
  id uuid primary key default gen_random_uuid(),
  booking_request_id uuid references public.booking_requests (id) on delete cascade,
  vendor_id uuid references public.vendors (id) on delete set null,
  "to" text not null,
  reply_to text,
  template text not null,
  subject text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'queued' check (status in ('queued', 'sent', 'failed', 'skipped')),
  provider_id text,
  attempts int not null default 0,
  last_error text,
  next_attempt_at timestamptz not null default now(),
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index email_log_booking_idx on public.email_log (booking_request_id);
create index email_log_vendor_idx on public.email_log (vendor_id, template);
create index email_log_retry_idx on public.email_log (next_attempt_at) where status in ('queued', 'failed');
create index email_log_created_idx on public.email_log (created_at desc);

-- ---------------------------------------------------------------------------
-- Analytics and audit
-- ---------------------------------------------------------------------------

create table public.analytics_events (
  id bigint generated always as identity primary key,
  type text not null check (type in ('profile_view', 'book_click', 'search')),
  vendor_id uuid references public.vendors (id) on delete set null,
  category_id smallint references public.categories (id),
  filters jsonb,
  result_count int,
  session_id text,
  created_at timestamptz not null default now()
);
create index analytics_events_type_idx on public.analytics_events (type, created_at);
create index analytics_events_vendor_idx on public.analytics_events (vendor_id, type, created_at);
create index analytics_events_category_idx on public.analytics_events (category_id);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  actor_role text not null,
  "table" text not null,
  row_id text,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  diff jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_created_idx on public.audit_log (created_at desc);
create index audit_log_row_idx on public.audit_log ("table", row_id);
