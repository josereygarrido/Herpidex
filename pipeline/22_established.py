"""Where introduced species have populations, county by county. A county counts when one of these is true:
  a  the USGS Nonindigenous Aquatic Species database calls the species established there
  b  it was found there in at least 3 different years, with at least 5 records (museum specimens, USGS records, observations in
     GBIF), the last one in 2005 or later. Where a species passes in several states, a state with
     fewer than 4 such counties may only hold stowaways and pets, so a county there needs 5 years and 20 records, or 8 years,
     or 40 records
Single records, and failed, eradicated and extirpated introductions, never count. A species native to other parts of the lower 48 is
tested where USGS lists it as nonindigenous; elsewhere only observations 150 km or more outside its native map, in a state
where it is not native, are tested, and they need 5 years and 10 records, because single pets are often let go. -> data/derived/established.json {species: {county: [rule, years, records, first, last]}} and data/raw/established_xy.json"""
import json, collections, numpy as np, shapely, pyogrio
from grid import *
from names import states
SOUTH = S
# Records under names that still cover two species: the toad of South Texas is the native Rhinella horribilis and Florida's is the
# introduced R. marina; observations of Pseudacris regilla include P. sierra, and those of Aspidoscelis arizonae include A. inornatus.
NOT = {'Rhinella marina': ['TX'], 'Rhinella horribilis': ['FL'], 'Pseudacris regilla': ['ID', 'NV', 'UT', 'AZ', 'CA', 'MT'], 'Aspidoscelis arizonae': ['NM', 'TX']}
MIN_YEARS, MIN_RECORDS, LAST, FAR_KM = 3, 5, 2005, 150
S = json.load(open(ROOT/'data/derived/ssar_names.json')); X = ROOT/'data/curated/extra_aliens.json'; EXTRA = json.load(open(X)) if X.exists() else []
ALIEN = {r['sci'] for r in S if r['alien']} | {r['sci'] for r in EXTRA}; NAME = {r['sci'] for r in S} | ALIEN
R = json.load(open(ROOT/'data/curated/range_rules.json')); LISTED = R['alien_states']; TEST = ALIEN | set(LISTED) & NAME; SYN = {s: n for n, v in R['synonyms'].items() for s in v if s not in NAME}
BROAD = {g for v in R['split_from'].values() for g in v} | set(R['split_from']) | set(R['broader_then'])     # maps of these are older than a split
m, _, g, v = pyogrio.raw.read('/vsizip/'+str(ROOT/'data/raw/census/cb_2023_us_county_5m.zip')); f = dict(zip(m['fields'], v)); k = [i for i, s in enumerate(f['STUSPS']) if s in CONUS]
GEO, FIPS = shapely.make_valid(shapely.from_wkb(g[k])), [str(x) for x in f['GEOID'][k]]; LAB = {FIPS[j]: f"{f['NAMELSAD'][i]}, {f['STUSPS'][i]}" for j, i in enumerate(k)}; TREE = shapely.STRtree(GEO); STATE = {FIPS[j]: f['STUSPS'][i] for j, i in enumerate(k)}
def county(xy):
    """County of each point; a point just off the coast takes the nearest county within about 5 miles."""
    p = shapely.points(np.array(xy)); out = [None]*len(p)
    for i, j in zip(*TREE.query_nearest(p, max_distance=.08, all_matches=False)): out[i] = FIPS[j]
    return out
def far(names):
    """For each native species: distance in km from its own map, whichever map that is, to every second cell."""
    from scipy.ndimage import distance_transform_edt
    z = np.load(ROOT/'data/raw/ranges.npz'); nm, off, ix, st = list(z['names']), z['off'], z['ix'], z['st']; km = D*111.2; o = {}
    for n in names:
        if n not in nm: continue
        k = nm.index(n); i, s = ix[off[k]:off[k+1]], st[off[k]:off[k+1]]; g = np.ones(NX*NY, bool); g[i[s != 3]] = False
        if not g.all(): o[n] = distance_transform_edt(g.reshape(NY, NX)[::2, ::2], sampling=(2*km, 2*km*.79)).astype('f4')
    return o
def tally():
    T = collections.defaultdict(lambda: collections.defaultdict(lambda: {'est': 0, 'nas': 0, 'n': 0, 'y': set(), 'xy': []})); L = []
    for r in json.load(open(ROOT/'data/raw/nas_all.json')):
        n = ' '.join((r['scientificName'] or '').split()[:2]); n = SYN.get(n, n)
        if n in NAME and r['decimalLatitude'] and W < r['decimalLongitude'] < E and SOUTH < r['decimalLatitude'] < N: L.append((n, r))
    for (n, r), c in zip(L, county([(r['decimalLongitude'], r['decimalLatitude']) for _, r in L])):
        if not c: continue
        t = T[n][c]; st = r['status'] or ''
        if st in ('failed', 'eradicated', 'extirpated'): t['gone'] = max(t.get('gone', 0), r['year'] or 0); continue
        t['nas'] += 1
        if st == 'collected': continue                       # a single animal, taken away
        if 'established' in st: t['est'] = max(t['est'], r['year'] or 1)
        t['n'] += 1; t['xy'].append((r['decimalLongitude'], r['decimalLatitude'])); r['year'] and t['y'].add(r['year'])
    G = json.load(open(ROOT/'data/raw/records_gbif.json')); L = []
    for n, d in G.items():
        if n not in NAME: continue
        for s in ('spec', 'obs'):
            for q, y in d[s].items(): la, lo = map(float, q.split(',')); L.append((n, lo, la, y, s))
    F = far({q[0] for q in L} - TEST - BROAD); keep = []
    def away(n, lo, la):
        r, c = int((N-la)/D)//2, int((lo-W)/D)//2; return n in F and 0 <= r < F[n].shape[0] and 0 <= c < F[n].shape[1] and F[n][r, c] > FAR_KM
    for q in L:
        ok = q[0] in TEST or q[4] == 'obs' and away(*q[:3])
        if ok or q[0] in T: keep.append((q, ok))
    for ((n, lo, la, y, s), ok), c in zip(keep, county([(q[1], q[2]) for q, _ in keep])):
        if not c or not (ok and (n in TEST or STATE[c] not in states(n))) and not (c in T[n] and T[n][c]['nas']): continue
        t = T[n][c]; t['n'] += sum(y.values()); t['y'] |= {int(a) for a in y if a.isdigit() and int(a) > 1800}; t['xy'].append((lo, la))
    return T
if __name__ == '__main__':
    T = tally(); out = {}
    for n, C in sorted(T.items()):
        for c, t in C.items():
            if STATE[c] in NOT.get(n, []): continue
            pet = n not in TEST and not t['nas']; last = max(t['y'], default=0)
            a = t['n'] > 1 and t['est'] and t.get('gone', 0) <= t['est'] and (t['est'] >= 1990 or last >= 2000)
            b = len(t['y']) >= (5 if pet else MIN_YEARS) and t['n'] >= (10 if pet else MIN_RECORDS) and last >= LAST and t.get('gone', 0) < last
            if a or b: out.setdefault(n, {})[c] = ['a' if a else 'b', len(t['y']), t['n'], min(t['y'], default=None), max(t['y'], default=None), sorted({(round(x, 1), round(y, 1)) for x, y in t['xy']})]
    for n in list(out):                                      # lone counties of a state
        if n not in TEST: continue
        by = collections.defaultdict(list); [by[STATE[c]].append(c) for c in out[n]]
        for s, L in by.items():
            if len(by) > 1 and len(L) < 4 and s not in LISTED.get(n, []) and not any(out[n][c][0] == 'a' for c in L):
                for c in L:
                    _, y, k, *_ = out[n][c]
                    if not (y >= 8 or y >= 5 and k >= 20 or k >= 40): del out[n][c]
        if not out[n]: del out[n]
    json.dump({n: {c: v[5] for c, v in C.items()} for n, C in out.items()}, open(ROOT/'data/raw/established_xy.json', 'w'), separators=(',', ':'))
    json.dump({n: {c: v[:5] for c, v in sorted(C.items())} for n, C in out.items()}, open(ROOT/'data/derived/established.json', 'w'), indent=0)
    print(len(out), 'species;', 'introduced with a population:', len(set(out) & ALIEN), 'of', len(ALIEN)); print('introduced, none in the lower 48:', sorted(ALIEN - set(out)))
    inv = collections.defaultdict(list)
    for n, C in out.items():
        for c, v in C.items(): inv[c].append((n, *v[:5]))
    for c in ('12011', '12086', '12099'): print(LAB[c], len(inv[c])); [print('  ', *x) for x in sorted(inv[c])]
