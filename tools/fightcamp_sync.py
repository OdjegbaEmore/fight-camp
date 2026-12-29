#!/usr/bin/env python3
"""FightCamp "Your Workout Summary" emails -> Supabase `fightcamp_workouts`.

Same shape as myzone_sync.py: whatever fetches the email (the HomeLab sync
runner on the Air) hands the messages over as JSON, and this script decides
what to write.

    python3 tools/fightcamp_sync.py --emails emails.json --key-file PATH [--apply]

    [{"id": "...", "subject": "...", "snippet" or "body": "...", "sentAt": "2026-12-19T21:00:55Z"}]

Without --apply it prints the plan and writes nothing. Standard library only,
Python 3.9.

What the email holds (Dec 2026), and so what this stores, one row per workout:
date, title, type, round length, Output, Strikes, total time, calories,
average and peak HR. No punch speed, no punch type, no start time.

Rules:
  * the workout date comes from the email BODY, never the send time, same as
    Myzone: an evening session can be mailed after midnight UTC;
  * the email ends with a "This month in FightCamp" block that repeats the
    Strikes, Output and Calories labels with MONTHLY totals. Everything from
    the streak line on is cut off before any number is read;
  * one email = one workout, keyed on the Gmail message id, so re-running the
    sync over the same emails changes nothing;
  * entries.training_cal is NOT touched. FightCamp calories are kept on the
    workout row only, because a FightCamp session worn with the Myzone belt
    would otherwise be counted twice.
"""

import argparse
import html
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from archetype_sync import ApiError, Supabase, read_service_key  # noqa: E402

SENDER = 'info@joinfightcamp.com'
TABLE = 'fightcamp_workouts'

MONTHS = {m: i for i, m in enumerate(
    ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august',
     'september', 'october', 'november', 'december'], 1)}

DATE = re.compile(r'(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day,\s+([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})', re.I)
# Where this workout's numbers stop and the streak / monthly block starts.
TAIL = re.compile(r'You are on a\b|This month in FightCamp', re.I)
HEAD = re.compile(r'Workout summary\s+(.*?)\s+Your numbers\s+(.*)', re.I | re.S)
ROUND = re.compile(r'\s*(\d+(?:\.\d+)?)\s*min$', re.I)

METRICS = [
    ('output', re.compile(r'\bOutput\s+([\d,]+)', re.I)),
    ('strikes', re.compile(r'\b(?:Strikes|Punches)\s+([\d,]+)', re.I)),
    ('minutes', re.compile(r'\b(?:Total\s+)?workout time\s+(\d+)\s*min', re.I)),
    ('calories', re.compile(r'\bCalories\s+([\d,]+)', re.I)),
    ('avg_hr', re.compile(r'\bAverage HR\s+(\d+)', re.I)),
    ('peak_hr', re.compile(r'\bPeak HR\s+(\d+)', re.I)),
]

COLUMNS = ('date', 'workout_title', 'workout_type', 'round_min', 'output', 'strikes',
           'minutes', 'calories', 'avg_hr', 'peak_hr', 'message_id', 'email_sent_at')


def _int(s):
    return int(s.replace(',', ''))


def split_title(head):
    """'Freestyle gym workout Freestyle Freestyle' -> ('Freestyle gym workout', 'Freestyle').

    The email shows a title, then the workout type twice (a tag and a label).
    Once the whitespace is collapsed the boundaries are gone, so look for a
    phrase that is repeated at the very end. If there isn't one, keep it all
    as the title rather than guess.
    """
    words = head.split()
    for n in range(len(words) // 2, 0, -1):
        if len(words) > 2 * n and words[-n:] == words[-2 * n:-n]:
            return ' '.join(words[:-2 * n]), ' '.join(words[-n:])
    return head.strip() or None, None


def parse_email(msg):
    """One message -> a workout dict, or None if it is not a parsable summary
    (FightCamp sends marketing mail from the same address)."""
    text = msg.get('body') or msg.get('snippet') or ''
    text = re.sub(r'\s+', ' ', html.unescape(text).replace('\u00a0', ' '))
    cut = TAIL.search(text)
    if cut:
        text = text[:cut.start()]

    d, h = DATE.search(text), HEAD.search(text)
    if not (d and h) or d.group(1).lower() not in MONTHS:
        return None

    head, numbers = h.group(1).strip(), h.group(2)
    round_min = None
    r = ROUND.search(head)
    if r:
        round_min = float(r.group(1))
        round_min = int(round_min) if round_min.is_integer() else round_min
        head = head[:r.start()]
    title, wtype = split_title(head)

    row = {
        'date': '%04d-%02d-%02d' % (int(d.group(3)), MONTHS[d.group(1).lower()], int(d.group(2))),
        'workout_title': title,
        'workout_type': wtype,
        'round_min': round_min,
        'message_id': msg.get('id'),
        'email_sent_at': msg.get('sentAt') or msg.get('date'),
    }
    for col, rx in METRICS:
        m = rx.search(numbers)
        row[col] = _int(m.group(1)) if m else None
    if row['output'] is None and row['strikes'] is None:
        return None
    return row


def looks_like_summary(msg):
    return 'workout summary' in (msg.get('subject') or '').lower()


def dedupe(workouts):
    """One per message id (the runner can hand the same email over twice)."""
    best = {}
    for w in workouts:
        if w:
            best[w['message_id']] = w
    return sorted(best.values(), key=lambda w: (w['date'], w['email_sent_at'] or ''))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    ap.add_argument('--emails', required=True, help='JSON list of FightCamp summary messages')
    ap.add_argument('--key-file', required=True, help='local file holding the service_role JWT')
    ap.add_argument('--apply', action='store_true', help='write; without it, print the plan only')
    a = ap.parse_args(argv)

    emails = json.load(open(a.emails))
    parsed = [parse_email(m) for m in emails]
    unparsed = [m.get('subject') for m, p in zip(emails, parsed) if p is None and looks_like_summary(m)]
    fresh = dedupe(parsed)
    mode = 'APPLY' if a.apply else 'DRY RUN'

    print('%s · %d emails · %d workouts' % (mode, len(emails), len(fresh)))
    for s in unparsed:
        print('WARN unparsed FightCamp summary: %s' % s)
    for w in fresh:
        print('  WORKOUT %s %-28s out %4s  strikes %5s  %3s min  %4s kcal  HR %s/%s' % (
            w['date'], (w['workout_title'] or '?')[:28], w['output'], w['strikes'],
            w['minutes'], w['calories'], w['avg_hr'], w['peak_hr']))

    sb = Supabase(read_service_key(a.key_file))
    stored_ids = set()
    if fresh:
        try:
            ids = ','.join(str(w['message_id']) for w in fresh)
            rows = sb.call('GET', '%s?select=message_id&message_id=in.(%s)' % (TABLE, ids)) or []
            stored_ids = {r['message_id'] for r in rows}
        except ApiError as e:
            if a.apply:
                sys.exit('The %s table is missing or unreadable. Run supabase-phase8.sql first. (%s)'
                         % (TABLE, e))
            print('WARN %s table not found yet; run supabase-phase8.sql before --apply' % TABLE)

    new = [w for w in fresh if w['message_id'] not in stored_ids]
    upserted = 0
    if a.apply and fresh:
        try:
            body = [{k: w[k] for k in COLUMNS} for w in fresh]
            sb.call('POST', TABLE + '?on_conflict=message_id', body,
                    prefer='resolution=merge-duplicates,return=minimal')
            upserted = len(body)
        except ApiError as e:
            sys.exit('WRITE FAILED — %s' % e)

    print('SUMMARY ' + json.dumps({
        'mode': mode.lower(), 'workouts': len(fresh), 'unparsed': len(unparsed),
        'new': len(new), 'already_stored': len(fresh) - len(new), 'upserted': upserted}))


if __name__ == '__main__':
    main()
