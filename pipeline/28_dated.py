"""Dated public records for the species lists: nearest record, and the months each life stage is reported.
Every georeferenced GBIF record from the lower 48 is read (museum specimens, research-grade iNaturalist, published tables and
agency data). Exact places stay in data/raw, which is not in Git.  keys | rows | months"""
import json, sys, time, os, threading, urllib.request, urllib.error, concurrent.futures as cf
from polite import q, UA
from grid import ROOT
from names import kept
from importlib import util
s = util.spec_from_file_location('rec', ROOT/'pipeline/21_records.py'); rec = util.module_from_spec(s); s.loader.exec_module(rec)
RAW = ROOT/'data/raw/dated'; RAW.mkdir(parents=True, exist_ok=True); API = 'https://api.gbif.org/v1/occurrence/search?'
LOW = ['country=US', 'hasCoordinate=true', 'hasGeospatialIssue=false', 'occurrenceStatus=PRESENT', 'decimalLatitude=24.3,49.5', 'decimalLongitude=-125,-66.8']
def ask(u):
    for i in range(20):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={**UA, 'Accept-Encoding': 'gzip'}), timeout=90) as r:
                b = r.read(); import gzip; return json.loads(gzip.decompress(b) if r.headers.get('Content-Encoding') == 'gzip' else b)
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504): time.sleep(float(e.headers.get('Retry-After') or min(90, 3 * 2 ** i)) + i); continue
            raise
        except (OSError, ValueError): time.sleep(2 * 2 ** i)
    raise LookupError(u)
def keys(n):
    """GBIF's numbers for a species: the same name rules as 21_records.py."""
    K, inside = {}, {}
    for m in dict.fromkeys(rec.older(n) + [x for x in rec.R['synonyms'].get(n, []) if x.split()[1][:5] == n.split()[1][:5]]):
        d = ask(f'https://api.gbif.org/v1/species/match?kingdom=Animalia&phylum=Chordata&strict=true&name={q(m)}')
        if d.get('matchType') != 'EXACT' or d.get('rank') not in ('SPECIES', 'SUBSPECIES'): continue
        K[d['usageKey']] = d['canonicalName']; inside[d['usageKey']] = {d.get('acceptedUsageKey'), d.get('speciesKey')} - {None, d['usageKey']}
        a = d.get('acceptedUsageKey')
        if a and d.get('rank') == 'SPECIES' and d.get('species') not in rec.NAMES - {n}: K[a] = d.get('species')
    K = {k: v for k, v in K.items() if not inside.get(k, set()) & set(K)}
    c = ask(API + '&'.join(LOW + [f'taxonKey={k}' for k in K] + ['limit=0']))['count'] if K else 0
    return {'keys': K, 'count': c}
DS = {}; lock = threading.Lock()
def small(r):
    with lock: DS.setdefault(r['datasetKey'], r.get('datasetName') or '')
    return [round(r['decimalLatitude'], 5), round(r['decimalLongitude'], 5), r.get('coordinateUncertaintyInMeters'), r.get('year'), r.get('month'), r.get('lifeStage'), 1 if any(m.get('type') == 'Sound' for m in r.get('media', [])) else 0, r['basisOfRecord'], r['datasetKey'], r.get('institutionCode'), r.get('collectionCode'), r.get('catalogNumber'), r['key'], r.get('references') if r['datasetKey'].startswith('50c9509d') else None, r.get('establishmentMeans') or r.get('degreeOfEstablishment'), r.get('informationWithheld') and 1]
def pages(base):
    out, o = [], 0
    while True:
        d = ask(base + f'&limit=300&offset={o}'); out += [small(r) for r in d['results']]; o += 300
        if d['endOfRecords'] or o >= 99900: return out
def rows(n, k):
    """All records up to 12,000; for the most reported species every specimen and published record, and observations since 2023 (see `cut`)."""
    P = RAW/f"{n.replace(' ', '_')}.json"
    if P.exists() or not k['count']: return 0
    base = API + '&'.join(LOW + [f'taxonKey={x}' for x in k['keys']]); cut = None
    if k['count'] <= 12000: out = pages(base)
    else:
        cut = 2023; out = pages(base + ''.join(f'&basisOfRecord={b}' for b in ('PRESERVED_SPECIMEN', 'MATERIAL_SAMPLE', 'MATERIAL_CITATION', 'OCCURRENCE')))
        out += pages(base + '&basisOfRecord=HUMAN_OBSERVATION&year=2023,2027')
    json.dump({'keys': k['keys'], 'count': k['count'], 'cut': cut, 'rows': out}, open(str(P)+'.tmp', 'w'), separators=(',', ':')); os.replace(str(P)+'.tmp', P); return len(out)
if __name__ == '__main__':
    S = [x['n'] for x in json.load(open(ROOT/'app/public/data/species.json'))['sp']]
    KP = RAW/'_keys.json'; K = json.load(open(KP)) if KP.exists() else {}; t0 = time.time()
    with cf.ThreadPoolExecutor(5) as ex:
        F = {ex.submit(keys, n): n for n in S if n not in K}
        for f in cf.as_completed(F): K[F[f]] = f.result()
        json.dump(K, open(KP, 'w')); print('keys', len(K), sum(v['count'] for v in K.values()), 'records', [n for n in S if not K[n]['count']], round(time.time()-t0), flush=True)
        if 'rows' in sys.argv:
            F = {ex.submit(rows, n, K[n]): n for n in sorted(S, key=lambda n: K[n]['count'])}; t = 0
            for i, f in enumerate(cf.as_completed(F)):
                try: t += f.result()
                except Exception as e: print('no answer for', F[f], repr(e)[:200], flush=True)
                if i % 25 == 24: print(i+1, t, round(time.time()-t0), flush=True)
            json.dump(DS, open(RAW/f'_datasets_{int(t0)}.json', 'w')); print('done', t, round(time.time()-t0))
