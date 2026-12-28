-- DealLens Supabase Schema (No ORM — run once in Supabase SQL Editor)
-- 4 tables: properties, shortlists, user_assumptions, property_overrides
-- RLS enforces strict per-user isolation via auth.uid().

-- 1. Seed property catalog (30 synthetic listings from data/properties.json)
create table if not exists public.properties (
  id text primary key,
  address text,
  city text,
  state text,
  zip text,
  property_type text,
  beds numeric,
  baths numeric,
  sqft numeric,
  year_built integer,
  lot_sqft numeric,
  list_price numeric,
  arv_estimate numeric,
  repair_estimate numeric,
  rent_estimate_monthly numeric,
  days_listed integer,
  status text,
  source text,
  created_at timestamptz not null default now()
);

alter table public.properties enable row level security;

drop policy if exists "Authenticated users can read properties" on public.properties;
create policy "Authenticated users can read properties"
  on public.properties for select
  to authenticated
  using (true);

-- 2. User shortlists (no hard FK on property_id so demo dirty records D001-D003 can also be shortlisted)
create table if not exists public.shortlists (
  user_id uuid not null references auth.users (id) on delete cascade,
  property_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, property_id)
);

alter table public.shortlists enable row level security;

drop policy if exists "Users manage their own shortlist" on public.shortlists;
create policy "Users manage their own shortlist"
  on public.shortlists for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. User underwriting assumptions (one JSONB document per user)
create table if not exists public.user_assumptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_assumptions enable row level security;

drop policy if exists "Users manage their own assumptions" on public.user_assumptions;
create policy "Users manage their own assumptions"
  on public.user_assumptions for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. Per-property estimate & data-fix overrides (no hard FK so D001-D003 demo fixes also persist)
create table if not exists public.property_overrides (
  user_id uuid not null references auth.users (id) on delete cascade,
  property_id text not null,
  overrides jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, property_id)
);

alter table public.property_overrides enable row level security;

drop policy if exists "Users manage their own overrides" on public.property_overrides;
create policy "Users manage their own overrides"
  on public.property_overrides for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
