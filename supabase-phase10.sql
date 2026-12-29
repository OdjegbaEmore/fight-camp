-- Fight Camp — Phase 10 migration (the slim app: session notes and punch speed)
-- Run once in the Supabase SQL editor (project zbwqewemphykxqqksaza).
--
-- Additive only: two new columns on fight_log, two on fightcamp_workouts, and
-- fight_log may now hold workout notes too. Nothing existing is changed or
-- deleted. Safe to run twice.

-- 1. fight_log: workout notes, and which session a note belongs to.
--    kind 'workout' = a workout note: feel holds the effort (1-10), worked holds the text.
--    session_key    = 'w:<workouts.id>', 'r:<reservations.id>' or 'f:<fightcamp_workouts.id>',
--                     the session the note was written on. Older notes have none and
--                     show under their day.
alter table public.fight_log drop constraint if exists fight_log_kind_known;
alter table public.fight_log add constraint fight_log_kind_known
  check (kind in ('spar','coach','workout'));
alter table public.fight_log add column if not exists session_key text;

-- 2. fightcamp_workouts: average punch speed, typed in by hand from the FightCamp
--    app (the summary email doesn't carry it), and a manual link to a Myzone workout.
--    workout_link: null = match automatically, 0 = keep it on its own,
--    any other number = the workouts.id it belongs to.
--    The sync upserts with merge-duplicates and never sends these columns, so a
--    re-sync leaves them alone.
alter table public.fightcamp_workouts add column if not exists avg_speed numeric;
alter table public.fightcamp_workouts add column if not exists workout_link bigint;
