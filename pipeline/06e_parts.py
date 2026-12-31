"""Openly licensed photos whose notes mention a small part the key asks about (spade, anal scale, lip groove, rattlesnake pit): candidates, picked by eye afterwards. -> data/raw/parts.json, same rows as undersides.json"""
import requests, json, time
from grid import ROOT
SP = {s['n'] for s in json.load(open(ROOT/'app/public/data/species.json'))['sp']}; S = requests.Session(); S.headers['User-Agent'] = 'species-guide-builder/1.0 (automated)'; out = {}
def get(u, **p):
    for k in range(5):
        try: r = S.get('https://api.inaturalist.org/v1/'+u, params=p, timeout=60)
        except requests.RequestException: time.sleep(10); continue
        if r.ok: time.sleep(1.05); return r.json()
        time.sleep(10*(k+1))
    return {'results': []}
Q = {'anal': ('Serpentes', ['anal plate', 'anal scale', 'cloacal scale', 'cloacal plate', 'subcaudal', 'subcaudals']), 'spade': ('Anura', ['spade', 'spades', 'tubercle', 'tubercles', 'metatarsal']), 'groove': ('Caudata', ['nasolabial', 'cirri', 'groove', 'upper lip']), 'plates': ('Sauria', ['ventral scales', 'belly scales', 'ventrals', 'femoral pores', 'lateral fold'])}
for k, (tx, words) in Q.items():
    i = next(t['id'] for t in get('taxa', q=tx, per_page=10)['results'] if t['name'] == tx); seen = set()
    for w in words:
        for o in get('observations', taxon_id=i, q=w, search_on='description', place_id=1, photo_license='cc-by,cc-by-nc,cc0,cc-by-sa,cc-by-nc-sa', quality_grade='research', per_page=200)['results']:
            n = ' '.join(o['taxon']['name'].split()[:2])
            if o['id'] in seen or n not in SP: continue
            seen.add(o['id'])
            for j, p in enumerate(o['photos'][:10]):
                if p.get('license_code'): out.setdefault(k, []).append([p['id'], p['url'].split('?')[0].rsplit('.', 1)[-1], p['license_code'], p['attribution'].replace('(c) ', '').split(', some rights')[0].split(', no rights')[0], o['id'], [w], j, n])
        print(k, w, len(out.get(k, [])), flush=True); json.dump(out, open(ROOT/'data/raw/parts.json', 'w'))
