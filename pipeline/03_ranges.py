"""Turn published range maps into one grid per SSAR species. Nothing here is drawn, trimmed or modelled by this project,
and no iNaturalist range or observation is used. The first source that exists for a species wins:

  1. data/source/ranges/<contributor>/<Genus_species>.geojson   a map given to the project by its author
  2. GARD 1.7 polygons (Roll et al. 2017; Caetano et al. 2022)   reptiles
  3. USGS Gap Analysis Project range map                         when the name still means the same species
  4. localities printed in a research paper, and type specimens  dots, never joined up or buffered into a range
  5. the USGS map made before the species was split              kept whole, marked as outdated
  6. nothing: the species is marked "no published map"

Two kinds of records add to those maps. Introduced species are shown in counties where they are established (22_established.py).
Records (21_records.py) mark where a species lives today when its only map is older than a split or it has no map, and extend a
map at its edge or into a state it leaves out. They count when they are museum specimens from two or more years, or observations
in GBIF from three or more years and at least five finds, in a state where NatureServe records the species as native. They put a
species on a list within 25 km; they are never drawn as a range.

Grid values: 2 mapped here; 1 covered by a map made before a split, and NatureServe records the species in that state;
3 introduced here; 4 within 25 km of a published locality (used in lists, not drawn); 5 covered by a pre-split map, but the
species is not recorded from that state (drawn as part of the old map, not listed); 6 both 1 or 5 and 4. -> data/raw/ranges.npz + data/derived/range_meta.json"""
import csv, json, collections, glob, re, time, numpy as np, shapely, pyogrio
from scipy.ndimage import distance_transform_edt
from grid import *
t0 = time.time(); LIST_KM = 25
z = np.load(ROOT/'data/raw/base_grid.npz'); ST, HUC = z['state'], z['huc']; LAND = ST != ''
R = json.load(open(ROOT/'data/curated/range_rules.json')); ssar = json.load(open(ROOT/'data/derived/ssar_names.json'))
SYN, SPLIT, GARDNAME, PLACE, SKIP = R['synonyms'], R['split_from'], R['gard_names'], R['described_from'], R['not_this_species']
BROAD = {g for v in SPLIT.values() for g in v} | set(R['broader_then'])      # USGS names that covered more than one of today's species
KMY, KMX = D*111.2, D*111.2*np.cos(np.radians(38))

# --- USGS GAP: lists of 12-digit watersheds
flat = HUC.ravel(); order = np.argsort(flat, kind='stable'); srt = flat[order]; KNOWN = set()
for fn in glob.glob(str(ROOT/'data/raw/wbd/h12_*.json')): KNOWN |= set(re.findall(r'"huc12":\s*"(\d{12})"', open(fn).read()))
def cells(codes):
    codes = np.unique(np.asarray(codes, 'U12')); a = np.searchsorted(srt, codes); b = np.searchsorted(srt, codes, 'right'); m = np.zeros(flat.size, bool)
    for i, j in zip(a, b): m[order[i:j]] = True
    for p in {c[:10] for c, i, j in zip(codes, a, b) if i == j and c not in KNOWN}:            # watershed renumbered since 2010: use its parent unit
        i, j = np.searchsorted(srt, p), np.searchsorted(srt, p+'~'); m[order[i:j]] = True
    return m.reshape(NY, NX) & LAND
idx = {r['scientific_name']: r['strUC'] for r in csv.DictReader(open(ROOT/'data/raw/gap/index.csv')) if r['strUC'][0] in 'ar'}
rows = collections.defaultdict(list)
for f in ('amphibians', 'reptiles'):
    for r in csv.DictReader(open(ROOT/f'data/raw/gap/{f}.txt')):
        if r['intGapPres'] != '4': rows[r['strUC'].strip()].append((r['strHUC12RNG'].zfill(12), r['intGapOrigin']))
# About 4,000 of today's watersheds carry numbers the USGS tables never list. Their cells take the answer of the nearest listed watershed.
LISTED = {h for v in rows.values() for h, _ in v}; HOLE = np.isin(HUC, [h for h in np.unique(HUC[LAND]) if str(h) not in LISTED]) & LAND
NR, NC = distance_transform_edt(HOLE | ~LAND, sampling=(KMY, KMX), return_distances=False, return_indices=True); NR, NC = NR[HOLE], NC[HOLE]
def gap(names, origin='1'):
    c = [h for n in names for h, o in rows.get(idx.get(n, ''), []) if o == origin]
    if not c: return np.zeros((NY, NX), bool)
    m = cells(c); m[HOLE] = m[NR, NC]; return m

# --- GARD polygons
GARD = {}; SHP = ROOT/'data/raw/gard/Gard_1_7_ranges.shp'
def burn(g):
    k = np.zeros((NY, NX), bool); x0, y0, x1, y1 = shapely.bounds(g)
    if np.isnan(x0): return k
    c0, c1 = max(0, int((x0-W)/D)), min(NX, int((x1-W)/D)+1); r0, r1 = max(0, int((N-y1)/D)), min(NY, int((N-y0)/D)+1)
    if c1 <= c0 or r1 <= r0: return k
    shapely.prepare(g); k[r0:r1, c0:c1] = shapely.contains_xy(g, XX[r0:r1, c0:c1], YY[r0:r1, c0:c1]); k &= LAND
    for p in shapely.get_coordinates(shapely.point_on_surface(shapely.get_parts(g))):          # ranges smaller than a cell still count
        r, c = int((N-p[1])/D), int((p[0]-W)/D)
        if 0 <= r < NY and 0 <= c < NX and LAND[r, c]: k[r, c] = True
    return k
if SHP.exists():
    want = {GARDNAME.get(r['sci'], r['sci']): r['sci'] for r in ssar}
    m, _, g, v = pyogrio.raw.read(str(SHP), bbox=(W, S, E, N)); nm = v[list(m['fields']).index('binomial')]
    for i, n in enumerate(nm):
        if n in want:
            k = burn(shapely.make_valid(shapely.from_wkb(g[i])))
            if k.any(): GARD[want[n]] = GARD.get(want[n], False) | k
    print('GARD', len(GARD), 'species; US names not matched:', sorted({str(n) for n in nm} - set(want)))
else: print('GARD file not present: reptiles fall back to USGS maps')

# --- localities printed in papers
PTS = collections.defaultdict(dict)
for f, ref in R['voucher_tables'].items():
    for r in csv.DictReader(open(ROOT/f'data/raw/desmog/{f}.csv', encoding='utf-8-sig')):
        try: x, y = float(r.get('LongDD') or r.get('Long')), float(r.get('LatDD') or r.get('Lat'))
        except (TypeError, ValueError): continue
        if W < x < E and S < y < N: PTS['Desmognathus '+r['Species'].strip()][round(x, 3), round(y, 3)] = ref
P = ROOT/'data/derived/published_points.json'
if P.exists():
    d = json.load(open(P))
    for n, q in d['points'].items():
        for x, y, kind, ds, ref, key in q: PTS[n].setdefault((x, y), 'type specimens' if kind == 'type' else d['datasets'][ds][0])
for n, v in PLACE.items():
    if n not in PTS or v.get('only'): PTS[n] = {tuple(q): v['cite'] for q in v['points']}

# --- state records
from names import states, exotic

# --- introduced populations and museum specimens
E_ = ROOT/'data/derived/established.json'; EST = json.load(open(E_)) if E_.exists() else {}; EXY = json.load(open(ROOT/'data/raw/established_xy.json')) if EST else {}
G_ = ROOT/'data/raw/records_gbif.json'; REC = {n: {s: {q: list(y) for q, y in d[s].items() if s == 'spec' or n in R['introduced_states'] or len(y) > 2 and sum(y.values()) > 4} for s in ('spec', 'obs')} for n, d in json.load(open(G_)).items()} if G_.exists() else {}
def counties():
    import rasterio.features, rasterio.transform
    m, _, g, v = pyogrio.raw.read('/vsizip/'+str(ROOT/'data/raw/census/cb_2023_us_county_5m.zip')); f = dict(zip(m['fields'], v)); k = [i for i, s in enumerate(f['STUSPS']) if s in CONUS]
    a = rasterio.features.rasterize([(x, i+1) for i, x in enumerate(shapely.from_wkb(g[k]))], out_shape=(NY, NX), transform=rasterio.transform.from_origin(W, N, D, D), fill=0, dtype='int32')
    r, c = distance_transform_edt(a == 0, return_distances=False, return_indices=True); return np.where(LAND, a[r, c], 0), {str(f['GEOID'][i]): j+1 for j, i in enumerate(k)}
CTY, CNO = counties(); CKM = np.bincount(CTY.ravel(), weights=np.repeat(D*D*111.2*111.32*np.cos(np.radians(N-D*(np.arange(NY)+.5))), NX), minlength=len(CNO)+1)
DISK = {}
def around(q, km=LIST_KM):
    """Land cells within some distance of points given as (longitude, latitude)."""
    if km not in DISK: a, b = int(km/KMY), int(km/KMX); y, x = np.ogrid[-a:a+1, -b:b+1]; DISK[km] = a, b, (y*KMY)**2+(x*KMX)**2 <= km*km
    a, b, k = DISK[km]; m = np.zeros((NY+2*a, NX+2*b), bool)
    for r, c in {(int((N-y)/D), int((x-W)/D)) for x, y in q}:
        if 0 <= r < NY and 0 <= c < NX: m[r:r+2*a+1, c:c+2*b+1] |= k
    return m[a:a+NY, b:b+NX] & LAND
def within(m, km):
    """Cells no farther than this from any cell of a mask; worked out on every second cell, only around the mask."""
    o = np.zeros((NY, NX), bool)
    if not m.any(): return o
    r, c = np.flatnonzero(m.any(1)), np.flatnonzero(m.any(0)); a, b = int(km/KMY)+2, int(km/KMX)+2
    s = np.s_[max(0, r[0]-a)//2*2:r[-1]+a+1, max(0, c[0]-b)//2*2:c[-1]+b+1]; k = m[s]; h, w = k.shape; k = np.pad(k, ((0, h % 2), (0, w % 2))).reshape((h+1)//2, 2, (w+1)//2, 2).any((1, 3))
    o[s] = np.repeat(np.repeat(distance_transform_edt(~k, sampling=(2*KMY, 2*KMX)) <= km, 2, 0), 2, 1)[:h, :w]; return o
def established(n):
    """Counties with a population; in very large counties only the part near the records."""
    m = np.zeros((NY, NX), bool)
    for c in EST.get(n, {}):
        if c not in CNO: continue
        k = CTY == CNO[c]
        if CKM[CNO[c]] > 5000: k &= around(EXY[n][c])
        m |= k
    return m
def specimens(n, years=1, sts=None):
    """Squares of about 8 km with museum specimens from at least this many different years, in these states."""
    q = [(float(q.split(',')[1]), float(q.split(',')[0])) for q, y in REC.get(n, {}).get('spec', {}).items() if len(y) >= years]
    return q if sts is None else [(x, y) for x, y in q if 0 <= int((N-y)/D) < NY and 0 <= int((x-W)/D) < NX and ST[int((N-y)/D), int((x-W)/D)] in sts]
def seen(n, sts=None):
    """Squares where people found the species again and again. Not for names that observers still use for more than one species."""
    if n in DAUGHTER or n in BROAD or n in R['lumped_by_observers']: return []
    q = [(float(q.split(',')[1]), float(q.split(',')[0])) for q in REC.get(n, {}).get('obs', {})]
    return q if sts is None else [(x, y) for x, y in q if 0 <= int((N-y)/D) < NY and 0 <= int((x-W)/D) < NX and ST[int((N-y)/D), int((x-W)/D)] in sts]
DAUGHTER = collections.defaultdict(list)
for a, v in SPLIT.items():
    for b in v: DAUGHTER[b].append(a)

over = {p.stem.replace('_', ' '): p for p in (ROOT/'data/source/ranges').glob('*/*.geojson')}
USGS = 'U.S. Geological Survey, Gap Analysis Project, 2018. Species range maps'
NASS = 'USGS Nonindigenous Aquatic Species database, museum specimens and GBIF records, counted by county'
def build(r):
    n = r['sci']; g = np.zeros((NY, NX), np.uint8); kind, src, cite, sts, more = 'none', None, None, [], 0
    own = SYN.get(n, [n]); G = gap(own) if n not in SKIP else np.zeros((NY, NX), bool); pts = PTS.get(n, {})
    if n in over:
        _, _, gg, _ = pyogrio.raw.read(str(over[n])); g[burn(shapely.union_all(shapely.make_valid(shapely.from_wkb(gg))))] = 2; kind, src = 'map', over[n].parent.name
    elif r.get('alien'):
        G2 = gap(own, '2') | G; X = established(n)
        if G2.any() or X.any(): g[G2 | X] = 3; kind, src = 'est', '; '.join(([USGS] if G2.any() else [])+([NASS] if X.any() else []))
        else: sts = R['alien_states'].get(n, [])
    elif n in GARD: g[GARD[n]] = 2; kind, src = 'map', 'Global Assessment of Reptile Distributions 1.7: Roll and others 2017; Caetano and others 2022'
    elif G.any() and n not in SPLIT and not set(own) & BROAD: g[G] = 2; kind, src = 'map', USGS
    else:
        old = gap(SPLIT.get(n) or own) if n in SPLIT or n not in SKIP else np.zeros((NY, NX), bool); sts = states(n); sp = specimens(n) if not n.startswith('Desmognathus') else []
        if sp and old.any() and n not in DAUGHTER:           # a state also counts as recorded with specimens from two or more years
            yr = collections.defaultdict(set)
            for q, y in REC[n]['spec'].items():
                la, lo = map(float, q.split(',')); r_, c_ = int((N-la)/D), int((lo-W)/D)
                if 0 <= r_ < NY and 0 <= c_ < NX and ST[r_, c_]: yr[str(ST[r_, c_])] |= set(y)
            sts = sorted(set(sts) | {s for s, y in yr.items() if len(y) >= (5 if sts else 2)}); sp = specimens(n, 1, sts)
            g[old] = np.where(np.isin(ST[old], sts), 1, 5)
        if old.any():
            g[old] = np.where(np.isin(ST[old], sts), 1, 5); kind, src = 'old', USGS; cite = ', '.join(SPLIT.get(n) or own)
        if sp and old.any():
            near = around(sp+seen(n, sts)); kids = [q for k in DAUGHTER.get(n, []) for q in specimens(k)]
            if kids: near &= ~around(kids, 150)
            else:                                            # where it is well collected, or its closest kin are, places far from any specimen are left out
                kin = {k for p in SPLIT.get(n, []) for k in [p, *DAUGHTER[p]]} - {n}
                gone = ~around(sp, 100) if len(sp) >= 5 else ~around(sp, 150) & around([q for k in kin for q in specimens(k, 1, states(k))], 50)
                g[gone & (g == 1)] = 5
            near &= within(old, 300); g[near] = np.where(g[near] > 0, 6, 4); more = int(near.sum())
        if pts:
            m = np.zeros((NY, NX), bool)
            for x, y in pts: m[int((N-y)/D), int((x-W)/D)] = True
            m &= LAND
            if m.any():
                near = (distance_transform_edt(~m, sampling=(KMY, KMX)) <= LIST_KM) & LAND
                g[near] = np.where(g[near] > 0, 6, 4); g[m] = 2
                src = '; '.join(k for k, _ in collections.Counter(pts.values()).most_common(3)); kind = 'dots+old' if kind == 'old' else 'dots'
    if kind == 'map':
        sp = specimens(n, 2, states(n)); every = specimens(n, 2)
        loose = every and np.mean([g[min(NY-1, max(0, int((N-y)/D))), min(NX-1, max(0, int((x-W)/D)))] == 0 for x, y in every]) > .15     # many finds off the map: the name covered more than this species
        sp = ([] if loose else sp)+seen(n, states(n))
        if sp and n not in DAUGHTER:
            here = set(np.unique(ST[g > 0])); bare = [s for s in states(n) if s not in here]        # states where it is recorded as native but the map shows nothing
            near = around(sp) & (g == 0) & (within(g > 0, 100) | np.isin(ST, bare)); g[near] = 4; more = int(near.sum())
        g[gap(own, '2') & np.isin(g, (0, 4))] = 3
    if kind == 'none' and not r.get('alien') and n not in EST:
        near = around(specimens(n, 2, states(n) or None)+seen(n, states(n) or None))
        if near.any(): g[near] = 4; more = int(near.sum()); kind, src = 'rec', 'Museum specimens and repeated observations shared through GBIF'
    if kind == 'map' and n in R['only_states']: g[~np.isin(ST, R['only_states'][n])] = 0
    if kind == 'map' and not r.get('alien'):                 # mapped where people brought it
        b = np.isin(g, (1, 2, 4)) & np.isin(ST, exotic(n)); g[b] = 3
        if n in R['introduced_states']: g[b & ~around([(float(q.split(',')[1]), float(q.split(',')[0])) for s in ('spec', 'obs') for q, y in REC.get(n, {}).get(s, {}).items() if any(a.isdigit() and int(a) >= 2005 for a in y)])] = 0
    if not r.get('alien') and n in EST:                      # close to its own map the species is native, only unmapped
        X = established(n) & (g == 0); far = ~within(np.isin(g, (1, 2, 4, 5, 6)), 150)
        sure = np.isin(CTY, [CNO[c] for c, v in EST[n].items() if v[0] == 'a' and c in CNO]) | far | ~np.isin(ST, states(n)); g[X & sure] = 3; g[X & ~sure & around([q for c in EXY[n] for q in EXY[n][c]])] = 4
        if kind == 'none' and g.any(): kind, src, sts = 'est', NASS, []
    i = np.flatnonzero(g)
    if not sts and kind == 'none': sts = states(n)
    return n, (i.astype(np.int32), g.ravel()[i]), {'kind': kind, 'src': src, 'old': cite, 'dots': len(pts) if 'dots' in kind else 0, 'states': (sts or states(n)) if kind in ('none', 'rec') else [], 'near': more, 'n': [int((g == k).sum()) for k in range(1, 7)]}
if __name__ == '__main__':
    import multiprocessing as mp
    out, meta = {}, {}
    with mp.get_context('fork').Pool(3) as pool:
        for n, o, m in pool.map(build, ssar, chunksize=12): out[n], meta[n] = o, m
    np.savez_compressed(ROOT/'data/raw/ranges.npz', names=np.array(list(out)), off=np.cumsum([0]+[len(a) for a, _ in out.values()]), ix=np.concatenate([a for a, _ in out.values()]), st=np.concatenate([b for _, b in out.values()]))
    json.dump(meta, open(ROOT/'data/derived/range_meta.json', 'w'), indent=0, ensure_ascii=False)
    tab = collections.defaultdict(list)
    for r in ssar: tab[('introduced ' if r.get('alien') else '')+r['group'], meta[r['sci']]['kind']].append(r['sci'])
    for k in sorted(tab): print(*k, len(tab[k]), '' if k[1] == 'map' or 'introduced' in k[0] else ', '.join(tab[k]))
    print('done', round(time.time()-t0), 's')
