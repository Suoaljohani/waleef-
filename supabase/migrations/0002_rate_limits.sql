-- Shared fixed-window rate limiting, so limits hold across serverless instances.
-- Keys are HMACs (never raw IPs or session ids); rows are short-lived and purged.
create table if not exists rate_limits (
  key       text primary key,
  count     integer not null,
  reset_at  timestamptz not null
);
create index if not exists rate_limits_reset_idx on rate_limits (reset_at);

alter table rate_limits enable row level security;
alter table rate_limits force row level security;
revoke all on table rate_limits from anon, authenticated;
drop policy if exists deny_public_rate_limits on rate_limits;
create policy deny_public_rate_limits on rate_limits as restrictive for all to anon, authenticated using (false) with check (false);
drop policy if exists server_all_rate_limits on rate_limits;
create policy server_all_rate_limits on rate_limits for all to current_user using (true) with check (true);
