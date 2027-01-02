"""When each species and life stage is reported, by state. -> data/raw/season.json
Reports follow people as well as animals. So each month is divided by all reports of the same animal group in that state and month
(the target-group method, Phillips and others 2009, doi 10.1890/07-2153.1). Counts come from GBIF: museum specimens, research-grade
iNaturalist and shared survey data. Species read in full by 28_dated.py are counted here; the rest are counted by GBIF."""
import json, sys, time, collections, concurrent.futures as cf, importlib.util as iu
from grid import ROOT
m = iu.spec_from_file_location('dated', ROOT/'pipeline/28_dated.py'); D = iu.module_from_spec(m); m.loader.exec_module(D)
GADM = 'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split()
GID = {f'USA.{i+1}_1': s for i, s in enumerate(GADM)}; ID = {s: g for g, s in GID.items()}
SN = ['Colubridae', 'Natricidae', 'Dipsadidae', 'Viperidae', 'Elapidae', 'Boidae', 'Pythonidae', 'Leptotyphlopidae', 'Typhlopidae']
ST = {'larva': ['Larva', 'Tadpole'], 'egg': ['Egg']}
def count(keys, state=None, facet='month', **f):
    u = D.API + '&'.join(D.LOW + [f'taxonKey={k}' for k in keys] + ([f'gadmGid={ID[state]}'] if state else []) + [f'{a}={x}' for a, v in f.items() for x in v] + [f'facet={facet}', 'facetLimit=60', 'limit=0'])
    d = D.ask(u); return {c['name']: c['count'] for x in d['facets'] for c in x['counts']}
def year(c): return [c.get(str(i), 0) for i in range(1, 13)]
def key(n, r): return D.ask(f'https://api.gbif.org/v1/species/match?kingdom=Animalia&rank={r}&name={n}')['usageKey']
if __name__ == '__main__':
    P = ROOT/'data/raw/season.json'; O = json.load(open(P)) if P.exists() else {'group': {}, 'sp': {}}; K = json.load(open(D.RAW/'_keys.json')); t0 = time.time()
    save = lambda: json.dump(O, open(P, 'w'), separators=(',', ':'))
    G = {'frog': [key('Anura', 'ORDER')], 'salamander': [key('Caudata', 'ORDER')], 'turtle': [key('Testudines', 'ORDER')], 'crocodilian': [key('Crocodylia', 'ORDER')], 'squamate': [key('Squamata', 'ORDER')], 'snake': [key(x, 'FAMILY') for x in SN]}; print(G, flush=True)
    LOW48 = [s for s in GADM if s not in ('AK', 'HI')]
    with cf.ThreadPoolExecutor(5) as ex:
        J = {ex.submit(lambda k, s: year(count(k, s)), k, s): (g, s) for g, k in G.items() for s in LOW48 if s not in O['group'].get(g, {})}
        for f in cf.as_completed(J): g, s = J[f]; O['group'].setdefault(g, {})[s] = f.result()
        save(); print('groups', round(time.time()-t0), flush=True)
        big = [n for n, k in K.items() if k['count'] > 12000 and n not in O['sp']]
        def one(n):
            k = K[n]['keys']; by = count(k, None, 'gadmLevel1Gid'); S = [GID[g] for g, c in by.items() if g in GID and GID[g] in LOW48 and c >= 40]; r = {s: {'all': year(count(k, s))} for s in S}
            for t, v in {**ST, 'sound': None}.items():
                q = {'mediaType': ['Sound']} if t == 'sound' else {'lifeStage': v}; b = count(k, None, 'gadmLevel1Gid', **q)
                for g, c in b.items():
                    if GID.get(g) in r and c >= 15: r[GID[g]][t] = year(count(k, GID[g], **q))
            return r
        J = {ex.submit(one, n): n for n in big}
        for i, f in enumerate(cf.as_completed(J)): O['sp'][J[f]] = f.result(); save(); print(i, J[f], len(O['sp'][J[f]]), round(time.time()-t0), flush=True)
    print('done', len(O['sp']), round(time.time()-t0))
