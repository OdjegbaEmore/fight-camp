// One day's numbers and the camp around it, shared by every tab.

import { state } from './state.js';
import { todayISO } from './util.js';
import { rmrFor, baseCalFor, weekAverage, firstWeightFrom } from './calc.js';
import { CAMP, planDay, planWeek, plannedMeals } from './camp-plan.js';
import { daysBetween } from './ui.js';

// The camp record for the plan (camps table), if it has been set up in Me.
export function campRow(){
  return (state.camps || []).find(c => c.startDate === CAMP.startDate && !c.archived) || null;
}

// Camp status for a date: before, during or after the planned camp.
export function campOn(iso = todayISO()){
  const day = planDay(iso);
  const total = daysBetween(CAMP.startDate, CAMP.endDate) + 1;
  if (iso < CAMP.startDate) return { phase:'before', daysToStart: daysBetween(iso, CAMP.startDate), total };
  if (iso > CAMP.endDate) return { phase:'after', total };
  return { phase:'during', day, week: planWeek(day.week), dayIndex: daysBetween(CAMP.startDate, iso) + 1, total,
           daysLeft: daysBetween(iso, CAMP.endDate) };
}

// Targets in force on a date: the plan's while the camp runs, none otherwise.
export function targetsOn(iso){
  const d = planDay(iso);
  if (!d) return null;
  const meals = plannedMeals(iso);
  return { kcal: CAMP.kcal, protein: CAMP.protein, deficit: CAMP.deficit, myzone: d.myzone,
           plannedKcal: meals.reduce((a, m) => a + m.kcal, 0),
           plannedProtein: meals.reduce((a, m) => a + m.protein, 0) };
}

// Myzone calories for a day: the synced daily total, or the sum of its workouts.
export function myzoneOn(iso){
  const e = state.entries[iso];
  const fromEntry = e ? Number(e.trainingCal) || 0 : 0;
  const fromWorkouts = (state.workouts || []).filter(w => w.date === iso)
    .reduce((a, w) => a + (Number(w.calories) || 0), 0);
  return Math.max(fromEntry, fromWorkouts);
}

// Food eaten on a day: the diary when it has anything. Before this camp, a day
// with no diary falls back to the old flat base + extra figure it was logged under;
// from the camp on, an empty diary means nothing logged.
export function eatenOn(iso){
  if (state.diaryDate === iso && state.diary.length)
    return { kcal: sum(state.diary, 'kcal'), protein: sum(state.diary, 'protein'), logged: true };
  const fd = state.foodDays && state.foodDays[iso];
  if (fd && fd.kcal) return { kcal: fd.kcal, protein: fd.protein, logged: true };
  const e = state.entries[iso];
  if (e && iso < CAMP.startDate && iso < todayISO()) return { kcal: baseCalFor(e) + (Number(e.extraCal) || 0), protein: null, logged: false };
  return { kcal: 0, protein: 0, logged: false };
}
const sum = (rows, k) => rows.reduce((a, r) => a + (Number(r[k]) || 0), 0);

export function rmrOn(iso){ return rmrFor(state.entries[iso]); }

// Net deficit for a finished day (null when nothing was logged).
export function deficitOn(iso){
  const eaten = eatenOn(iso);
  if (!eaten.kcal) return null;     // no food logged: a deficit would be meaningless
  return rmrOn(iso) + myzoneOn(iso) - eaten.kcal;
}

export function weightOn(iso){
  const e = state.entries[iso];
  return e && e.weight != null && e.weight !== '' ? Number(e.weight) : null;
}

// Camp start weight: the first weigh-in on or after the start, else the last one before it.
export function campStartWeight(){
  const fw = firstWeightFrom(CAMP.startDate);
  if (fw) return fw.weight;
  const before = Object.keys(state.entries).filter(d => d < CAMP.startDate && weightOn(d) != null).sort();
  return before.length ? weightOn(before[before.length - 1]) : null;
}

export { weekAverage, CAMP };
