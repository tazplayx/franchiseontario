-- Undoes 20261227_directory.sql. Redeploy the earlier code FIRST.
-- WARNING: this deletes what was collected in the new tables and columns
-- (buyer accounts, saved listings, consent records, brand contacts, opt-outs).
-- Export them first if they matter. Leads, accounts, listings, claims,
-- subscriptions and campaigns themselves are kept. Paid ads still in review are
-- marked cancelled, so check whether any of them needs a refund.
-- The public keys stay without access to these tables, as they had no policy before.
begin;
drop view if exists public.ad_campaign_stats;
drop table if exists public.saved_listings;
drop table if exists public.buyers;
drop table if exists public.brand_contacts;
drop table if exists public.lead_invites;
drop table if exists public.email_suppressions;
drop table if exists public.rate_events;
drop table if exists public.stripe_events;
drop table if exists public.site_settings;

-- unlocked_at and unlocked_by stay: the earlier code writes them too.
alter table public.leads drop column if exists consent_at, drop column if exists consent_text,
  drop column if exists buyer_id, drop column if exists timeline, drop column if exists brand_status,
  drop column if exists brand_notified_at, drop column if exists ip_hash;

-- The earlier code lets every account in, so unproven ones must not survive as they are.
-- Locking keeps the row; remove the 'locked:' prefix to give access back.
update public.accounts set password_hash = 'locked:' || password_hash
  where status <> 'active' and password_hash not like 'locked:%';
alter table public.accounts drop column if exists status, drop column if exists verified_at,
  drop column if exists password_changed_at;

alter table public.listings drop column if exists extra, drop column if exists owner_verified,
  drop column if exists spotlight, drop column if exists has_logo, drop column if exists media_count;

update public.ad_campaigns set status = 'cancelled' where status in ('pending_review', 'rejected');
alter table public.ad_campaigns drop column if exists reviewed_at;
commit;
