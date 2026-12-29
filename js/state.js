// Shared mutable app state and the Supabase client.
// Imported by every module; there is exactly one of each.

import { SUPABASE_URL, SUPABASE_ANON_KEY, DEFAULT_SETTINGS } from './config.js';

export const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export const state = {
  settings: Object.assign({}, DEFAULT_SETTINGS),
  entries: {},
  dexaScans: [],
  workouts: [],
  // Read-only, written by the Archetype sync. null = could not be loaded (the
  // Phase 5 migration not run), which the screens say rather than "nothing booked".
  reservations: [],
  camps: [],
  // Phase 4, read-only, written by the content tasks. null = table missing or
  // unreadable (supabase-phase4.sql not run), shown as a message, never a dead screen.
  content: [],
  news: [],
  templates: [],
  templateSessions: [],
  foods: [],
  recipes: [],
  plans: [],
  diary: [],
  diaryDate: null,
  // The week shown in Planner and Groceries (its Monday), loaded on demand like
  // the diary. planner/grocery are null when the Phase 6 tables are missing.
  week: null,
  planner: [],
  grocery: [],
  // Phase 7, the Fight tab. null = supabase-phase7.sql not run yet.
  fight: { name:'', date:null, weight:null, ready:false },
  fightLog: [],
  skillRatings: [],
  oura: [],          // oura_daily rows, newest first; null = table missing
  fcWorkouts: [],    // fightcamp_workouts, newest first; null = table missing
  user: null,       // the signed-in Supabase user (name in user_metadata.full_name)
  phase10: false,    // supabase-phase10.sql run: session notes + punch speed
  foodDays: {},      // { date: { kcal, protein, extra } } for the last 90 days; null = unreadable
  recentFoods: [],   // most-logged unplanned foods, for one-tap adds
  // The date the entry sheet is currently editing. Was the Log tab's date field.
  editDate: null
};

// `render` is assigned by app.js. Modules that need a redraw call this rather
// than importing app.js, which would be circular.
export const hooks = { render: () => {} };
