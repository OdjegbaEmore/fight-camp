#!/usr/bin/env python3
"""Build a preview of the slim app with sample data and no login.

    python3 tools/preview/build.py [OUT_DIR]      # default: _preview_build/

Copies index.html and js/ into OUT_DIR, swaps the real Supabase client for
tools/preview/mock-supabase.js, and fills it with made-up sample data around
Thu, Jan 14, 2027 (week 3 of the camp). Nothing here touches the real database.
Serve OUT_DIR over http (ES modules don't load from file://).
"""
import datetime as dt
import json
import pathlib
import random
import shutil
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / '_preview_build'
import os
NOW = os.environ.get('PREVIEW_NOW', '2027-01-14T19:30:00')
NO_PHASE10 = bool(os.environ.get('NO_PHASE10'))
TODAY = dt.date(2027, 1, 14)
random.seed(7)

D = lambda s: dt.date.fromisoformat(s)
iso = lambda d: d.isoformat()
days = lambda a, b: [a + dt.timedelta(n) for n in range((b - a).days + 1)]

db = {k: [] for k in ['entries', 'dexa_scans', 'settings', 'workouts', 'reservations', 'camps', 'fightcamp_workouts',
                      'oura_daily', 'fight_log', 'food_log', 'skill_ratings', 'workout_templates', 'template_sessions',
                      'foods', 'recipes', 'meal_plans', 'content', 'news', 'planner_entries', 'grocery_items']}
ids = iter(range(1, 100000))

db['settings'].append({'id': 1, 'rmr': 2140, 'base_cal': 1500, 'fight_name': None, 'fight_date': None, 'fight_weight': None})
db['dexa_scans'] += [
    {'id': next(ids), 'date': '2026-06-18', 'label': 'Pre-Camp Baseline', 'weight': 280, 'bf': 30.9, 'lean': 183.8},
    {'id': next(ids), 'date': '2026-08-31', 'label': 'Post-Camp Scan', 'weight': 255.4, 'bf': 27.5, 'lean': 175.9},
]
db['camps'] += [
    {'id': next(ids), 'name': 'Winter Arc', 'start_date': '2026-10-02', 'end_date': '2026-12-25', 'target_weight': 225, 'archived': True},
    {'id': next(ids), 'name': 'Winter Fight Camp', 'start_date': '2027-01-01', 'end_date': '2027-02-25', 'target_weight': 245, 'archived': False},
]

# --- training: classes, Myzone workouts, FightCamp ---------------------------
def cls(d, t, name, coach):
    r = {'id': next(ids), 'date': iso(d), 'start_time': t + ':00', 'class_name': name, 'instructors': coach,
         'status': 'booked', 'no_show': False}
    db['reservations'].append(r); return r

def wk(d, t, minutes, cal, effort, name=None):
    w = {'id': next(ids), 'date': iso(d), 'start_time': t + ':00', 'minutes': minutes, 'calories': cal,
         'avg_effort': effort, 'name': name}
    db['workouts'].append(w); return w

def fc(d, minutes, strikes, output, title='Freestyle gym workout', speed=None):
    db['fightcamp_workouts'].append({'id': next(ids), 'date': iso(d), 'workout_title': title, 'workout_type': 'Freestyle',
        'round_min': 3, 'output': output, 'strikes': strikes, 'minutes': minutes, 'calories': int(minutes * 9.5),
        'avg_hr': 141, 'peak_hr': 171, 'message_id': 'm%d' % next(ids), 'avg_speed': speed, 'workout_link': None})

sessions_by_day = {}
for d in days(D('2026-12-20'), TODAY):
    wd = d.weekday(); j = lambda: random.randint(-40, 40)
    if d < D('2027-01-01'):
        if wd < 5: cls(d, '06:30', 'Archetype Boxing', 'Sean'); wk(d, '06:28', 60, 650 + j(), 72, 'Archetype Boxing')
        continue
    if d == D('2027-01-01'):
        cls(d, '09:00', 'Archetype Boxing', 'Sean'); wk(d, '08:55', 110, 1020 + j(), 70, 'Archetype Boxing')
        wk(d, '16:00', 60, 560 + j(), 58); continue
    if wd in (0, 1, 2):     # Mon-Wed: two AM classes
        cls(d, '06:30', 'Archetype Boxing', 'Sean'); cls(d, '07:30', 'Archetype Boxing', 'Mia')
        wk(d, '06:28', 58, 640 + j(), 74, 'Archetype Boxing'); wk(d, '07:29', 57, 600 + j(), 71, 'Archetype Boxing')
        if wd == 2:
            cls(d, '16:30', 'Boxing Ring Class (Coach Approval Required)', 'Sean')
            wk(d, '16:28', 60, 610 + j(), 78, 'Boxing Ring Class')
        else:
            wk(d, '17:40', 82, 850 + j(), 61)
        if d == D('2027-01-04'): fc(d, 12, 410, 168, 'Bag test: 3 x 3 min', 16.1)
    elif wd in (3, 4):      # Thu/Fri: one class + bag
        t = '07:15' if wd == 3 else '08:00'
        cls(d, t, 'Archetype Boxing', 'Sean'); wk(d, '07:13' if wd == 3 else '07:58', 61, 700 + j(), 75, 'Archetype Boxing')
        bag = '08:20' if wd == 3 else '09:05'
        wk(d, bag, 44, 430 + j(), 70); fc(d, 45, 2050 + j() * 5, 590 + j(), speed=17.1 if d < D('2027-01-14') else None)
        wk(d, '17:30', 85, 860 + j(), 60)
    elif wd == 5:           # Sat: boxing + ring class, one long recording, then bag
        cls(d, '09:00', 'Saturday Boxing', 'Mia'); cls(d, '10:15', 'Boxing Ring Class (Coach Approval Required)', 'Sean')
        wk(d, '08:58', 135, 1450 + j(), 73, 'Saturday Boxing + Boxing Ring Class')
        wk(d, '16:00', 70, 560 + j(), 52)
    else:                   # Sun: long walk
        wk(d, '09:10', 120, 560 + j(), 41)

# entries: weight + Myzone day totals
w = 270.0
for d in days(D('2026-12-01'), TODAY):
    w -= random.uniform(0.15, 0.55) if d >= D('2026-12-28') else random.uniform(-0.1, 0.25)
    tc = sum(x['calories'] for x in db['workouts'] if x['date'] == iso(d))
    weigh = None if random.random() < 0.12 else round(w + random.uniform(-1.2, 1.2), 1)
    db['entries'].append({'date': iso(d), 'weight': weigh, 'extra_cal': 0, 'training_cal': tc, 'notes': '',
                          'training_cal_manual': False, 'rmr_used': 2140, 'base_cal_used': 1500})

# Oura
for d in days(D('2026-11-20'), TODAY):
    sleep = random.randint(355, 480); hrv = random.uniform(40, 56)
    if d == TODAY: sleep, hrv = 412, 47.2
    db['oura_daily'].append({'day': iso(d), 'readiness_score': random.randint(64, 90) if d != TODAY else 79,
        'sleep_score': random.randint(60, 88), 'activity_score': random.randint(70, 95), 'total_sleep_min': sleep,
        'deep_sleep_min': random.randint(55, 95), 'rem_sleep_min': random.randint(70, 110), 'sleep_efficiency': 88,
        'avg_hrv': round(hrv, 1), 'lowest_hr': random.randint(51, 58), 'avg_sleep_hr': 60.2,
        'temp_deviation': round(random.uniform(-0.3, 0.3), 2), 'steps': random.randint(6000, 14000), 'active_calories': 900})

# Notes
def res(d, start):
    return next(r for r in db['reservations'] if r['date'] == iso(d) and r['start_time'].startswith(start))
db['fight_log'] += [
    {'id': next(ids), 'date': '2027-01-13', 'kind': 'spar', 'rounds': 4, 'partner': 'Marcus', 'feel': 7,
     'worked': 'Kept my right hand home on the jab.', 'fix': 'Dropping my level too early before the body shot.',
     'video_url': None, 'class_name': 'Boxing Ring Class', 'session_key': 'r:%d' % res(D('2027-01-13'), '16:30')['id']},
    {'id': next(ids), 'date': '2027-01-09', 'kind': 'spar', 'rounds': 3, 'partner': 'Dre', 'feel': 6,
     'worked': 'Moved off the line after combinations.', 'fix': 'Hands dropped in round 3.',
     'video_url': None, 'class_name': 'Boxing Ring Class', 'session_key': 'r:%d' % res(D('2027-01-09'), '10:15')['id']},
    {'id': next(ids), 'date': '2027-01-11', 'kind': 'workout', 'rounds': None, 'partner': None, 'feel': 6,
     'worked': 'Split squats heavy on the left. Kept the same weight. Bike was easy.', 'fix': None, 'video_url': None,
     'class_name': None, 'session_key': 'w:%d' % next(x for x in db['workouts'] if x['date'] == '2027-01-11' and x['start_time'] == '17:40:00')['id']},
]

# Food: the plan's meals, ticked, with a few extras
sys.path.insert(0, str(ROOT / 'tools' / 'preview'))
plan_src = (ROOT / 'js' / 'camp-plan.js').read_text()
meals = json.loads(plan_src.split('export const PLAN_MEALS = ')[1].split(';\n')[0])
rows = json.loads(plan_src.split('const ROWS = ')[1].split(';\n')[0])
for r in rows:
    d = D(r[0])
    if d > TODAY: break
    keys = ['banana', r[4], r[5], r[6], 'snack'] + (['bed_yogurt'] if r[4] == 'yogurt' else [])
    if d == TODAY: keys = ['banana', r[4], r[5]]
    for k in keys:
        m = meals[k]
        db['food_log'].append({'id': next(ids), 'date': iso(d), 'meal': m['meal'], 'name': m['name'], 'qty': 1, 'unit': 'serving',
                               'kcal': m['kcal'], 'protein': m['protein'], 'fat': None, 'carb': None, 'source': 'plan',
                               'logged_at': iso(d) + 'T12:00:00', 'food_id': None, 'recipe_id': None})
    if d.weekday() in (5,) or d == TODAY:
        db['food_log'].append({'id': next(ids), 'date': iso(d), 'meal': 'extra', 'name': 'Protein bar', 'qty': 1, 'unit': 'serving',
                               'kcal': 200, 'protein': 20, 'fat': None, 'carb': None, 'source': 'manual',
                               'logged_at': iso(d) + 'T15:00:00', 'food_id': None, 'recipe_id': None})
    if d == D('2027-01-09'):
        db['food_log'].append({'id': next(ids), 'date': iso(d), 'meal': 'extra', 'name': 'Coffee with milk', 'qty': 1, 'unit': 'serving',
                               'kcal': 60, 'protein': 3, 'fat': None, 'carb': None, 'source': 'manual',
                               'logged_at': iso(d) + 'T09:00:00', 'food_id': None, 'recipe_id': None})

# --- assemble -----------------------------------------------------------------
if OUT.exists(): shutil.rmtree(OUT)
OUT.mkdir(parents=True)
shutil.copytree(ROOT / 'js', OUT / 'js')
for f in ['manifest.json', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png']:
    if (ROOT / f).exists(): shutil.copy(ROOT / f, OUT / f)
html = (ROOT / 'index.html').read_text()
real = '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js"></script>'
assert real in html
mock = (ROOT / 'tools' / 'preview' / 'mock-supabase.js').read_text()
html = html.replace(real, '<script>window.PREVIEW_NOW=%s;window.PREVIEW_DB=%s;%s</script>\n<script>%s</script>'
                    % (json.dumps(NOW), json.dumps(db),
                       "window.PREVIEW_MISSING_P10=1;" if NO_PHASE10 else '', mock))
html = html.replace('<link rel="manifest" href="manifest.json">', '')
html = html.replace('<main class="app">', '<main class="app"><div class="sub" style="text-align:center;margin:-6px 0 6px">Preview · sample data · pretend today is Thu, Jan 14, 7:30 PM. Nothing saves.</div>')
(OUT / 'index.html').write_text(html)
classic = (ROOT / 'classic.html').read_text()
if real in classic:
    classic = classic.replace(real, '<script>window.PREVIEW_NOW=%s;window.PREVIEW_DB=%s;</script>\n<script>%s</script>'
                              % (json.dumps(NOW), json.dumps(db), mock)).replace('<link rel="manifest" href="manifest.json">', '')
    (OUT / 'classic.html').write_text(classic)
# no service worker in previews
main = (OUT / 'js' / 'main.js').read_text().replace("navigator.serviceWorker.register('sw.js').catch(() => {});", "")
(OUT / 'js' / 'main.js').write_text(main)
print('built', OUT, {k: len(v) for k, v in db.items() if v})
