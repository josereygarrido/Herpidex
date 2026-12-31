"""Openly licensed photos whose observation notes mention the underside: candidates for each species' belly picture, picked by eye afterwards.
-> data/raw/undersides.json {species: [[photo id, extension, license, photographer, observation id, words found, position in the observation, votes]]}"""
import requests, json, time, re
from grid import ROOT
SP = {s['n']: s for s in json.load(open(ROOT/'app/public/data/species.json'))['sp']}; S = requests.Session(); S.headers['User-Agent'] = 'species-guide-builder/1.0 (automated)'; out = {}; seen = set()
F = ROOT/'data/raw/undersides.json'; W = re.compile(r'\b(belly|bellies|ventral\w*|venter|vent|underside|undersides|underneath|underbelly|plastron|hinge|abdomen)\b', re.I)
def get(u, **p):
    for k in range(5):
        try: r = S.get('https://api.inaturalist.org/v1/'+u, params=p, timeout=60)
        except requests.RequestException: time.sleep(10); continue
        if r.ok: time.sleep(1.05); return r.json()
        time.sleep(10*(k+1))
    return {'results': [], 'total_results': 0}
tid = lambda n: next(t['id'] for t in get('taxa', q=n, per_page=10)['results'] if t['name'] == n)
for tx, words in [('Caudata', ['belly', 'ventral', 'venter', 'underside', 'underbelly']), ('Anura', ['belly', 'ventral', 'venter', 'underside', 'underbelly']), ('Serpentes', ['belly', 'ventral', 'ventrals', 'venter', 'underside', 'underbelly']), ('Testudines', ['plastron', 'belly', 'underside', 'ventral']), ('Sauria', ['belly', 'ventral', 'venter', 'underside'])]:
    i = tid(tx)
    for w in words:
        last, n = 0, 0
        while n < 25:      # newest pages by id, so nothing is cut off
            R = get('observations', taxon_id=i, q=w, search_on='description', place_id=1, photo_license='cc-by,cc-by-nc,cc0,cc-by-sa,cc-by-nc-sa', quality_grade='research', per_page=200, order_by='id', order='asc', id_above=last)['results']; n += 1
            for o in R:
                last = o['id']; name = ' '.join(o['taxon']['name'].split()[:2])
                if o['id'] in seen or name not in SP: continue
                seen.add(o['id']); hit = sorted({x.lower() for x in W.findall(o.get('description') or '')})
                for k, p in enumerate(o['photos'][:8]):
                    if p.get('license_code'): out.setdefault(name, []).append([p['id'], p['url'].split('?')[0].rsplit('.', 1)[-1], p['license_code'], p['attribution'].replace('(c) ', '').split(', some rights')[0].split(', no rights')[0], o['id'], hit, k, o.get('faves_count') or 0])
            if len(R) < 200: break
        print(tx, w, 'pages', n, 'species', len(out), 'photos', sum(map(len, out.values())), flush=True); json.dump(out, open(F, 'w'))
