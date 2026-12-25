"""Curated taxon-page photos (openly licensed only), which show typical animals; they lead each slideshow. -> data/raw/taxon_photos.json"""
import requests, json, time
from grid import ROOT
P = json.load(open(ROOT/'data/raw/photos.json')); F = ROOT/'data/raw/taxon_photos.json'; D = json.load(open(F)) if F.exists() else {}
S = requests.Session(); S.headers['User-Agent'] = 'Mozilla/5.0 (field guide build script)'; OK = {'cc-by', 'cc-by-nc', 'cc0', 'cc-by-sa', 'cc-by-nc-sa'}; ids = {v['t']: n for n, v in P.items() if v and n not in D}; L = list(ids)
for i in range(0, len(L), 30):
    for k in range(4):
        r = S.get('https://api.inaturalist.org/v1/taxa/'+','.join(map(str, L[i:i+30])), timeout=60)
        if r.ok: break
        time.sleep(10*(k+1))
    for t in r.json()['results']:
        a = []
        for x in t.get('taxon_photos', []):
            p = x['photo']
            if p.get('license_code') in OK and 'inaturalist' in (p.get('medium_url') or p['url']): by = p.get('attribution', '').replace('(c) ', '').split(', some rights')[0].split(', no rights')[0].strip() or 'iNaturalist user'; d = p.get('original_dimensions') or {}; a.append([p['id'], p['url'].split('?')[0].rsplit('.', 1)[-1], p['license_code'], by, 0, d.get('width', 0), d.get('height', 0)])
        if t['id'] in ids: D[ids[t['id']]] = a
    time.sleep(1.5)
json.dump(D, open(F, 'w')); print(len(D), 'none', sum(not v for v in D.values()), 'photos', sum(map(len, D.values())))
