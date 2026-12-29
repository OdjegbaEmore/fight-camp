#!/usr/bin/env python3
"""One-time Oura sign-in. Run this ONCE, by hand, on the Air.

    python3 ~/HomeLab/jobs/oura_auth.py

What it does, step by step:
  1. asks for the Client ID and Client Secret of the app you registered at
     developer.ouraring.com (the secret is typed hidden, never printed);
  2. opens Oura's consent page in your browser;
  3. after you press Accept, Oura sends the browser back to
     http://localhost:8765/callback, which this script is listening on;
  4. trades that one-time code for tokens and saves them, with the ID and
     secret, to ~/HomeLab/config/oura.json (readable only by you).

After that, oura_sync.py keeps the tokens fresh on its own. Run this again
only if the Syncs page says the Oura sign-in has expired or was revoked.

Standard library only, Python 3.9.
"""

import base64
import getpass
import hashlib
import http.server
import json
import os
import secrets
import sys
import time
import urllib.parse
import webbrowser
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from oura_sync import DEFAULT_OURA_FILE, TOKEN_URL, OuraError, save_tokens, token_request  # noqa: E402

AUTHORIZE_URL = 'https://cloud.ouraring.com/oauth/authorize'
PORT = 8765
REDIRECT_URI = 'http://localhost:%d/callback' % PORT
SCOPES = 'daily personal'


class _Catch(http.server.BaseHTTPRequestHandler):
    result = {}

    def do_GET(self):
        url = urllib.parse.urlparse(self.path)
        if url.path != '/callback':
            self.send_response(404)
            self.end_headers()
            return
        _Catch.result = dict(urllib.parse.parse_qsl(url.query))
        ok = 'code' in _Catch.result
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.end_headers()
        self.wfile.write(('<h2>%s</h2><p>You can close this tab and go back to Terminal.</p>'
                          % ('Oura connected.' if ok else 'Oura did not connect.')).encode())

    def log_message(self, *args):  # keep Terminal quiet
        pass


def main():
    out = Path(os.environ.get('OURA_FILE') or DEFAULT_OURA_FILE)
    print('\nOura one-time sign-in. Tokens will be saved to %s\n' % out)
    client_id = input('Client ID: ').strip()
    client_secret = getpass.getpass('Client Secret (hidden as you type): ').strip()
    if not client_id or not client_secret:
        sys.exit('Both are needed. Find them on your app at developer.ouraring.com.')

    state = secrets.token_urlsafe(16)
    verifier = secrets.token_urlsafe(48)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip('=')
    url = AUTHORIZE_URL + '?' + urllib.parse.urlencode({
        'response_type': 'code', 'client_id': client_id, 'redirect_uri': REDIRECT_URI,
        'scope': SCOPES, 'state': state,
        'code_challenge': challenge, 'code_challenge_method': 'S256',
    })

    server = http.server.HTTPServer(('127.0.0.1', PORT), _Catch)
    server.timeout = 300
    print('\nOpening Oura in your browser. If nothing opens, paste this into it:\n\n  %s\n' % url)
    webbrowser.open(url)
    print('Waiting for you to press Accept (5 minutes max)...')
    deadline = time.time() + 300
    while not _Catch.result and time.time() < deadline:
        server.handle_request()
    server.server_close()

    got = _Catch.result
    if not got:
        sys.exit('Timed out waiting for Oura. Run this again.')
    if got.get('state') != state:
        sys.exit('The reply did not match this sign-in (state mismatch). Run this again.')
    if 'code' not in got:
        sys.exit('Oura said: %s' % (got.get('error_description') or got.get('error') or 'no code'))

    try:
        tokens = token_request({
            'grant_type': 'authorization_code', 'code': got['code'], 'redirect_uri': REDIRECT_URI,
            'client_id': client_id, 'client_secret': client_secret, 'code_verifier': verifier,
        })
    except OuraError as e:
        sys.exit('Could not get tokens from %s: %s' % (TOKEN_URL, e))
    save_tokens(out, {'client_id': client_id, 'client_secret': client_secret}, tokens)
    print('\nDone. Oura is connected. The next scheduled sync will pull your data.\n')


if __name__ == '__main__':
    main()
