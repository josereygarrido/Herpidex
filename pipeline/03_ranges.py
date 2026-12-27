"""Turn published range maps into one grid per SSAR species. Nothing here is drawn, trimmed or modelled by this project,
and no iNaturalist range or observation is used. The first source that exists for a species wins:

  1. data/source/ranges/<contributor>/<Genus_species>.geojson   a map given to the project by its author
  2. GARD 1.7 polygons (Roll et al. 2017; Caetano et al. 2022)   reptiles
  3. USGS Gap Analysis Project range map                         when the name still means the same species
  4. localities printed in a research paper, and type specimens  dots, never joined up or buffered into a range
  5. the USGS map made before the species was split              kept whole, marked as outdated
  6. nothing: the species is marked "no published map"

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
NS = json.load(open(ROOT/'data/raw/natureserve.json')); by = {x['n']: x for x in NS}; syn = {}
for x in NS:
    for s in x['syn']: syn.setdefault(' '.join(s.split()[:2]), x['n'])
def states(n):
    if n in R['states_extra']: return R['states_extra'][n]
    x = by.get(n) or by.get(syn.get(n, '')); return sorted(s for s, v in x['st'].items() if v[0] and not v[1]) if x else []

over = {p.stem.replace('_', ' '): p for p in (ROOT/'data/source/ranges').glob('*/*.geojson')}
USGS = 'U.S. Geological Survey, Gap Analysis Project, 2018. Species range maps'
def build(r):
    n = r['sci']; g = np.zeros((NY, NX), np.uint8); kind, src, cite, sts = 'none', None, None, []
    own = SYN.get(n, [n]); G = gap(own) if n not in SKIP else np.zeros((NY, NX), bool); pts = PTS.get(n, {})
    if n in over:
        _, _, gg, _ = pyogrio.raw.read(str(over[n])); g[burn(shapely.union_all(shapely.make_valid(shapely.from_wkb(gg))))] = 2; kind, src = 'map', over[n].parent.name
    elif r.get('alien'):
        G2 = gap(own, '2') | G
        if G2.any(): g[G2] = 2; kind, src = 'map', USGS
        else: sts = R['alien_states'].get(n, [])
    elif n in GARD: g[GARD[n]] = 2; kind, src = 'map', 'Global Assessment of Reptile Distributions 1.7: Roll and others 2017; Caetano and others 2022'
    elif G.any() and n not in SPLIT and not set(own) & BROAD: g[G] = 2; kind, src = 'map', USGS
    else:
        old = gap(SPLIT.get(n) or own); sts = states(n)
        if old.any():
            g[old] = np.where(np.isin(ST[old], sts), 1, 5); kind, src = 'old', USGS; cite = ', '.join(SPLIT.get(n) or own)
        if pts:
            m = np.zeros((NY, NX), bool)
            for x, y in pts: m[int((N-y)/D), int((x-W)/D)] = True
            m &= LAND
            if m.any():
                near = (distance_transform_edt(~m, sampling=(KMY, KMX)) <= LIST_KM) & LAND
                g[near] = np.where(g[near] > 0, 6, 4); g[m] = 2
                src = '; '.join(k for k, _ in collections.Counter(pts.values()).most_common(3)); kind = 'dots+old' if kind == 'old' else 'dots'
    if kind == 'map' and not r.get('alien'): g[gap(own, '2') & (g == 0)] = 3
    i = np.flatnonzero(g)
    if not sts and kind == 'none': sts = states(n)
    return n, (i.astype(np.int32), g.ravel()[i]), {'kind': kind, 'src': src, 'old': cite, 'dots': len(pts) if 'dots' in kind else 0, 'states': sts if kind == 'none' else [], 'n': [int((g == k).sum()) for k in range(1, 7)]}
if __name__ == '__main__':
    import multiprocessing as mp
    out, meta = {}, {}
    with mp.get_context('fork').Pool(4) as pool:
        for n, o, m in pool.map(build, ssar, chunksize=12): out[n], meta[n] = o, m
    np.savez_compressed(ROOT/'data/raw/ranges.npz', names=np.array(list(out)), off=np.cumsum([0]+[len(a) for a, _ in out.values()]), ix=np.concatenate([a for a, _ in out.values()]), st=np.concatenate([b for _, b in out.values()]))
    json.dump(meta, open(ROOT/'data/derived/range_meta.json', 'w'), indent=0, ensure_ascii=False)
    tab = collections.defaultdict(list)
    for r in ssar: tab[('introduced ' if r.get('alien') else '')+r['group'], meta[r['sci']]['kind']].append(r['sci'])
    for k in sorted(tab): print(*k, len(tab[k]), '' if k[1] == 'map' or 'introduced' in k[0] else ', '.join(tab[k]))
    print('done', round(time.time()-t0), 's')
