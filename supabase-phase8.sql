-- Fight Camp — Phase 8 migration (FightCamp punch tracker workouts)
-- Run once in the Supabase SQL editor (project zbwqewemphykxqqksaza).
--
-- Additive only: one new table. Nothing existing is changed. Safe to run twice.
--
-- One row per FightCamp "Your Workout Summary" email, written by
-- tools/fightcamp_sync.py on the Air. The email has no start time, so the
-- Gmail message id is what makes a re-run idempotent.

create table if not exists public.fightcamp_workouts (
  id             bigint generated always as identity primary key,
  date           date        not null,          -- from the email body, local date
  workout_title  text,                          -- e.g. 'Freestyle gym workout'
  workout_type   text,                          -- e.g. 'Freestyle'
  round_min      numeric,                       -- round length in minutes
  output         integer,                       -- FightCamp's Output score
  strikes        integer,                       -- punches thrown
  minutes        integer,                       -- total workout time
  calories       integer,                       -- FightCamp's estimate; NOT added to entries.training_cal
  avg_hr         integer,
  peak_hr        integer,
  message_id     text        not null,
  email_sent_at  timestamptz,
  created_at     timestamptz not null default now(),

  constraint fightcamp_workouts_message_key unique (message_id)
);

create index if not exists fightcamp_workouts_date_idx on public.fightcamp_workouts (date desc);

alter table public.fightcamp_workouts enable row level security;
drop policy if exists "authenticated full access" on public.fightcamp_workouts;
create policy "authenticated full access" on public.fightcamp_workouts
  for all to authenticated using (true) with check (true);

do $$
begin
  begin alter publication supabase_realtime add table public.fightcamp_workouts; exception when others then null; end;
end $$;
