-- Fight Camp — Phase 9 migration (Oura Ring daily numbers)
-- Run once in the Supabase SQL editor (project zbwqewemphykxqqksaza).
--
-- Additive only: one new table. Nothing existing is changed. Safe to run twice.
--
-- One row per day, written by tools/oura_sync.py on the Air. `day` is Oura's
-- day: the morning you wake up, so last night's sleep sits on today's date and
-- joins straight onto that day's workouts, fight_log and entries.

create table if not exists public.oura_daily (
  day               date primary key,
  readiness_score   smallint,
  sleep_score       smallint,
  activity_score    smallint,
  total_sleep_min   integer,
  deep_sleep_min    integer,
  rem_sleep_min     integer,
  sleep_efficiency  smallint,       -- percent
  avg_hrv           numeric,        -- ms, average over the main sleep
  lowest_hr         smallint,       -- bpm, lowest during the main sleep
  avg_sleep_hr      numeric,        -- bpm, average during the main sleep
  temp_deviation    numeric,        -- degrees C from your baseline
  steps             integer,
  active_calories   integer,
  synced_at         timestamptz not null default now()
);

alter table public.oura_daily enable row level security;
drop policy if exists "authenticated full access" on public.oura_daily;
create policy "authenticated full access" on public.oura_daily
  for all to authenticated using (true) with check (true);

do $$
begin
  begin alter publication supabase_realtime add table public.oura_daily; exception when others then null; end;
end $$;
