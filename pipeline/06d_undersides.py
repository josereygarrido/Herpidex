"""Openly licensed photos from observations whose notes mention the underside; candidates for the key's belly pictures, picked by eye afterwards. -> data/raw/undersides.json"""
import requests, json, time
from grid import ROOT
SP = {s['n']: s for s in json.load(open(ROOT/'app/public/data/species.json'))['sp']}; S = requests.Session(); S.headers['User-Agent'] = 'Mozilla/5.0 (field guide build script)'; out = {}
def get(u, **p):
    for k in range(4):
        r = S.get('https://api.inaturalist.org/v1/'+u, params=p, timeout=60)
        if r.ok: time.sleep(1.1); return r.json()['results']
        time.sleep(8*(k+1))
    return []
tid = lambda n: next(t['id'] for t in get('taxa', q=n, per_page=10) if t['name'] == n)
for g, ch, tx, words in [('salamander', 'vent', ['Caudata'], ['belly', 'ventral', 'venter']), ('frog', 'vent', ['Anura'], ['belly', 'ventral', 'underside']), ('snake', 'belly', ['Serpentes'], ['belly', 'ventral', 'venter']), ('turtle', 'plas', ['Testudines'], ['plastron']), ('lizard', 'belly', ['Phrynosomatidae', 'Anguidae'], ['belly', 'ventral'])]:
    for t in tx:
        i = tid(t)
        for w in words:
            for pg in (1, 2):
                for o in get('observations', taxon_id=i, q=w, search_on='description', place_id=1, photo_license='cc-by,cc-by-nc,cc0,cc-by-sa', quality_grade='research', per_page=200, page=pg, order_by='votes'):
                    n = ' '.join(o['taxon']['name'].split()[:2]); s = SP.get(n); v = s and s['t'].get(ch)
                    if not v: continue
                    for p in o['photos'][:6]:
                        if p.get('license_code'): out.setdefault(f'{g}.{ch}.{"+".join(v)}', {})[p['id']] = [p['id'], p['url'].split('?')[0].rsplit('.', 1)[-1], p['license_code'], p['attribution'].replace('(c) ', '').split(', some rights')[0].split(', no rights')[0].strip(), o['id'], n]
json.dump({k: list(v.values()) for k, v in out.items()}, open(ROOT/'data/raw/undersides.json', 'w')); print({k: len(v) for k, v in out.items()})
