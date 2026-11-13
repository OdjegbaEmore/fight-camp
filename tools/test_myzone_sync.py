#!/usr/bin/env python3
"""Checks for myzone_sync.py's rules, on real Myzone email text. No network, no key.

    python3 tools/test_myzone_sync.py
"""

import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import myzone_sync as mz  # noqa: E402

SUBJECT = 'Your Myzone Workout Summary'

# Format since ~Aug 2026, as Gmail's plain-text body gives it (newlines and all).
NEW_BODY = ('Workout summary\n\nFriday, November 13, 2026\n\n07:29 – 09:06\n\nYour workout stats\n\n'
            '● MEPs earned\n\n96\n\nDuration\n\n96 min\n\nAvg. effort\n\n53%\n\nCalories\n\n634 kcal\n\n'
            'Avg. HR\n\n102 bpm\n\nZones by minutes\n\n07:29\n\n07:53\n\n08:17')


def msg(snippet, sent, mid='m'):
    return {'id': mid, 'subject': SUBJECT, 'snippet': snippet, 'sentAt': sent}


# Real pairs: Myzone resent each session with a shifted end time and new numbers.
NOV10_FIRST = msg('Workout summary Tuesday, November 10, 2026 06:22 – 08:04 Your workout stats ● MEPs earned '
                  '128 Duration 101 min Avg. effort 56% Calories 829 kcal Avg. HR 109 bpm', '2026-11-10T14:40:24Z', 'a')
NOV10_RESENT = msg('Workout summary Tuesday, November 10, 2026 06:22 – 08:06 Your workout stats ● MEPs earned '
                   '128 Duration 104 min Avg. effort 56% Calories 829 kcal Avg. HR 108 bpm', '2026-11-12T00:05:28Z', 'b')
JUL29_FIRST = msg('Workout Summary Wednesday, July 29, 2026 06:18 am - 08:15 am Your Workout Stats Minutes 109 '
                  'Avg. Effort 53% Calories 799 Avg. HR 102', '2026-07-29T13:55:26Z', 'c')
JUL29_RESENT = msg('Workout Summary Wednesday, July 29, 2026 06:18 am - 08:15 am Your Workout Stats Minutes 117 '
                   'Avg. Effort 52% Calories 836 Avg. HR 101', '2026-07-30T03:30:21Z', 'd')
JUL29_EVENING = msg('Workout Summary Wednesday, July 29, 2026 06:36 pm - 07:49 pm Your Workout Stats Minutes 74 '
                    'Avg. Effort 69% Calories 1015 Avg. HR 132', '2026-07-30T03:30:24Z', 'e')


class Parsing(unittest.TestCase):
    def test_new_format_full_body(self):
        s = mz.parse_email({'id': 'x', 'subject': SUBJECT, 'body': NEW_BODY, 'sentAt': '2026-11-13T15:45:46Z'})
        self.assertEqual((s['date'], s['start_time'], s['minutes'], s['avg_effort'], s['calories']),
                         ('2026-11-13', '07:29:00', 96, 53, 634))

    def test_old_format_pm_converts_to_24h(self):
        s = mz.parse_email(JUL29_EVENING)
        self.assertEqual((s['date'], s['start_time'], s['minutes'], s['calories']),
                         ('2026-07-29', '18:36:00', 74, 1015))

    def test_date_from_body_not_send_time(self):
        # Mailed 03:30 UTC on the 30th; the session was the evening of the 29th.
        self.assertEqual(mz.parse_email(JUL29_EVENING)['date'], '2026-07-29')

    def test_twelve_am_and_pm(self):
        self.assertEqual(mz.to24('12:05', 'am'), '00:05:00')
        self.assertEqual(mz.to24('12:05', 'pm'), '12:05:00')

    def test_unrelated_email_ignored(self):
        self.assertIsNone(mz.parse_email(msg('Your monthly MEPs report is ready', '2026-11-01T00:00:00Z')))


class Dedupe(unittest.TestCase):
    def test_resend_with_shifted_end_is_one_session_latest_wins(self):
        out = mz.dedupe([mz.parse_email(m) for m in (NOV10_RESENT, NOV10_FIRST)])
        self.assertEqual(len(out), 1)
        self.assertEqual(out[0]['minutes'], 104)

    def test_old_format_resend_latest_wins(self):
        out = mz.dedupe([mz.parse_email(m) for m in (JUL29_FIRST, JUL29_RESENT, JUL29_EVENING)])
        self.assertEqual([s['calories'] for s in out], [836, 1015])


class Totals(unittest.TestCase):
    def test_two_sessions_same_day_summed(self):
        fresh = mz.dedupe([mz.parse_email(m) for m in (JUL29_FIRST, JUL29_RESENT, JUL29_EVENING)])
        self.assertEqual(mz.daily_totals(fresh, []), {'2026-07-29': 1851})

    def test_stored_session_outside_window_still_counts(self):
        fresh = [mz.parse_email(JUL29_EVENING)]
        stored = [{'date': '2026-07-29', 'start_time': '06:18:00', 'calories': 836}]
        self.assertEqual(mz.daily_totals(fresh, stored), {'2026-07-29': 1851})

    def test_fresh_overrides_stored_same_session(self):
        fresh = [mz.parse_email(JUL29_RESENT)]
        stored = [{'date': '2026-07-29', 'start_time': '06:18:00', 'calories': 799}]
        self.assertEqual(mz.daily_totals(fresh, stored), {'2026-07-29': 836})


class Plan(unittest.TestCase):
    def actions(self, totals, entries):
        return {d: a for a, d, _, _ in mz.plan_entries(totals, entries)}

    def test_manual_day_never_touched(self):
        got = self.actions({'2026-07-29': 1851},
                           [{'date': '2026-07-29', 'training_cal': 1500, 'training_cal_manual': True}])
        self.assertEqual(got, {'2026-07-29': 'manual'})

    def test_insert_update_unchanged(self):
        got = self.actions({'2026-07-28': 100, '2026-07-29': 200, '2026-07-30': 300},
                           [{'date': '2026-07-29', 'training_cal': 150, 'training_cal_manual': False},
                            {'date': '2026-07-30', 'training_cal': 300, 'training_cal_manual': False}])
        self.assertEqual(got, {'2026-07-28': 'insert', '2026-07-29': 'update', '2026-07-30': 'unchanged'})

    def test_implausible_total_held_back(self):
        self.assertEqual(self.actions({'2026-07-29': 6500}, []), {'2026-07-29': 'implausible'})


if __name__ == '__main__':
    unittest.main()
