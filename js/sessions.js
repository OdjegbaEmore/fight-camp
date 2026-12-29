// Training sessions for one day, joined from four sources by fixed rules.
// Nothing here writes, and nothing guesses beyond these rules.
//
//   1. Myzone is the backbone. Every Myzone workout is one session.
//   2. An Archetype class joins the workout it overlaps by 20+ minutes (the same
//      rule archetype_sync.py uses to name workouts). A workout that ran through
//      two classes carries both.
//   3. A FightCamp workout has a date and a length but no start time. It joins the
//      same-day Myzone workout closest in length, preferring one with no class,
//      if the lengths are within max(10 min, 35%). Otherwise it stands alone.
//      A manual link (fightcamp_workouts.workout_link) always wins:
//      0 = keep it alone, any other number = that workout.
//   4. Notes (fight_log) carry the session they were written on (session_key).
//      Older notes with no key show under the day.
//   Booked classes that are over and have no workout show on their own, marked
//   "no Myzone". Cancelled classes and no-shows don't show.

import { state } from './state.js';
import { CLASS_MINUTES, displayClass, localNow } from './archetype.js';

export const MIN_OVERLAP = 20;

function mins(t){ const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + (m || 0); }

export function classOverlaps(w, r){
  const s = mins(w.startTime), e = s + (Number(w.minutes) || 0), cs = mins(r.startTime);
  return Math.min(e, cs + CLASS_MINUTES) - Math.max(s, cs) >= MIN_OVERLAP;
}

function fcFits(fc, w){
  const a = Number(fc.minutes) || 0, b = Number(w.minutes) || 0;
  if (!a || !b) return false;
  return Math.abs(a - b) <= Math.max(10, 0.35 * a);
}

export function classLabel(classes){
  const parts = [];
  classes.forEach(c => {
    const n = displayClass(c.className);
    if (parts.length && parts[parts.length - 1][0] === n) parts[parts.length - 1][1]++;
    else parts.push([n, 1]);
  });
  return parts.map(([n, k]) => k > 1 ? `${n} ×${k}` : n).join(' + ');
}

// Every session on `iso`, in time order. `planHint` names a solo workout from the
// day's plan (e.g. 'S&C A, then bike to 2,000') when the workout has no name.
export function sessionsFor(iso, now = localNow()){
  const workouts = (state.workouts || []).filter(w => w.date === iso)
    .sort((a, b) => String(a.startTime).localeCompare(String(b.startTime)));
  const classes = (state.reservations || []).filter(r => r.date === iso && r.status === 'booked' && !r.noShow);
  const fcs = (state.fcWorkouts || []).filter(f => f.date === iso);
  const notes = (state.fightLog || []).filter(n => n.date === iso);

  const sessions = workouts.map(w => ({
    key: 'w:' + w.id, workout: w, classes: [], fc: null, notes: [],
    start: w.startTime, minutes: w.minutes
  }));

  // Rule 2: classes onto workouts.
  const used = new Set();
  sessions.forEach(s => {
    s.classes = classes.filter(r => classOverlaps(s.workout, r))
      .sort((a, b) => String(a.startTime).localeCompare(String(b.startTime)));
    s.classes.forEach(r => used.add(r.id));
  });
  // Booked classes that are over, with no workout.
  classes.filter(r => !used.has(r.id)).forEach(r => {
    const over = iso < now.date || (iso === now.date && mins(r.startTime) + CLASS_MINUTES <= mins(now.time));
    if (over) sessions.push({ key: 'r:' + r.id, workout: null, classes: [r], fc: null, notes: [],
                              start: r.startTime, minutes: CLASS_MINUTES, noMyzone: true });
  });

  // Rule 3: FightCamp onto workouts. Manual links first, then by closest length.
  const byWorkout = id => sessions.find(s => s.workout && s.workout.id === id);
  const loose = [];
  fcs.forEach(f => {
    if (f.workoutLink != null && f.workoutLink !== 0 && byWorkout(f.workoutLink) && !byWorkout(f.workoutLink).fc) {
      byWorkout(f.workoutLink).fc = f; f.linked = 'manual';
    } else if (f.workoutLink === 0) {
      sessions.push(fcAlone(f, true));
    } else loose.push(f);
  });
  loose.sort((a, b) => (b.minutes || 0) - (a.minutes || 0)).forEach(f => {
    const cands = sessions.filter(s => s.workout && !s.fc && fcFits(f, s.workout));
    cands.sort((a, b) => (a.classes.length ? 1 : 0) - (b.classes.length ? 1 : 0)
      || Math.abs(a.workout.minutes - f.minutes) - Math.abs(b.workout.minutes - f.minutes));
    if (cands.length) { cands[0].fc = f; f.linked = 'auto'; }
    else sessions.push(fcAlone(f, false));
  });

  // Rule 4: notes.
  const loneNotes = [];
  notes.forEach(n => {
    const s = n.sessionKey && sessions.find(x => x.key === n.sessionKey
      || (x.fc && 'f:' + x.fc.id === n.sessionKey)
      || x.classes.some(c => 'r:' + c.id === n.sessionKey));
    if (s) s.notes.push(n); else loneNotes.push(n);
  });

  sessions.forEach(s => {
    s.kind = s.classes.length ? 'class' : 'solo';
    s.title = s.classes.length ? classLabel(s.classes)
      : (s.workout && s.workout.name) ? s.workout.name
      : s.fc ? (s.fc.title || 'FightCamp workout')
      : 'Workout';
    s.coach = s.classes.map(c => c.instructors).filter(Boolean).join(', ');
  });
  sessions.sort((a, b) => String(a.start || '99').localeCompare(String(b.start || '99')));
  return { sessions, loneNotes };
}

function fcAlone(f, manual){
  f.linked = manual ? 'alone' : 'none';
  return { key: 'f:' + f.id, workout: null, classes: [], fc: f, notes: [], start: null, minutes: f.minutes };
}
