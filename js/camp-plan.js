// The Winter Fight Camp plan, Jan 1 to Feb 25, 2027, day by day.
// Copied from the camp plan doc ("Fight Camp Day by Day") on 2026-12-29 (yogurt split into
// breakfast + bedtime the same day). The app
// reads it directly, so the plan works with nothing but this file: no sync, no AI.
// If the plan changes, change it here.

export const CAMP = {
  name: 'Winter Fight Camp',
  startDate: '2027-01-01',
  endDate: '2027-02-25',
  kcal: 1800,          // eat
  protein: 200,        // g
  deficit: 2200,       // daily net deficit target
  scans: ['2027-02-01', '2027-02-27']
};

export const WEEKS = [
  {
    "n": 1,
    "title": "Opening weekend",
    "skill": "Defense and distance",
    "sparring": "Technical, 50 to 60%"
  },
  {
    "n": 2,
    "title": "Finish testing and ramp up",
    "skill": "Defense and distance",
    "sparring": "Technical, 50 to 60%"
  },
  {
    "n": 3,
    "title": "Full schedule",
    "skill": "Defense and distance",
    "sparring": "Wed technical, Sat hard (about 70%)"
  },
  {
    "n": 4,
    "title": "Build",
    "skill": "Jab and footwork",
    "sparring": "Wed technical, Sat hard (about 70%), some rounds off the ropes"
  },
  {
    "n": 5,
    "title": "Recover",
    "skill": "Jab and footwork",
    "sparring": "Technical only"
  },
  {
    "n": 6,
    "title": "Peak",
    "skill": "Counters and body work",
    "sparring": "Wed technical, Sat hard (70 to 80%)"
  },
  {
    "n": 7,
    "title": "Peak and first fight sim",
    "skill": "Counters and body work, then fight pace",
    "sparring": "Wed technical, Sat fight sim (3 x 3 min, filmed)"
  },
  {
    "n": 8,
    "title": "Second fight sim",
    "skill": "Fight pace",
    "sparring": "Wed technical, Sat fight sim (3 x 3 min, filmed)"
  },
  {
    "n": 9,
    "title": "Retest and finish",
    "skill": "Sharpness",
    "sparring": "Technical only"
  }
];

// Every meal the plan uses. kcal and protein are per serving, from the plan's meal table.
// Dinners include the sides (200 g sweet potato, 2 cups veg, 1 tsp oil).
export const PLAN_MEALS = {
  "banana": {
    "name": "Banana",
    "detail": "On the way to the gym",
    "meal": "extra",
    "kcal": 105,
    "protein": 1
  },
  "yogurt": {
    "name": "Yogurt bowl",
    "detail": "¾ cup (6 oz) plain nonfat Greek yogurt, ¾ cup berries",
    "meal": "breakfast",
    "kcal": 155,
    "protein": 18
  },
  "bed_yogurt": {
    "name": "Bedtime yogurt",
    "detail": "¾ cup (6 oz) plain nonfat Greek yogurt, ¼ cup berries, cinnamon or vanilla",
    "meal": "extra",
    "kcal": 120,
    "protein": 18
  },
  "eggs": {
    "name": "Egg scramble",
    "detail": "1 cup egg whites, 1 whole egg, 1 cup berries",
    "meal": "breakfast",
    "kcal": 275,
    "protein": 34
  },
  "chicken_salad": {
    "name": "Chicken salad",
    "detail": "6.5 oz chicken, greens and veg, ½ cup chickpeas, 2 tbsp light vinaigrette",
    "meal": "lunch",
    "kcal": 560,
    "protein": 68
  },
  "salata": {
    "name": "Salata + 5 oz chicken",
    "detail": "Lunch Drop Southwest salad, lemon or fat-free dressing, plus 5 oz chicken from home",
    "meal": "lunch",
    "kcal": 545,
    "protein": 67
  },
  "bean_bowl": {
    "name": "Chicken bean bowl",
    "detail": "6.5 oz chicken, ¾ cup black beans, peppers, salsa",
    "meal": "lunch",
    "kcal": 535,
    "protein": 70
  },
  "steak": {
    "name": "Steak dinner",
    "detail": "7 oz lean sirloin",
    "meal": "dinner",
    "kcal": 695,
    "protein": 67
  },
  "chicken_dinner": {
    "name": "Chicken dinner",
    "detail": "8 oz chicken breast",
    "meal": "dinner",
    "kcal": 695,
    "protein": 79
  },
  "salmon": {
    "name": "Salmon dinner",
    "detail": "8 oz sockeye salmon",
    "meal": "dinner",
    "kcal": 675,
    "protein": 69
  },
  "snack": {
    "name": "Protein snack",
    "detail": "1 cup 1% cottage cheese, after the last session",
    "meal": "extra",
    "kcal": 165,
    "protein": 28
  }
};

// [date, week, AM, PM, breakfast, lunch, dinner, dinner sides, Myzone target]
const ROWS = [
  ["2027-01-01", 1, "Test: broad jump and med ball throw. Then boxing class + 45 min bag", "Easy bike, 60 min", "eggs", "chicken_salad", "salmon", "sweet potato, broccoli", 1600],
  ["2027-01-02", 1, "Boxing 9:00 (steady), ring class 10:15", "Easy walk, 60 min", "yogurt", "chicken_salad", "steak", "sweet potato, asparagus", 1600],
  ["2027-01-03", 1, "Test: 2 miles, run or fast walk. Then easy walk, 100 min total", "Rest", "eggs", "chicken_salad", "chicken_dinner", "sweet potato, green beans", 500],
  ["2027-01-04", 2, "5:50 warm-up block. Boxing 6:30 and 7:30. Test: 3 x 3 min bag rounds, count punches", "S&C A, then easy bike 30 min", "yogurt", "salata", "salmon", "sweet potato, spinach", 1600],
  ["2027-01-05", 2, "5:50 warm-up block. Boxing 6:30 and 7:30. Test: max burpees", "S&C B, then easy bike 30 min", "yogurt", "salata", "steak", "sweet potato, broccoli", 1600],
  ["2027-01-06", 2, "5:50 warm-up block. Boxing 6:30 and 7:30", "Ring class 4:30 (technical)", "yogurt", "salata", "chicken_dinner", "sweet potato, peppers", 1600],
  ["2027-01-07", 2, "Boxing 7:15 + 45 min bag, or a 2nd class", "Test: hill sprint, after a full warm-up. Then S&C A", "yogurt", "salata", "chicken_dinner", "sweet potato, green beans", 1600],
  ["2027-01-08", 2, "Boxing 8:00 + 45 min bag, or a 2nd class", "S&C B, then bike to 2,000", "yogurt", "salata", "salmon", "sweet potato, asparagus", 2000],
  ["2027-01-09", 2, "Boxing 9:00 (steady), ring class 10:15, 30 min bag", "Easy walk to 2,000", "yogurt", "chicken_salad", "steak", "sweet potato, broccoli", 2000],
  ["2027-01-10", 2, "Easy walk, 120 min + mobility", "Rest", "eggs", "chicken_salad", "chicken_dinner", "sweet potato, spinach", 600],
  ["2027-01-11", 3, "5:50 warm-up block. Boxing 6:30 and 7:30", "S&C A, then bike to 2,000", "yogurt", "salata", "salmon", "sweet potato, green beans", 2000],
  ["2027-01-12", 3, "5:50 warm-up block. Boxing 6:30 and 7:30", "S&C B, then bike to 2,000", "yogurt", "salata", "steak", "sweet potato, peppers", 2000],
  ["2027-01-13", 3, "5:50 warm-up block. Boxing 6:30 and 7:30", "Ring class 4:30 (technical). Boxing 5:30 only if you’re under 2,000", "yogurt", "salata", "chicken_dinner", "sweet potato, broccoli", 2000],
  ["2027-01-14", 3, "Boxing 7:15 + 45 min bag, or the 1-on-1 with Sean", "S&C A, bike intervals x 6, then bike to 2,000", "yogurt", "salata", "chicken_dinner", "sweet potato, asparagus", 2000],
  ["2027-01-15", 3, "Boxing 8:00 + 45 min bag, or a 2nd class", "S&C B, then bike to 2,000", "yogurt", "salata", "salmon", "sweet potato, broccoli", 2000],
  ["2027-01-16", 3, "Boxing 9:00 (steady), ring class 10:15 (hard), 30 min bag", "Easy walk to 2,000", "yogurt", "chicken_salad", "steak", "sweet potato, asparagus", 2000],
  ["2027-01-17", 3, "Easy walk, 120 min + mobility", "Rest", "eggs", "chicken_salad", "chicken_dinner", "sweet potato, green beans", 600],
  ["2027-01-18", 4, "5:50 warm-up block. Boxing 6:30 and 7:30 (MLK Day, check the app)", "S&C A, then bike to 2,000", "yogurt", "bean_bowl", "salmon", "sweet potato, spinach", 2000],
  ["2027-01-19", 4, "5:50 warm-up block. Boxing 6:30 and 7:30", "S&C B, then bike to 2,000", "yogurt", "salata", "steak", "sweet potato, broccoli", 2000],
  ["2027-01-20", 4, "5:50 warm-up block. Boxing 6:30 and 7:30", "Ring class 4:30 (technical). Boxing 5:30 only if you’re under 2,000", "yogurt", "salata", "chicken_dinner", "sweet potato, peppers", 2000],
  ["2027-01-21", 4, "Boxing 7:15 + 45 min bag, or a 2nd class", "S&C A, bike intervals x 8, then bike to 2,000", "yogurt", "salata", "chicken_dinner", "sweet potato, green beans", 2000],
  ["2027-01-22", 4, "Boxing 8:00 + 45 min bag, or a 2nd class", "S&C B, then bike to 2,000", "yogurt", "salata", "salmon", "sweet potato, asparagus", 2000],
  ["2027-01-23", 4, "Boxing 9:00 (steady), ring class 10:15 (hard), 30 min bag", "Easy walk to 2,000", "yogurt", "chicken_salad", "steak", "sweet potato, broccoli", 2000],
  ["2027-01-24", 4, "Easy walk, 120 min + mobility", "Rest", "eggs", "chicken_salad", "chicken_dinner", "sweet potato, spinach", 600],
  ["2027-01-25", 5, "5:50 easy shadowbox only. Boxing 6:30", "S&C A (light)", "yogurt", "salata", "salmon", "sweet potato, green beans", 1100],
  ["2027-01-26", 5, "5:50 easy shadowbox only. Boxing 6:30", "S&C B (light)", "yogurt", "salata", "steak", "sweet potato, peppers", 1100],
  ["2027-01-27", 5, "5:50 easy shadowbox only. Boxing 6:30", "Ring class 4:30 (easy, technical)", "yogurt", "salata", "chicken_dinner", "sweet potato, broccoli", 1100],
  ["2027-01-28", 5, "Boxing 7:15", "S&C A (light)", "yogurt", "salata", "chicken_dinner", "sweet potato, asparagus", 1100],
  ["2027-01-29", 5, "Boxing 8:00", "S&C B (light)", "yogurt", "salata", "salmon", "sweet potato, broccoli", 1100],
  ["2027-01-30", 5, "Boxing 9:00 (easy), ring class 10:15", "Rest", "yogurt", "chicken_salad", "steak", "sweet potato, asparagus", 1100],
  ["2027-01-31", 5, "Easy walk, 60 min + mobility", "Rest", "eggs", "chicken_salad", "chicken_dinner", "sweet potato, green beans", 300],
  ["2027-02-01", 6, "DEXA first, before food. Then two boxing classes, one in the evening if needed", "S&C A, then bike to 2,000", "yogurt", "salata", "salmon", "sweet potato, spinach", 2000],
  ["2027-02-02", 6, "5:50 warm-up block. Boxing 6:30 and 7:30", "S&C B, then bike to 2,000", "yogurt", "salata", "steak", "sweet potato, broccoli", 2000],
  ["2027-02-03", 6, "5:50 warm-up block. Boxing 6:30 and 7:30", "Ring class 4:30 (technical). Boxing 5:30 only if you’re under 2,000", "yogurt", "salata", "chicken_dinner", "sweet potato, peppers", 2000],
  ["2027-02-04", 6, "Boxing 7:15 + 45 min bag, or a 2nd class", "S&C A, bike intervals x 10, then bike to 2,000", "yogurt", "salata", "chicken_dinner", "sweet potato, green beans", 2000],
  ["2027-02-05", 6, "Boxing 8:00 + 45 min bag, or a 2nd class", "S&C B, then bike to 2,000", "yogurt", "salata", "salmon", "sweet potato, asparagus", 2000],
  ["2027-02-06", 6, "Boxing 9:00 (steady), ring class 10:15 (hard), 30 min bag", "Easy walk to 2,000", "yogurt", "chicken_salad", "steak", "sweet potato, broccoli", 2000],
  ["2027-02-07", 6, "Easy walk, 120 min + mobility", "Rest", "eggs", "chicken_salad", "chicken_dinner", "sweet potato, spinach", 600],
  ["2027-02-08", 7, "5:50 warm-up block. Boxing 6:30 and 7:30", "S&C A, then bike to 2,000", "yogurt", "salata", "salmon", "sweet potato, green beans", 2000],
  ["2027-02-09", 7, "5:50 warm-up block. Boxing 6:30 and 7:30", "S&C B, then bike to 2,000", "yogurt", "salata", "steak", "sweet potato, peppers", 2000],
  ["2027-02-10", 7, "5:50 warm-up block. Boxing 6:30 and 7:30", "Ring class 4:30 (technical). Boxing 5:30 only if you’re under 2,000", "yogurt", "salata", "chicken_dinner", "sweet potato, broccoli", 2000],
  ["2027-02-11", 7, "Boxing 7:15 + 45 min bag, or a 2nd class", "S&C A, bike intervals x 10, then bike to 2,000", "yogurt", "salata", "chicken_dinner", "sweet potato, asparagus", 2000],
  ["2027-02-12", 7, "Boxing 8:00 + 30 min bag", "Rest", "yogurt", "salata", "salmon", "sweet potato, broccoli", 1000],
  ["2027-02-13", 7, "Easy bike 20 min, then fight sim in ring class 10:15", "Easy walk, 45 min", "yogurt", "chicken_salad", "steak", "sweet potato, asparagus", 1000],
  ["2027-02-14", 7, "Easy walk, 100 min + mobility", "Rest", "eggs", "chicken_salad", "chicken_dinner", "sweet potato, green beans", 500],
  ["2027-02-15", 8, "5:50 warm-up block. Boxing 6:30 and 7:30 (Presidents’ Day, check the app)", "S&C A, then bike to 2,000", "yogurt", "bean_bowl", "salmon", "sweet potato, spinach", 2000],
  ["2027-02-16", 8, "5:50 warm-up block. Boxing 6:30 and 7:30", "S&C B, then bike to 2,000", "yogurt", "salata", "steak", "sweet potato, broccoli", 2000],
  ["2027-02-17", 8, "5:50 warm-up block. Boxing 6:30 and 7:30", "Ring class 4:30 (technical). Boxing 5:30 only if you’re under 2,000", "yogurt", "salata", "chicken_dinner", "sweet potato, peppers", 2000],
  ["2027-02-18", 8, "Boxing 7:15 + 45 min bag, or a 2nd class", "S&C A, bike intervals x 8, then bike to 2,000", "yogurt", "salata", "chicken_dinner", "sweet potato, green beans", 2000],
  ["2027-02-19", 8, "Boxing 8:00 + 30 min bag", "Rest", "yogurt", "salata", "salmon", "sweet potato, asparagus", 1000],
  ["2027-02-20", 8, "Easy bike 20 min, then fight sim in ring class 10:15", "Easy walk, 45 min", "yogurt", "chicken_salad", "steak", "sweet potato, broccoli", 1000],
  ["2027-02-21", 8, "Easy walk, 70 min + mobility", "Rest", "eggs", "chicken_salad", "chicken_dinner", "sweet potato, spinach", 350],
  ["2027-02-22", 9, "5:50 easy shadowbox only. Boxing 6:30. Retest: 3 x 3 min bag rounds", "Rest", "yogurt", "salata", "salmon", "sweet potato, green beans", 900],
  ["2027-02-23", 9, "Retest: broad jump and med ball throw. Then boxing class. Retest: max burpees", "Rest", "yogurt", "salata", "steak", "sweet potato, peppers", 900],
  ["2027-02-24", 9, "Retest: 2 miles, run or fast walk", "Ring class 4:30 (technical)", "yogurt", "salata", "chicken_dinner", "sweet potato, broccoli", 900],
  ["2027-02-25", 9, "Last class, 7:15. Retest: hill sprint, after a full warm-up", "Rest", "yogurt", "salata", "chicken_dinner", "sweet potato, asparagus", 900]
];

export const PLAN_DAYS = ROWS.map(([date, week, am, pm, breakfast, lunch, dinner, sides, myzone]) =>
  ({ date, week, am, pm, breakfast, lunch, dinner, sides, myzone }));

const BY_DATE = new Map(PLAN_DAYS.map(d => [d.date, d]));
export function planDay(iso){ return BY_DATE.get(iso) || null; }
// S&C sessions, copied from the plan doc's "S&C sessions" section (2027-01-01).
export const SC = {
  A: { title: 'S&C A: legs and hips', moves: [
    ['Broad jump', '3', 'Stick the landing, rest 60 to 90 seconds'],
    ['Rotational med ball throw', '5 per side', 'Drive from the back hip'],
    ['Kettlebell swing', '8', 'Snap the hips'],
    ['Dumbbell split squat', '8 per side', 'Left leg first, plus 1 extra set on the left'],
    ['Romanian deadlift', '8', 'Moderate weight, slow down, fast up'],
    ['Pallof press', '10 per side', 'Pair with the deadlift to save time']
  ], note: 'The extra left-leg set is there because your DEXA showed 3.9 lb less lean mass in the left leg than the right.' },
  B: { title: 'S&C B: upper body and rotation', moves: [
    ['Med ball chest throw', '5', 'Max speed, full reset each rep'],
    ['Rotational med ball slam', '5 per side', 'Fast and loose'],
    ['Landmine punch-press', '6 per side', 'Light, thrown like a cross'],
    ['One-arm dumbbell row', '10 per side', 'Pair with push-ups'],
    ['Push-up or dumbbell bench', '8', 'Fast on the way up'],
    ['Band pull-apart', '15', 'Pair with neck holds'],
    ['Neck holds', '15 seconds each direction', 'Gentle pressure with your hand']
  ], note: 'B stays at 2 sets all camp because it lands the day before ring class and your arms need to be fresh.' }
};
export const SC_INTRO = 'Fast and explosive, not heavy. About 40 minutes with a 5-minute warm-up. Explosive moves first, and end a set when you slow down.';
export const SC_INTERVALS = 'Bike intervals: 30 seconds hard, 90 seconds easy.';
// Sets and weight by week: [A sets, B sets, weight note]
export const SC_WEEKS = {
  2: [2, 2, 'Find weights that leave 4 good reps in the tank'],
  3: [3, 2, 'Same weights as week 2'],
  4: [3, 2, 'Go up slightly, leave 3 reps in the tank'],
  5: [2, 2, 'Light week: back to week 2 weights'],
  6: [3, 2, 'Week 4 weights'],
  7: [3, 2, 'Go up slightly if every rep stayed fast'],
  8: [2, 2, 'Same as week 7']
};

export function planWeek(n){ return WEEKS.find(w => w.n === n) || null; }

// The day's planned meals in eating order: banana, breakfast, lunch, dinner, snack,
// and on yogurt-bowl days the other half of the yogurt before bed (plan change 2026-12-29).
export function plannedMeals(iso){
  const d = planDay(iso);
  if (!d) return [];
  const dinner = Object.assign({}, PLAN_MEALS[d.dinner], { detail: PLAN_MEALS[d.dinner].detail + ', ' + d.sides });
  const out = [
    Object.assign({ key:'banana' }, PLAN_MEALS.banana),
    Object.assign({ key:d.breakfast }, PLAN_MEALS[d.breakfast]),
    Object.assign({ key:d.lunch }, PLAN_MEALS[d.lunch]),
    Object.assign({ key:d.dinner }, dinner),
    Object.assign({ key:'snack' }, PLAN_MEALS.snack)
  ];
  if (d.breakfast === 'yogurt') out.push(Object.assign({ key:'bed_yogurt' }, PLAN_MEALS.bed_yogurt));
  return out;
}
