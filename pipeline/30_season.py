"""When each species and life stage is photographed or recorded, by state. -> data/raw/season.json
Counts are research-grade iNaturalist observations, read through GBIF. People go out more in some months, so each month is divided by
all iNaturalist observations of any living thing in that state and month. Dividing by frogs alone would hide that all frogs are
quiet in winter. The idea is the target-group correction of Phillips and others 2009, doi 10.1890/07-2153.1."""
import json, sys, time, concurrent.futures as cf, importlib.util as iu
import numpy as np
from packs import *
m = iu.spec_from_file_location('dated', ROOT/'pipeline/28_dated.py'); D = iu.module_from_spec(m); m.loader.exec_module(D)
GADM = 'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split()
GID = {f'USA.{i+1}_1': s for i, s in enumerate(GADM)}; ID = {s: g for g, s in GID.items()}; LOW48 = [s for s in GADM if s not in ('AK', 'HI')]
ST = {'larva': ['Larva', 'Tadpole'], 'egg': ['Egg']}; INAT = '50c9509d-22c7-4a22-a47d-8c48425ef4a7'
def count(keys, state=None, facet='month', **f):
    u = 'https://api.gbif.org/v1/occurrence/search?' + '&'.join([f'datasetKey={INAT}', 'country=US'] + [f'taxonKey={k}' for k in keys] + ([f'gadmGid={ID[state]}'] if state else []) + [f'{a}={x}' for a, v in f.items() for x in v] + [f'facet={facet}', 'facetLimit=60', 'limit=0'])
    return {c['name']: c['count'] for x in D.ask(u)['facets'] for c in x['counts']}
def year(c): return [c.get(str(i), 0) for i in range(1, 13)]
def local(n):
    """The same counts from the records that 28_dated.py read in full."""
    d = json.loads((D.RAW/f"{n.replace(' ', '_')}.json").read_text()); r = {}
    for x in d['rows']:
        if x[8] != INAT or not x[4]: continue
        a, b = spot(x[0], x[1]); z = ST8[a, b] if 0 <= a < ST8.shape[0] and 0 <= b < ST8.shape[1] else ''
        for s in {str(z), 'US'} - {''}:
            e = r.setdefault(s, {}); S = {'all'} | ({'sound'} if x[6] else set()) | {t for t, v in ST.items() if x[5] in v}
            for t in S: e.setdefault(t, [0]*12)[x[4]-1] += 1
    return {s: {t: y for t, y in e.items() if t == 'all' or sum(y) >= 10} for s, e in r.items() if sum(e['all']) >= 30}
def one(k):
    by = count(k, None, 'gadmLevel1Gid'); top = sorted(((c, g) for g, c in by.items() if GID.get(g) in LOW48 and c >= 60), reverse=True)[:14]; r = {GID[g]: {'all': year(count(k, GID[g]))} for c, g in top}
    for t, v in {**ST, 'sound': None}.items():
        q = {'mediaType': ['Sound']} if t == 'sound' else {'lifeStage': v}; b = count(k, None, 'gadmLevel1Gid', **q)
        for g, c in b.items():
            if GID.get(g) in r and c >= 10: r[GID[g]][t] = year(count(k, GID[g], **q))
    us = {'all': year(count(k))}
    if sum(us['all']) >= 30: r['US'] = {**us, **{t: y for t, v in {**ST, 'sound': None}.items() if sum(y := year(count(k, None, **({'mediaType': ['Sound']} if t == 'sound' else {'lifeStage': v})))) >= 10}}
    return r
if __name__ == '__main__':
    P = ROOT/'data/raw/season.json'; O = json.load(open(P)) if P.exists() else {}; K = json.load(open(D.RAW/'_keys.json')); t0 = time.time()
    if 'effort' not in O: O = {'effort': {}, 'sp': {}}
    G, U = counties(); ST8 = np.array([''] + [u[2] for u in U])[G]; save = lambda: json.dump(O, open(P, 'w'), separators=(',', ':'))
    with cf.ThreadPoolExecutor(3) as ex:
        J = {ex.submit(lambda s: year(count([], None if s == 'US' else s)), s): s for s in LOW48 + ['US'] if s not in O['effort']}
        for f in cf.as_completed(J): O['effort'][J[f]] = f.result()
        save(); print('effort', round(time.time()-t0), flush=True)
        for n in K:
            f = D.RAW/f"{n.replace(' ', '_')}.json"
            if f.exists() and not json.loads(f.read_text()).get('cut'): O['sp'][n] = local(n)
        print('read', len(O['sp']), round(time.time()-t0), flush=True)
        J = {ex.submit(one, K[n]['keys']): n for n in K if K[n].get('keys') and n not in O['sp']}
        for i, f in enumerate(cf.as_completed(J)):
            try: O['sp'][J[f]] = f.result()
            except Exception as e: print('FAILED', J[f], repr(e)[:120], flush=True)
            if i % 10 == 0: save()
            if i % 25 == 0: print(i, J[f], round(time.time()-t0), flush=True)
    save(); print('done', len(O['sp']), round(time.time()-t0))
