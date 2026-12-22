# Page de suivi en production, vrai fond de carte ; seul le trajet est fictif.
import re, time, os, sys
from playwright.sync_api import sync_playwright
os.makedirs('captures', exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for panne in (False, True):
        pg = b.new_page(viewport={'width': 390, 'height': 760}, device_scale_factor=2); err = []; hosts = {}
        pg.on('console', lambda m: err.append(m.text[:200]) if m.type == 'error' else None); pg.on('pageerror', lambda e: err.append(str(e)[:200]))
        def seen(r): h = r.url.split('/')[2]; hosts[(h, r.status)] = hosts.get((h, r.status), 0) + 1
        pg.on('response', seen)
        pg.route(re.compile('supabase.co'), lambda r: r.fulfill(json={"status": "active", "traveler_name": "Test", "destination_label": "Gare d'Austerlitz, 75013 Paris", "dest_lat": 48.8425, "dest_lng": 2.3650, "path": [[48.8405, 2.3600], [48.8412, 2.3615], [48.8418, 2.3622]], "last": {"lat": 48.8418, "lng": 2.3622, "at": time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}}, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}))
        if panne: pg.route(re.compile('openfreemap'), lambda r: r.fulfill(status=503))
        pg.goto('https://sereniteapp.com/suivi/' + 'a' * 40); pg.wait_for_timeout(15000)
        pg.screenshot(path=f"captures/suivi-{'panne' if panne else 'normal'}.png")
        print('SUIVI', 'panne' if panne else 'normal', hosts, err[:5], flush=True)
