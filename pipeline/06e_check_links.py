"""Checks that every packed photo still opens; old uploads need an upper-case .JPG. Cached. -> data/raw/link_ok.json {id: ext or null}"""
import requests, json, concurrent.futures as cf
from grid import ROOT
F = ROOT/'data/raw/link_ok.json'; OK = json.load(open(F)) if F.exists() else {}; S = requests.Session(); S.mount('https://', requests.adapters.HTTPAdapter(pool_maxsize=24, max_retries=3))
A = {}
for v in json.load(open(ROOT/'data/raw/photos.json')).values():
    for k in (v or {}).values():
        if isinstance(k, list): A.update({x[0]: x[1] for x in k if isinstance(x, list)})
for v in json.load(open(ROOT/'data/raw/taxon_photos.json')).values(): A.update({x[0]: x[1] for x in v})
for v in json.load(open(ROOT/'data/raw/undersides.json')).values(): A.update({x[0]: x[1] for x in v})
def ok(i):
    for e in dict.fromkeys([A[i], 'JPG', 'jpg', 'jpeg']):
        c = S.head(f'https://inaturalist-open-data.s3.amazonaws.com/photos/{i}/medium.{e}', timeout=20).status_code
        if c == 200: return i, e
        if c not in (403, 404): raise RuntimeError(c)
    return i, None
L = [i for i in A if str(i) not in OK]
with cf.ThreadPoolExecutor(24) as ex:
    for i, e in ex.map(ok, L): OK[str(i)] = e
json.dump(OK, open(F, 'w')); print(len(OK), 'checked; .JPG', sum(e == 'JPG' for e in OK.values()), 'gone', sum(e is None for e in OK.values()))
