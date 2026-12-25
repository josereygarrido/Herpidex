"""Georeferenced Desmognathus records under current names: iNaturalist research-grade + GBIF museum specimens.
Museum records are kept only for names that did not exist before the 2022-2023 revisions (older names were lumps)."""
import requests, json, concurrent.futures as cf, time, threading
from grid import *
R = [r['sci'] for r in json.load(open(ROOT/'data/derived/ssar_names.json')) if r['sci'].startswith('Desmognathus')]
OLD = {'fuscus','conanti','ocoee','carolinensis','orestes','wrighti','organi','marmoratus','monticola','auriculatus','brimleyorum','ochrophaeus','welteri','santeetlah','abditus','aeneus','apalachicolae','folkertsi','imitator','planiceps'}
S = requests.Session(); S.headers['User-Agent'] = 'Mozilla/5.0 (range research script)'
lock = threading.Lock(); last = [0]
def get(u, **p):
    for k in range(5):
        if 'inaturalist' in u:
            with lock: time.sleep(max(0, last[0]+.75-time.time())); last[0] = time.time()
        r = S.get(u, params=p, timeout=40)
        if r.ok: return r.json()
        time.sleep(3*(k+1))
    r.raise_for_status()
def job(n):
    out, src = [], {}
    d = get('https://api.inaturalist.org/v1/taxa', q=n, rank='species', per_page=5)
    t = [x['id'] for x in d['results'] if x['name'] == n]
    if t:
        for pg in (1, 2, 3):
            o = get('https://api.inaturalist.org/v1/observations', taxon_id=t[0], quality_grade='research', geo='true', per_page=200, page=pg, order_by='votes')
            for x in o['results']:
                if x.get('location') and (x.get('public_positional_accuracy') or 0) < 15000:
                    la, lo = map(float, x['location'].split(',')); out.append([round(lo, 3), round(la, 3), 'i'])
            if len(o['results']) < 200: break
    m = get('https://api.gbif.org/v1/species/match', name=n, strict='true')
    if m.get('matchType') == 'EXACT' and n.split()[1] not in OLD:
        g = get('https://api.gbif.org/v1/occurrence/search', taxonKey=m['usageKey'], hasCoordinate='true', country='US', limit=300, basisOfRecord='PRESERVED_SPECIMEN')
        for x in g['results']: out.append([round(x['decimalLongitude'], 3), round(x['decimalLatitude'], 3), 'm'])
    return n, bool(t), out
P = {}
with cf.ThreadPoolExecutor(4) as e:
    for n, t, o in e.map(job, R): P[n] = o; print(n, 'iNat taxon' if t else 'NO iNat', sum(x[2] == 'i' for x in o), 'museum', sum(x[2] == 'm' for x in o), flush=True)
json.dump(P, open(ROOT/'data/derived/desmog_points.json', 'w'))
