#!/usr/bin/env python3
"""Checks for oura_sync.py's shaping and token handling. No network, no key.

    python3 tools/test_oura_sync.py

Numbers are made up; field names are Oura API v2's.
"""

import json
import os
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import oura_sync as ou  # noqa: E402

READINESS = [{'day': '2026-12-20', 'score': 82, 'temperature_deviation': -0.12},
             {'day': '2026-12-21', 'score': 64, 'temperature_deviation': 0.41}]
DAILY_SLEEP = [{'day': '2026-12-20', 'score': 78}, {'day': '2026-12-21', 'score': 70}]
ACTIVITY = [{'day': '2026-12-20', 'score': 90, 'steps': 11200, 'active_calories': 640}]
SLEEP = [
    {'day': '2026-12-20', 'type': 'long_sleep', 'total_sleep_duration': 26100, 'deep_sleep_duration': 5400,
     'rem_sleep_duration': 6000, 'efficiency': 88, 'average_hrv': 48, 'lowest_heart_rate': 52,
     'average_heart_rate': 58.5},
    {'day': '2026-12-20', 'type': 'late_nap', 'total_sleep_duration': 1800, 'average_hrv': 30,
     'lowest_heart_rate': 60},
    # No long_sleep on the 21st: the longest period stands in.
    {'day': '2026-12-21', 'type': 'sleep', 'total_sleep_duration': 9000, 'average_hrv': 35, 'lowest_heart_rate': 57},
    {'day': '2026-12-21', 'type': 'sleep', 'total_sleep_duration': 12000, 'average_hrv': 40, 'lowest_heart_rate': 55},
]


class Shaping(unittest.TestCase):
    def setUp(self):
        self.rows = {r['day']: r for r in ou.build_rows(READINESS, DAILY_SLEEP, SLEEP, ACTIVITY)}

    def test_one_row_per_day_with_every_column(self):
        self.assertEqual(sorted(self.rows), ['2026-12-20', '2026-12-21'])
        for r in self.rows.values():
            self.assertEqual(set(r), set(ou.COLUMNS))

    def test_main_sleep_not_nap(self):
        r = self.rows['2026-12-20']
        self.assertEqual((r['total_sleep_min'], r['deep_sleep_min'], r['rem_sleep_min']), (435, 90, 100))
        self.assertEqual((r['avg_hrv'], r['lowest_hr'], r['sleep_efficiency']), (48, 52, 88))

    def test_no_long_sleep_uses_longest(self):
        self.assertEqual(self.rows['2026-12-21']['avg_hrv'], 40)

    def test_scores_and_activity(self):
        r = self.rows['2026-12-20']
        self.assertEqual((r['readiness_score'], r['sleep_score'], r['activity_score'], r['steps'],
                          r['temp_deviation']), (82, 78, 90, 11200, -0.12))

    def test_missing_activity_stays_null(self):
        self.assertIsNone(self.rows['2026-12-21']['steps'])


class Tokens(unittest.TestCase):
    def setUp(self):
        self.path = Path(tempfile.mkdtemp()) / 'oura.json'
        self.client = {'client_id': 'cid', 'client_secret': 'sec'}

    def test_fresh_token_used_without_refresh(self):
        ou.save_tokens(self.path, self.client, {'access_token': 'A', 'refresh_token': 'R', 'expires_in': 86400})
        with mock.patch.object(ou, 'token_request') as tr:
            self.assertEqual(ou.access_token(self.path), 'A')
            tr.assert_not_called()

    def test_expired_token_refreshed_and_new_pair_saved(self):
        ou.save_tokens(self.path, self.client, {'access_token': 'A', 'refresh_token': 'R1', 'expires_in': 1})
        with mock.patch.object(ou, 'token_request',
                               return_value={'access_token': 'B', 'refresh_token': 'R2', 'expires_in': 86400}) as tr:
            self.assertEqual(ou.access_token(self.path), 'B')
            self.assertEqual(tr.call_args[0][0]['refresh_token'], 'R1')
        saved = json.loads(self.path.read_text())
        self.assertEqual((saved['refresh_token'], saved['client_id']), ('R2', 'cid'))
        self.assertGreater(saved['expires_at'], time.time() + 80000)
        self.assertEqual(oct(self.path.stat().st_mode & 0o777), '0o600')

    def test_not_connected_message(self):
        with self.assertRaises(ou.OuraError) as e:
            ou.access_token(self.path)
        self.assertIn('oura_auth.py', str(e.exception))


if __name__ == '__main__':
    unittest.main()
