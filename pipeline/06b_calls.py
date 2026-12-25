"""CC-licensed frog call recordings from iNaturalist (USGS call recordings are third-party copyright, so those are linked). -> data/raw/calls.json"""
import requests, json, time
from grid import ROOT
P = json.load(open(ROOT/'data/raw/photos.json')); ssar = json.load(open(ROOT/'data/derived/ssar_names.json')); S = requests.Session(); S.headers['User-Agent'] = 'Mozilla/5.0 (field guide build script)'; out = {}
for r in ssar:
    e = P.get(r['sci'])
    if r['group'] != 'frog' or not e: continue
    time.sleep(1.05); q = S.get('https://api.inaturalist.org/v1/observations', params=dict(taxon_id=e['t'], sounds='true', sound_license='cc-by,cc-by-nc,cc0,cc-by-sa,cc-by-nc-sa', quality_grade='research', order_by='votes', per_page=20), timeout=40)
    if not q.ok: time.sleep(15); continue
    L = []
    for o in q.json()['results']:
        for s in o['sounds']:
            if s.get('license_code') and s.get('file_url'): L.append([s['file_url'].split('?')[0], s['license_code'], o['user'].get('name') or o['user']['login'], o['id'], s.get('file_content_type')]); break
        if len(L) >= 3: break
    out[r['sci']] = L
json.dump(out, open(ROOT/'data/raw/calls.json', 'w')); print('calls for', sum(bool(v) for v in out.values()), 'of', len(out))
