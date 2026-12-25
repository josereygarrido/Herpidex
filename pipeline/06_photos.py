"""CC-licensed iNaturalist photos per species: several views per animal, plus annotated eggs and larvae.
Polite single stream (<60 requests/min), resumable. -> data/raw/photos.json"""
import requests, json, time, sys, pyogrio
from grid import ROOT
OUT = ROOT/'data/raw/photos.json'; DB = json.load(open(OUT)) if OUT.exists() else {}
ssar = json.load(open(ROOT/'data/derived/ssar_names.json')); meta = json.load(open(ROOT/'data/derived/range_meta.json'))
keep = [r for r in ssar if not r.get('alien') or meta[r['sci']]['n1']+meta[r['sci']]['n2']]
keep.sort(key=lambda r: (not r['sci'].startswith('Desmognathus'), bool(r.get('alien'))))
S = requests.Session(); S.headers['User-Agent'] = 'Mozilla/5.0 (field guide build script)'; last = 0
LIC = 'cc-by,cc-by-nc,cc0,cc-by-sa,cc-by-nc-sa'; STAR = {'twpierson', 'maseldes', 'maxseldes', 'brycewade', 'bryce_wade'}
ID = {}
for f in ('Amphibia', 'Reptilia'):
    m, _, g, v = pyogrio.raw.read(str(ROOT/f'data/raw/inat/{f}.gpkg'), read_geometry=False); d = dict(zip(m['fields'], v)); ID.update({n: int(t) for n, t in zip(d['name'], d['taxon_id'])})
def get(u, **p):
    global last
    for k in range(6):
        time.sleep(max(0, last+1.02-time.time())); last = time.time()
        try:
            r = S.get('https://api.inaturalist.org/v1/'+u, params=p, timeout=40)
            if r.ok: return r.json()['results']
        except requests.RequestException: pass
        time.sleep(8*(k+1))
    return []
def pick(obs, cap, per):
    out, users = [], {}
    obs = sorted(obs, key=lambda o: (o['user']['login'] not in STAR, -(min(len(o['photos']), 4) >= 3), -(o.get('faves_count') or 0)))
    for o in obs:
        u = o['user']['login']
        if users.get(u, 0) >= 2: continue
        ph = [p for p in o['photos'] if p.get('license_code') and 'nd' not in p['license_code'].split('-')][:per]
        if not ph: continue
        users[u] = users.get(u, 0)+1
        for p in ph: out.append([p['id'], p['url'].split('?')[0].rsplit('.', 1)[-1], p['license_code'], o['user'].get('name') or u, o['id'], (p.get('original_dimensions') or {}).get('width', 0), (p.get('original_dimensions') or {}).get('height', 0)])
        if len(out) >= cap: break
    return out[:cap]
for i, r in enumerate(keep):
    n = r['sci']
    if n in DB: continue
    t = ID.get(n) or next((x['id'] for x in get('taxa', q=n, per_page=8) if x['name'] == n), None)
    if not t: DB[n] = None; continue
    b = dict(taxon_id=t, photo_license=LIC, photos='true', order_by='votes', quality_grade='research')
    e = {'t': t, 'a': pick(get('observations', per_page=60, **b), 16, 4)}
    if len(e['a']) < 6: b2 = {**b, 'quality_grade': 'research,needs_id'}; e['a'] = pick(get('observations', per_page=60, **b2), 16, 4)
    if r['group'] in ('frog', 'salamander'):
        e['l'] = pick(get('observations', per_page=30, term_id=1, term_value_id=6, **b), 8, 3); e['e'] = pick(get('observations', per_page=30, term_id=1, term_value_id=7, **b), 6, 2)
    else: e['j'] = pick(get('observations', per_page=20, term_id=1, term_value_id=8, **b), 4, 2)
    DB[n] = e
    if i % 5 == 0: json.dump(DB, open(OUT, 'w')); print(i, n, len(e['a']), len(e.get('l', [])), len(e.get('e', [])), flush=True)
json.dump(DB, open(OUT, 'w')); print('done', len(DB), 'no taxon', [k for k, v in DB.items() if not v])
