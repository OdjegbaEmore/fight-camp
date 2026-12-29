#!/usr/bin/env python3
"""Checks for fightcamp_sync.py's parsing, on the FightCamp email layout. No network, no key.

    python3 tools/test_fightcamp_sync.py

The numbers below are made up; the layout is FightCamp's (Dec 2026).
"""

import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fightcamp_sync as fc  # noqa: E402

SUBJECT = 'Your Workout Summary'

# As Gmail's plain-text body gives it, newlines and non-breaking spaces and all.
BODY = ('FightCamp\n\n \n\nSaturday, December 5, 2026\n\nWorkout summary\n\nFreestyle gym workout\n\n'
        'Freestyle\n\nFreestyle\n\n \n\n1 min\n\nYour numbers\n\nOutput\n\n81\n\n \n\nStrikes\n\n60\n\n'
        ' \n\nTotal workout time\n\n5 min\n\n \n\nCalories\n\n70\n\nAverage HR\n\n140 bpm\n\n'
        'Peak HR\n\n170 bpm\n\nYou are on a 1-week streak\n\nThis month in FightCamp\n\nStrikes\n\n'
        '1,250\n\nOutput\n\n900\n\nWorkout time\n\n40 min\n\n \n\nActive days\n\n4\n\nCalories\n\n600\n\n')

# The same email as the HomeLab runner hands it over: whitespace collapsed to one line.
SNIPPET = ' '.join(BODY.split())


def msg(text, key='snippet', mid='a1', sent='2026-12-05T21:00:55Z', subject=SUBJECT):
    return {'id': mid, 'subject': subject, key: text, 'sentAt': sent}


class Parsing(unittest.TestCase):
    EXPECT = {'date': '2026-12-05', 'workout_title': 'Freestyle gym workout', 'workout_type': 'Freestyle',
              'round_min': 1, 'output': 81, 'strikes': 60, 'minutes': 5, 'calories': 70,
              'avg_hr': 140, 'peak_hr': 170}

    def check(self, w):
        self.assertEqual({k: w[k] for k in self.EXPECT}, self.EXPECT)

    def test_collapsed_snippet(self):
        self.check(fc.parse_email(msg(SNIPPET)))

    def test_full_body(self):
        self.check(fc.parse_email(msg(BODY, key='body')))

    def test_monthly_block_never_leaks(self):
        # Drop this workout's Strikes line: it must come back empty, not 1,250 from the month.
        w = fc.parse_email(msg(SNIPPET.replace('Strikes 60 ', '')))
        self.assertIsNone(w['strikes'])
        self.assertEqual(w['calories'], 70)

    def test_date_from_body_not_send_time(self):
        w = fc.parse_email(msg(SNIPPET, sent='2026-12-06T04:10:00Z'))
        self.assertEqual(w['date'], '2026-12-05')

    def test_title_without_repeated_type_kept_whole(self):
        self.assertEqual(fc.split_title('Power Combos Round 3'), ('Power Combos Round 3', None))

    def test_multi_word_type(self):
        self.assertEqual(fc.split_title('Jab Basics Boxing Fundamentals Boxing Fundamentals'),
                         ('Jab Basics', 'Boxing Fundamentals'))

    def test_marketing_email_ignored(self):
        self.assertIsNone(fc.parse_email(msg('New year, new you: 30% off FightCamp gloves', subject='Sale')))

    def test_dedupe_same_message(self):
        a = fc.parse_email(msg(SNIPPET))
        self.assertEqual(len(fc.dedupe([a, dict(a), None])), 1)


if __name__ == '__main__':
    unittest.main()
