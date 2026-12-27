-- FranchiseOntario.com: directory, lead sign-up, ads and buyer accounts.
-- Run once in Supabase → SQL Editor BEFORE deploying the matching code.
-- Additive only: no existing column, row or table is removed or rewritten.
-- Safe to re-run. To undo, run 20261227_directory_rollback.sql.
begin;

-- ── Leads ───────────────────────────────────────────────────────────────
alter table public.leads add column if not exists unlocked_at timestamptz;
alter table public.leads add column if not exists unlocked_by text;
alter table public.leads add column if not exists consent_at timestamptz;
alter table public.leads add column if not exists consent_text text;
alter table public.leads add column if not exists buyer_id text;
alter table public.leads add column if not exists timeline text;
-- member | invited | waiting: what happened when the enquiry came in
alter table public.leads add column if not exists brand_status text;
alter table public.leads add column if not exists brand_notified_at timestamptz;
alter table public.leads add column if not exists ip_hash text;
create index if not exists idx_leads_franchise on public.leads(franchise_id, submitted_at desc);
create index if not exists idx_leads_buyer on public.leads(buyer_id);

-- ── Franchisor accounts ─────────────────────────────────────────────────
-- status: unverified (email not confirmed) | pending (ownership being checked) | active
-- Accounts that already exist keep working, hence the 'active' default.
alter table public.accounts add column if not exists status text not null default 'active';
alter table public.accounts add column if not exists verified_at timestamptz;
alter table public.accounts add column if not exists password_changed_at timestamptz;

-- ── Listings ────────────────────────────────────────────────────────────
-- extra: tagline, financials, highlights, FAQs, regions and so on.
-- owner_verified: the row may override the built-in listing that has the same id.
alter table public.listings add column if not exists extra jsonb not null default '{}'::jsonb;
alter table public.listings add column if not exists owner_verified boolean not null default false;
-- Paid homepage spotlight, separate from the plan
alter table public.listings add column if not exists spotlight boolean not null default false;
-- Lets public pages know there are pictures without loading them
alter table public.listings add column if not exists has_logo boolean
  generated always as (coalesce(logo_url, '') <> '') stored;
alter table public.listings add column if not exists media_count int
  generated always as (case when jsonb_typeof(media_images) = 'array' then jsonb_array_length(media_images) else 0 end) stored;

-- ── Contact address for brands that have not joined ─────────────────────
create table if not exists public.brand_contacts (
  franchise_id text primary key,
  email text not null,
  source text,                          -- where the address was published
  updated_at timestamptz default now()
);
alter table public.brand_contacts enable row level security;

-- One row per "an enquiry is waiting" email, used to limit repeats
create table if not exists public.lead_invites (
  id text primary key,
  franchise_id text not null,
  email text not null,
  sent_at timestamptz not null default now()
);
alter table public.lead_invites enable row level security;
create index if not exists idx_lead_invites_franchise on public.lead_invites(franchise_id, sent_at desc);
create index if not exists idx_lead_invites_email on public.lead_invites(email, sent_at desc);

-- Addresses that asked for no more invitations
create table if not exists public.email_suppressions (
  email text primary key,
  reason text,
  created_at timestamptz default now()
);
alter table public.email_suppressions enable row level security;

-- ── Buyer accounts ──────────────────────────────────────────────────────
create table if not exists public.buyers (
  id text primary key,
  email text unique not null,
  name text,
  phone text,
  city text,
  investment_budget text,
  last_login_at timestamptz,
  created_at timestamptz default now()
);
alter table public.buyers enable row level security;

create table if not exists public.saved_listings (
  id text primary key,                  -- "<buyer id>:<franchise id>"
  buyer_id text not null references public.buyers(id) on delete cascade,
  franchise_id text not null,
  created_at timestamptz default now()
);
alter table public.saved_listings enable row level security;
create index if not exists idx_saved_listings_buyer on public.saved_listings(buyer_id);

-- ── Operations ──────────────────────────────────────────────────────────
create table if not exists public.rate_events (
  id bigint generated always as identity primary key,
  key text not null,
  created_at timestamptz not null default now()
);
alter table public.rate_events enable row level security;
create index if not exists idx_rate_events_key on public.rate_events(key, created_at desc);

-- Stripe repeats webhook deliveries; each event id is handled once
create table if not exists public.stripe_events (
  id text primary key,
  type text,
  received_at timestamptz default now(),
  done_at timestamptz                   -- set once handled; a repeat of a handled event is ignored
);
alter table public.stripe_events enable row level security;

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz default now()
);
alter table public.site_settings enable row level security;

-- ── Advertising ─────────────────────────────────────────────────────────
-- ad_campaigns.status gains: pending_review | rejected
alter table public.ad_campaigns add column if not exists reviewed_at timestamptz;

-- Counts in the database, so reports stay right past the 1,000-row reply limit
create or replace view public.ad_campaign_stats with (security_invoker = true) as
  select campaign_id,
         count(*) filter (where type = 'impression') as impressions,
         count(*) filter (where type = 'click') as clicks
  from public.ad_events group by campaign_id;

-- ── Belt and braces: the public keys get nothing on any of these tables ──
do $$
declare t text;
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    foreach t in array array['leads','accounts','listings','claims','tickets','subscriptions',
      'newsletter_subscribers','ad_campaigns','ad_events','brand_contacts','lead_invites',
      'email_suppressions','buyers','saved_listings','rate_events','stripe_events','site_settings','ad_campaign_stats']
    loop
      execute format('revoke all on public.%I from anon, authenticated', t);
    end loop;
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant select, insert, update, delete on public.brand_contacts, public.lead_invites,
      public.email_suppressions, public.buyers, public.saved_listings, public.rate_events,
      public.stripe_events, public.site_settings to service_role;
    grant select on public.ad_campaign_stats to service_role;
  end if;
end $$;

commit;
