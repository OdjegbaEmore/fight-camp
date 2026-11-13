#!/usr/bin/env python3
"""Myzone workout summary emails -> Supabase `workouts` and `entries.training_cal`.

The deterministic half of the old `myzone-calorie-sync` scheduled task, so the
rules live in code an unattended run executes rather than prose it re-derives.
Whatever fetches the email (the HomeLab sync runner on the Air, or a Claude
task) hands the messages over as JSON, exactly as for archetype_sync.py:

    python3 tools/myzone_sync.py --emails emails.json --key-file PATH [--apply]

    [{"id": "...", "subject": "...", "snippet" or "body": "...", "sentAt": "2026-11-13T15:45:46Z"}]

Without --apply it prints the plan and writes nothing. Standard library only.

Rules, all carried over from the scheduled task:
  * the workout date comes from the email BODY, never the send time: evening
    sessions are mailed after midnight UTC, so the metadata date is a day late;
  * a real session is (date, start time). Myzone resends corrected summaries in
    which the end time, minutes and calories shift but the start does not; of a
    group, the most recently SENT email wins;
  * a day's training_cal is the sum of its sessions; a day the user typed by
    hand (training_cal_manual) is never touched;
  * a daily total over 6000 kcal suggests a missed duplicate and is not written;
  * `workouts.name` belongs to the user (and archetype_sync) and is never sent.

One deliberate change: the daily total is summed over the sessions STORED for
that day merged with the fresh ones, not over the fresh ones alone. With only
the email window, a morning session mailed just outside it would drop out and
the evening one would overwrite the day's total with half of it.
"""

import argparse
import datetime as dt
import html
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from archetype_sync import ApiError, Supabase, read_service_key, q  # noqa: E402

SENDER = 'moves@myzone.org'
IMPLAUSIBLE_DAY_KCAL = 6000

MONTHS = {m: i for i, m in enumerate(
    ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august',
     'september', 'october', 'november', 'december'], 1)}

DATE = re.compile(r'(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day,\s+([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})', re.I)
# Two formats seen in the wild. Before ~Aug 2026: "05:01 pm - 07:03 pm",
# "Minutes 122", "Calories 1293". Since: "07:29 – 09:06", "Duration 96 min",
# "Calories 634 kcal". The dash is an en dash in the new one.
TIMES = re.compile(r'(\d{1,2}:\d{2})\s*([ap]m)?\s*[-–—]\s*(\d{1,2}:\d{2})\s*([ap]m)?', re.I)
MINUTES = re.compile(r'(?:Minutes|Duration)\s*(\d+)', re.I)
EFFORT = re.compile(r'Avg\.?\s*Effort\s*(\d+)\s*%', re.I)
CALORIES = re.compile(r'Calories\s*(\d+)', re.I)


def to24(hhmm, ampm):
    h, m = (int(x) for x in hhmm.split(':'))
    if ampm:
        h = h % 12 + (12 if ampm.lower() == 'pm' else 0)
    if not (0 <= h < 24 and 0 <= m < 60):
        return None
    return '%02d:%02d:00' % (h, m)


def parse_email(msg):
    """One message -> a session dict, or None if it is not a parsable summary."""
    text = msg.get('body') or msg.get('snippet') or ''
    text = re.sub(r'\s+', ' ', html.unescape(text))
    d, t = DATE.search(text), TIMES.search(text)
    mins, eff, cal = MINUTES.search(text), EFFORT.search(text), CALORIES.search(text)
    if not (d and t and cal) or d.group(1).lower() not in MONTHS:
        return None
    start = to24(t.group(1), t.group(2))
    if not start:
        return None
    return {
        'message_id': msg.get('id'),
        'sent_at': msg.get('sentAt') or msg.get('date'),
        'date': '%04d-%02d-%02d' % (int(d.group(3)), MONTHS[d.group(1).lower()], int(d.group(2))),
        'start_time': start,
        'minutes': int(mins.group(1)) if mins else None,
        'avg_effort': int(eff.group(1)) if eff else None,
        'calories': int(cal.group(1)),
    }


def looks_like_summary(msg):
    return 'workout summary' in (msg.get('subject') or '').lower()


def _when(s):
    s = str(s)
    if s.isdigit():  # Gmail internalDate, ms
        return dt.datetime.fromtimestamp(int(s) / 1000, dt.timezone.utc)
    return dt.datetime.fromisoformat(s.replace('Z', '+00:00'))


def dedupe(sessions):
    """One per (date, start_time): the most recently sent email wins."""
    best = {}
    for s in sorted((s for s in sessions if s), key=lambda s: _when(s['sent_at'])):
        best[(s['date'], s['start_time'])] = s
    return sorted(best.values(), key=lambda s: (s['date'], s['start_time']))


def daily_totals(fresh, stored):
    """{date: kcal} for every date that has a fresh session, summing the stored
    sessions of that date overlaid with the fresh ones."""
    dates = {s['date'] for s in fresh}
    by_key = {(w['date'], str(w['start_time'])[:8]): w.get('calories') or 0
              for w in stored if w['date'] in dates}
    for s in fresh:
        by_key[(s['date'], s['start_time'])] = s['calories']
    totals = {}
    for (date, _), kcal in by_key.items():
        totals[date] = totals.get(date, 0) + kcal
    return totals


def plan_entries(totals, stored_entries):
    """Decide what to do with each day. -> list of (action, date, total, detail)."""
    by_date = {e['date']: e for e in stored_entries}
    out = []
    for date in sorted(totals):
        total, row = totals[date], by_date.get(date)
        if total > IMPLAUSIBLE_DAY_KCAL:
            out.append(('implausible', date, total, 'over %d kcal, not written' % IMPLAUSIBLE_DAY_KCAL))
        elif row is None:
            out.append(('insert', date, total, 'new day'))
        elif row.get('training_cal_manual'):
            out.append(('manual', date, total, 'typed by hand (%s), left alone' % row.get('training_cal')))
        elif row.get('training_cal') != total:
            out.append(('update', date, total, 'was %s' % row.get('training_cal')))
        else:
            out.append(('unchanged', date, total, ''))
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    ap.add_argument('--emails', required=True, help='JSON list of Myzone summary messages')
    ap.add_argument('--key-file', required=True, help='local file holding the service_role JWT')
    ap.add_argument('--apply', action='store_true', help='write; without it, print the plan only')
    a = ap.parse_args(argv)

    emails = json.load(open(a.emails))
    parsed = [parse_email(m) for m in emails]
    unparsed = [m.get('subject') for m, p in zip(emails, parsed) if p is None and looks_like_summary(m)]
    fresh = dedupe(parsed)
    mode = 'APPLY' if a.apply else 'DRY RUN'

    print('%s · %d emails · %d parsed · %d sessions after removing resends'
          % (mode, len(emails), sum(1 for p in parsed if p), len(fresh)))
    for s in unparsed:
        print('WARN unparsed Myzone email: %s' % s)
    for s in fresh:
        print('  SESSION %s %s %4s min %3s%% %5s kcal' % (
            s['date'], s['start_time'][:5], s['minutes'], s['avg_effort'], s['calories']))

    sb = Supabase(read_service_key(a.key_file))
    dates = sorted({s['date'] for s in fresh})
    stored, entries, has_workouts = [], [], True
    if dates:
        in_list = 'in.(%s)' % ','.join(dates)
        try:
            stored = sb.call('GET', 'workouts?select=date,start_time,calories&date=' + q(in_list)) or []
        except ApiError:
            has_workouts = False
        entries = sb.call('GET', 'entries?select=date,training_cal,training_cal_manual&date=' + q(in_list)) or []

    plan = plan_entries(daily_totals(fresh, stored), entries)
    for action, date, total, detail in plan:
        print('  DAY %s %-11s %5d kcal  %s' % (date, action, total, detail))

    upserted = 0
    if a.apply:
        try:
            for action, date, total, _ in plan:
                if action == 'insert':
                    sb.call('POST', 'entries', {'date': date, 'weight': None, 'extra_cal': 0,
                                                'training_cal': total, 'notes': '',
                                                'training_cal_manual': False}, prefer='return=minimal')
                elif action == 'update':
                    # Guarded: if the user switched the day to manual meanwhile, 0 rows match.
                    sb.call('PATCH', 'entries?date=eq.%s&training_cal_manual=eq.false' % q(date),
                            {'training_cal': total}, prefer='return=minimal')
            if has_workouts and fresh:
                # Never `name`: a merge-duplicates upsert would wipe the user's label.
                rows = [{k: s[k] for k in ('date', 'start_time', 'minutes', 'avg_effort', 'calories')}
                        for s in fresh]
                sb.call('POST', 'workouts?on_conflict=date,start_time', rows,
                        prefer='resolution=merge-duplicates,return=minimal')
                upserted = len(rows)
        except ApiError as e:
            sys.exit('WRITE FAILED — %s' % e)

    count = lambda k: sum(1 for p in plan if p[0] == k)  # noqa: E731
    print('SUMMARY ' + json.dumps({
        'mode': mode.lower(), 'sessions': len(fresh), 'unparsed': len(unparsed),
        'days_inserted': count('insert') if a.apply else 0,
        'days_updated': count('update') if a.apply else 0,
        'days_would_change': count('insert') + count('update'),
        'days_unchanged': count('unchanged'), 'days_manual': count('manual'),
        'days_implausible': count('implausible'), 'workouts_upserted': upserted}))


if __name__ == '__main__':
    main()
