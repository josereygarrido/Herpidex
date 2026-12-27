"""Localities printed in research papers, for species whose only published range map is out of date or missing.
Two kinds of GBIF record are used and nothing else: specimens cited in a paper (MATERIAL_CITATION) and name-bearing type specimens.
No community-science observations. -> data/derived/published_points.json"""
import json, time, urllib.parse, urllib.request, urllib.error, re
from grid import ROOT, W, S, E, N
FOSSIL = {'bb5b30b4-827e-4d5e-a86a-825d65cb6583'}          # Paleobiology Database: fossil sites, not living populations
rules = json.load(open(ROOT/'data/curated/range_rules.json')); ssar = json.load(open(ROOT/'data/derived/ssar_names.json'))
native = {r['sci'] for r in ssar if not r.get('alien')}; PAR = rules['split_from']
AMPH = {r['sci'] for r in ssar if r['group'] in ('frog', 'salamander')}          # reptiles come from the GARD polygons
want = sorted(n for n in native & AMPH if n in PAR or n in rules['broader_then'] or n in rules['described_from'] or n.startswith('Desmognathus') or any(n in v for v in PAR.values()))
def get(path, **q):
    u = 'https://api.gbif.org/v1/'+path+'?'+urllib.parse.urlencode(q, doseq=True)
    for k in range(4):
        try: d = json.load(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'range-literature/1.0'}), timeout=40))
        except urllib.error.HTTPError as e: err = e; time.sleep(min(90, int(e.headers.get('Retry-After') or 0)) or 20*(k+1))
        except OSError as e: err = e; time.sleep(5*(k+1))
        else: time.sleep(.7); return d
    raise err
def one(n):
    m = get('species/match', name=n, kingdom='Animalia', strict='true'); k = m.get('usageKey')
    if not k or m.get('rank') != 'SPECIES': return n, [], 'name not in GBIF'
    out, stem = {}, re.sub(r'(us|a|um|is|e|i|ae)$', '', n.split()[1])
    for q in ({'basisOfRecord': 'MATERIAL_CITATION'}, {'typeStatus': ['HOLOTYPE', 'PARATYPE', 'NEOTYPE', 'LECTOTYPE']}):
        off = 0
        while off < 900:
            d = get('occurrence/search', taxonKey=k, country='US', hasCoordinate='true', hasGeospatialIssue='false', limit=300, offset=off, **q)
            for r in d['results']:
                nm = r.get('scientificName') or ''; x, y = r['decimalLongitude'], r['decimalLatitude']
                if r['datasetKey'] in FOSSIL or stem not in nm or not (W < x < E and S < y < N) or 'inaturalist' in json.dumps(r).lower(): continue
                kind = 'cited' if r.get('basisOfRecord') == 'MATERIAL_CITATION' else 'type'
                out.setdefault((round(x, 3), round(y, 3)), [kind, r['datasetKey'], r.get('associatedReferences') or r.get('references') or '', r['key']])
            off += 300
            if d['endOfRecords']: break
    return n, [[*p, *v] for p, v in out.items()], None
if __name__ == '__main__':
    PART = ROOT/'data/raw/published_points_part.json'; res = json.load(open(PART)) if PART.exists() else {}
    for n in want:
        if n in res: continue
        _, res[n], e = one(n); json.dump(res, open(PART, 'w'))
        if e: print(n, e, flush=True)
    names = {}
    for k in {q[3] for p in res.values() for q in p}: d = get('dataset/'+k); names[k] = [d.get('title'), d.get('doi'), d.get('license')]
    json.dump({'points': res, 'datasets': names}, open(ROOT/'data/derived/published_points.json', 'w'), indent=0)
    print('species', len(want), 'with points', sum(bool(p) for p in res.values()), 'points', sum(map(len, res.values())), 'datasets', len(names))
    print('none:', [n for n, p in res.items() if not p])
