-- Fight Camp — Phase 7 migration (the Fight tab)
-- Run once in the Supabase SQL editor (project zbwqewemphykxqqksaza).
--
-- Additive only: two new tables and three new columns on settings. Nothing
-- existing is changed or deleted. Safe to run twice.


-- ---------------------------------------------------------------------------
-- fight_log — sparring rounds and coach feedback, one row per entry
-- ---------------------------------------------------------------------------
-- kind 'spar'  = a sparring session: rounds, partner, how it felt (1-10),
--                what worked, what to fix, an optional video link.
-- kind 'coach' = a note from a coach, optionally tied to the class it came from.

create table if not exists public.fight_log (
  id          bigint generated always as identity primary key,
  date        date        not null,
  kind        text        not null default 'spar',
  rounds      smallint,
  partner     text,
  feel        smallint,
  worked      text,
  fix         text,
  video_url   text,
  class_name  text,
  created_at  timestamptz not null default now(),

  constraint fight_log_kind_known check (kind in ('spar','coach')),
  constraint fight_log_feel_range check (feel is null or feel between 1 and 10),
  constraint fight_log_rounds_range check (rounds is null or rounds between 0 and 50)
);

create index if not exists fight_log_date_idx on public.fight_log (date desc, id desc);

alter table public.fight_log enable row level security;
drop policy if exists "authenticated full access" on public.fight_log;
create policy "authenticated full access" on public.fight_log
  for all to authenticated using (true) with check (true);


-- ---------------------------------------------------------------------------
-- skill_ratings — how you rate each skill, over time
-- ---------------------------------------------------------------------------
-- One row per skill per day: rating the same skill twice in a day replaces
-- that day's rating, so the history is a clean one-point-per-day trend.

create table if not exists public.skill_ratings (
  id          bigint generated always as identity primary key,
  date        date        not null,
  skill       text        not null,
  rating      smallint    not null,
  note        text,
  created_at  timestamptz not null default now(),

  constraint skill_rating_range check (rating between 1 and 5),
  constraint skill_rating_one_per_day unique (skill, date)
);

alter table public.skill_ratings enable row level security;
drop policy if exists "authenticated full access" on public.skill_ratings;
create policy "authenticated full access" on public.skill_ratings
  for all to authenticated using (true) with check (true);


-- ---------------------------------------------------------------------------
-- settings — the fight you are training for
-- ---------------------------------------------------------------------------
alter table public.settings add column if not exists fight_name   text;
alter table public.settings add column if not exists fight_date   date;
alter table public.settings add column if not exists fight_weight numeric;


-- Live updates on other devices, like the other tables.
do $$
begin
  begin alter publication supabase_realtime add table public.fight_log;     exception when others then null; end;
  begin alter publication supabase_realtime add table public.skill_ratings; exception when others then null; end;
end $$;
