"""Places and years of public records for the most reported species, from GBIF's map service (squares of 0.044 degree, by year).
Used where a species has more than 12,000 records. 2 sets: observations, and specimens with samples.  -> data/raw/tiles/<species>.json"""
import json, sys, time, os, urllib.request, urllib.error, concurrent.futures as cf, mapbox_vector_tile as mvt
from polite import UA
from grid import ROOT
O = ROOT/'data/raw/tiles'; O.mkdir(parents=True, exist_ok=True); RAW = ROOT/'data/raw/dated'; Z = 22.5
SETS = {'obs': ['HUMAN_OBSERVATION', 'MACHINE_OBSERVATION', 'OBSERVATION', 'OCCURRENCE'], 'spec': ['PRESERVED_SPECIMEN', 'MATERIAL_SAMPLE', 'MATERIAL_CITATION']}
def get(u):
    for i in range(7):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60) as r: return r.read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504): raise
        except OSError: pass
        time.sleep(2 * 2 ** i)
    raise LookupError(u)
def one(n, keys):
    P = O/f"{n.replace(' ', '_')}.json"
    if P.exists(): return 0
    R = {}
    for k in keys:
        for s, B in SETS.items():
            for x in (2, 3, 4, 5):
                for y in (1, 2):
                    b = get(f'https://api.gbif.org/v2/map/occurrence/density/3/{x}/{y}.mvt?srs=EPSG:4326&taxonKey={k}&country=US' + ''.join(f'&basisOfRecord={q}' for q in B))
                    if not b: continue
                    L = mvt.decode(b, default_options={'y_coord_down': True}).get('occurrence')
                    for f in L['features'] if L else []:
                        a, c = f['geometry']['coordinates']; lo, la = -180 + Z * (x + (a + .5) / L['extent']), 90 - Z * (y + (c + .5) / L['extent'])
                        if not (24.3 <= la <= 49.5 and -125 <= lo <= -66.8): continue
                        q = f['properties']; e = R.setdefault((round(la, 3), round(lo, 3), s), [0, 0]); Y = [int(t) for t in q if t.isdigit()]; e[0] += q.get('total', 0); e[1] = max([e[1], *Y])
    json.dump([[*k, *v] for k, v in R.items()], open(P, 'w'), separators=(',', ':')); return len(R)
if __name__ == '__main__':
    K = json.load(open(RAW/'_keys.json')); N = [n for n, v in K.items() if v['count'] and not (RAW/f"{n.replace(' ', '_')}.json").exists()]; t0 = time.time()
    with cf.ThreadPoolExecutor(4) as ex:
        F = {ex.submit(one, n, K[n]['keys']): n for n in N}
        for i, f in enumerate(cf.as_completed(F)):
            try: m = f.result()
            except Exception as e: m = 'FAILED ' + repr(e)[:160]
            if i % 20 == 0 or 'FAIL' in str(m): print(i, F[f], m, round(time.time() - t0), flush=True)
    print('done', len(N), round(time.time() - t0))
    # Species whose places iNaturalist mostly hides: the tiles would show made-up spots, so read only the exactly placed records.
    import importlib.util as iu; m = iu.spec_from_file_location('dated', ROOT/'pipeline/28_dated.py'); D = iu.module_from_spec(m); m.loader.exec_module(D); H = {}
    def wide(n):
        b = D.API + '&'.join(D.LOW + [f'taxonKey={x}' for x in K[n]['keys']]); c = D.ask(b + '&coordinateUncertaintyInMeters=5001,*&limit=0')['count'] / K[n]['count']
        if c > .5 and not (RAW/f"{n.replace(' ', '_')}.json").exists():
            r = D.pages(b + '&coordinateUncertaintyInMeters=0,5000'); json.dump({'keys': K[n]['keys'], 'count': K[n]['count'], 'cut': 'placed within 5 km', 'rows': r}, open(RAW/f"{n.replace(' ', '_')}.json", 'w'), separators=(',', ':'))
        return round(c, 3)
    P = ROOT/'data/raw/hidden.json'; H = json.load(open(P)) if P.exists() else {}
    for n in [n for n, v in K.items() if v['count'] and (O/f"{n.replace(' ', '_')}.json").exists() and n not in H]:
        try: H[n] = wide(n)
        except Exception as e: print('not read', n, repr(e)[:100], flush=True); continue
        json.dump(H, open(P, 'w'))
    print('hidden', {n: c for n, c in H.items() if c > .5})
