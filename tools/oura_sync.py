#!/usr/bin/env python3
"""Oura Ring daily top-line numbers -> Supabase `oura_daily`.

Run by the HomeLab sync runner on the Air, like the email syncs, except this
one asks Oura's API directly instead of reading Gmail:

    python3 tools/oura_sync.py --oura-file ~/HomeLab/config/oura.json --key-file PATH [--apply] [--days 7]

Without --apply it prints what it would write and writes nothing. Standard
library only, Python 3.9. Sign in once first with oura_auth.py.

One row per day (Oura's `day`, the morning you wake up), holding only the
headline numbers. Deep insight stays in the Oura app.

Rules:
  * every run re-pulls the last 7 days: the ring can sync late and Oura
    revises scores, so a day is not final the morning after;
  * the access token lasts about a day. When it is near expiry the script
    trades the refresh token for a new pair, and SAVES THE NEW PAIR BEFORE
    DOING ANYTHING ELSE: Oura refresh tokens work once, so losing the new one
    means signing in again;
  * a day's sleep numbers come from its main sleep (type `long_sleep`); naps
    are ignored. If there is no long_sleep, the longest period is used.
"""

import argparse
import datetime as dt
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

API = 'https://api.ouraring.com/v2/usercollection/'
TOKEN_URL = 'https://api.ouraring.com/oauth/token'
USER_AGENT = 'og-homelab-oura-sync/1.0'
DEFAULT_OURA_FILE = Path.home() / 'HomeLab' / 'config' / 'oura.json'
TABLE = 'oura_daily'
REFRESH_MARGIN_S = 600

COLUMNS = ('day', 'readiness_score', 'sleep_score', 'activity_score', 'total_sleep_min',
           'deep_sleep_min', 'rem_sleep_min', 'sleep_efficiency', 'avg_hrv', 'lowest_hr',
           'avg_sleep_hr', 'temp_deviation', 'steps', 'active_calories')


class OuraError(Exception):
    pass


# -- tokens ---------------------------------------------------------------

def token_request(form):
    req = urllib.request.Request(TOKEN_URL, method='POST',
                                 data=urllib.parse.urlencode(form).encode())
    req.add_header('Content-Type', 'application/x-www-form-urlencoded')
    req.add_header('User-Agent', USER_AGENT)
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        raise OuraError('%s %s' % (e.code, e.read().decode()[:300]))
    except urllib.error.URLError as e:
        raise OuraError("Couldn't reach Oura (%s). Is the Air online?" % e.reason)


def save_tokens(path, client, tokens):
    """Write atomically, 0600: a half-written file would lose the refresh token."""
    path = Path(path)
    data = {
        'client_id': client['client_id'], 'client_secret': client['client_secret'],
        'access_token': tokens['access_token'], 'refresh_token': tokens['refresh_token'],
        'expires_at': int(time.time()) + int(tokens.get('expires_in') or 86400),
    }
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix('.tmp')
    fd = os.open(str(tmp), os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, 'w') as f:
        json.dump(data, f, indent=1)
    os.replace(str(tmp), str(path))
    return data


def access_token(path):
    try:
        conf = json.loads(Path(path).read_text())
    except (OSError, ValueError):
        raise OuraError('Oura is not connected yet. On the Air, run: python3 ~/HomeLab/jobs/oura_auth.py')
    if conf.get('access_token') and conf.get('expires_at', 0) - REFRESH_MARGIN_S > time.time():
        return conf['access_token']
    try:
        tokens = token_request({'grant_type': 'refresh_token', 'refresh_token': conf['refresh_token'],
                                'client_id': conf['client_id'], 'client_secret': conf['client_secret']})
    except (OuraError, KeyError) as e:
        raise OuraError('The Oura sign-in has expired or was revoked (%s). '
                        'On the Air, run: python3 ~/HomeLab/jobs/oura_auth.py' % e)
    return save_tokens(path, conf, tokens)['access_token']


# -- fetching -------------------------------------------------------------

def get_all(token, endpoint, start, end):
    """Every document of one endpoint for [start, end], following next_token."""
    out, params = [], {'start_date': start, 'end_date': end}
    while True:
        req = urllib.request.Request(API + endpoint + '?' + urllib.parse.urlencode(params))
        req.add_header('Authorization', 'Bearer ' + token)
        req.add_header('User-Agent', USER_AGENT)
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                page = json.loads(resp.read().decode())
        except urllib.error.HTTPError as e:
            body = e.read().decode()[:200]
            if e.code == 401:
                raise OuraError('Oura refused the token (401). Run oura_auth.py again.')
            if e.code == 403:
                raise OuraError('Oura refused access (403). Check that your Oura Membership is '
                                'active and that the app was granted the "daily" scope. %s' % body)
            raise OuraError('%s %s -> %s %s' % ('GET', endpoint, e.code, body))
        except urllib.error.URLError as e:
            raise OuraError("Couldn't reach Oura (%s). Is the Air online?" % e.reason)
        out.extend(page.get('data') or [])
        if not page.get('next_token'):
            return out
        params['next_token'] = page['next_token']


# -- shaping --------------------------------------------------------------

def _mins(seconds):
    return None if seconds is None else round(seconds / 60)


def main_sleep(periods):
    """A day's main sleep: its long_sleep, else its longest period."""
    long = [p for p in periods if p.get('type') == 'long_sleep']
    pool = long or [p for p in periods if p.get('type') != 'deleted']
    return max(pool, key=lambda p: p.get('total_sleep_duration') or 0) if pool else None


def build_rows(readiness, daily_sleep, sleep, activity):
    """The four endpoints' documents -> one dict per day, sorted by day."""
    days = {}

    def row(day):
        if day not in days:
            days[day] = dict.fromkeys(COLUMNS)
            days[day]['day'] = day
        return days[day]

    for d in readiness:
        r = row(d['day'])
        r['readiness_score'] = d.get('score')
        r['temp_deviation'] = d.get('temperature_deviation')
    for d in daily_sleep:
        row(d['day'])['sleep_score'] = d.get('score')
    for d in activity:
        r = row(d['day'])
        r['activity_score'] = d.get('score')
        r['steps'] = d.get('steps')
        r['active_calories'] = d.get('active_calories')

    by_day = {}
    for p in sleep:
        if p.get('day'):
            by_day.setdefault(p['day'], []).append(p)
    for day, periods in by_day.items():
        s = main_sleep(periods)
        if not s:
            continue
        r = row(day)
        r['total_sleep_min'] = _mins(s.get('total_sleep_duration'))
        r['deep_sleep_min'] = _mins(s.get('deep_sleep_duration'))
        r['rem_sleep_min'] = _mins(s.get('rem_sleep_duration'))
        r['sleep_efficiency'] = s.get('efficiency')
        r['avg_hrv'] = s.get('average_hrv')
        r['lowest_hr'] = s.get('lowest_heart_rate')
        r['avg_sleep_hr'] = s.get('average_heart_rate')
    return [days[k] for k in sorted(days)]


# -- main -----------------------------------------------------------------

def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    ap.add_argument('--oura-file', default=str(DEFAULT_OURA_FILE), help='tokens saved by oura_auth.py')
    ap.add_argument('--key-file', required=True, help='local file holding the service_role JWT')
    ap.add_argument('--apply', action='store_true', help='write; without it, print the plan only')
    ap.add_argument('--days', type=int, default=7, help='how many days back to pull (default 7)')
    a = ap.parse_args(argv)
    mode = 'APPLY' if a.apply else 'DRY RUN'

    today = dt.date.today()
    start = (today - dt.timedelta(days=a.days)).isoformat()
    end = (today + dt.timedelta(days=1)).isoformat()  # end_date is exclusive on some endpoints

    try:
        token = access_token(a.oura_file)
        docs = {ep: get_all(token, ep, start, end)
                for ep in ('daily_readiness', 'daily_sleep', 'sleep', 'daily_activity')}
    except OuraError as e:
        sys.exit(str(e))
    rows = [r for r in build_rows(docs['daily_readiness'], docs['daily_sleep'],
                                  docs['sleep'], docs['daily_activity'])
            if start <= r['day'] <= today.isoformat()]

    print('%s · %s to %s · %d days' % (mode, start, today.isoformat(), len(rows)))
    for r in rows:
        print('  DAY %s readiness %4s sleep %4s activity %4s  %4s min  HRV %4s  low HR %4s  temp %5s  steps %6s'
              % (r['day'], r['readiness_score'], r['sleep_score'], r['activity_score'],
                 r['total_sleep_min'], r['avg_hrv'], r['lowest_hr'], r['temp_deviation'], r['steps']))

    upserted = 0
    if a.apply and rows:
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        from archetype_sync import ApiError, Supabase, read_service_key  # noqa: E402
        sb = Supabase(read_service_key(a.key_file))
        now = dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds')
        try:
            sb.call('POST', TABLE + '?on_conflict=day', [dict(r, synced_at=now) for r in rows],
                    prefer='resolution=merge-duplicates,return=minimal')
            upserted = len(rows)
        except ApiError as e:
            sys.exit('WRITE FAILED — %s (has supabase-phase9.sql been run?)' % e)

    print('SUMMARY ' + json.dumps({'mode': mode.lower(), 'days': len(rows), 'upserted': upserted}))


if __name__ == '__main__':
    main()
