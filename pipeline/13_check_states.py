"""Compare the range maps with the state lists in NatureServe Explorer, an independent source. -> data/raw/natureserve.json, printed differences"""
import json, time, urllib.request, collections, sys, numpy as np
from grid import *
P = ROOT/'data/raw/natureserve.json'
def post(body):
    for k in range(5):
        try: return json.load(urllib.request.urlopen(urllib.request.Request('https://explorer.natureserve.org/api/data/speciesSearch', json.dumps(body).encode(), {'Content-Type': 'application/json', 'User-Agent': 'range-check/1.0'}), timeout=60))
        except OSError as e: print('retry', e, flush=True); time.sleep(4*(k+1))
    sys.exit('NatureServe did not answer')
if not P.exists():
    out = []
    for cls in ('Amphibia', 'Reptilia', 'Chelonia', 'Crocodylia'):
        pg = 0
        while True:
            d = post({'criteriaType': 'species', 'textCriteria': [], 'statusCriteria': [], 'locationCriteria': [{'paramType': 'nation', 'nation': 'US'}], 'pagingOptions': {'page': pg, 'recordsPerPage': 100}, 'recordSubtypeCriteria': [], 'modifiedSince': None, 'locationOptions': None, 'classificationOptions': None, 'speciesTaxonomyCriteria': [{'paramType': 'scientificTaxonomy', 'level': 'CLASS', 'scientificTaxonomy': cls, 'kingdom': 'Animalia'}]})
            for r in d['results']:
                out.append({'n': r['scientificName'], 'syn': (r.get('speciesGlobal') or {}).get('synonyms') or [], 'st': {s['subnationCode']: [s.get('native'), s.get('exotic'), s.get('roundedSRank')] for x in r['nations'] if x['nationCode'] == 'US' for s in x['subnations']}})
            pg += 1; print(cls, pg, len(out), flush=True)
            if len(d['results']) < 100: break
            time.sleep(.6)
    json.dump(out, open(P, 'w'))
NS = json.load(open(P)); by = {x['n']: x for x in NS}; syn = {}
for x in NS:
    for s in x['syn']: syn.setdefault(' '.join(s.split()[:2]), x['n'])
ST = np.load(ROOT/'data/raw/base_grid.npz')['state'].ravel(); q = np.load(ROOT/'data/raw/ranges.npz'); off = q['off']; al = {r['sci'] for r in json.load(open(ROOT/'data/derived/ssar_names.json')) if r.get('alien')}
miss, extra, none = [], [], []
for i, n in enumerate(q['names']):
    n = str(n)
    if n in al: continue
    x = by.get(n) or by.get(syn.get(n, ''))
    if not x: none.append(n); continue
    ix, st = q['ix'][off[i]:off[i+1]], q['st'][off[i]:off[i+1]]; c = collections.Counter(ST[ix[st < 3]].tolist()); tot = sum(c.values()); a3 = set(ST[ix[st == 3]].tolist())
    nat = {s for s, v in x['st'].items() if v[0] and not v[1]}; allst = set(x['st']) 
    m = sorted(s for s in nat if s not in c and s not in a3 and s not in ('AK', 'HI', 'DC')); e = sorted(((s, k) for s, k in c.items() if s not in allst and k > max(12, .01*tot)), key=lambda t: -t[1])
    if m: miss.append((n, m))
    if e: extra.append((n, x['n'], e, tot))
print('compared', len(q['names'])-len(none)-len(al), 'not in NatureServe', len(none), none)
print('\nSTATES MISSING FROM MY MAP'); [print(n, *m) for n, m in miss]
print('\nSTATES ONLY ON MY MAP'); [print(n, '' if n == y else f'(as {y})', *[f'{s}:{k}' for s, k in e], 'of', t) for n, y, e, t in extra]
