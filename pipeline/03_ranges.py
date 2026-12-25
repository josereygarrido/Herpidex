"""Combine USGS GAP watersheds, iNaturalist open ranges, published specimen vouchers and split rules
into one status grid per SSAR species. 2 = expected, 1 = possible, 3 = native elsewhere in CONUS but introduced here. -> data/raw/ranges.npz + data/derived/range_meta.json
Drop-in override: data/source/ranges/<contributor>/<Genus_species>.geojson replaces the computed layer."""
import csv, json, collections, sys, numpy as np, shapely, pyogrio, time
from scipy.ndimage import distance_transform_edt, binary_dilation
from grid import *
t0 = time.time()
z = np.load(ROOT/'data/raw/base_grid.npz'); ST, HUC = z['state'], z['huc']; LAND = ST != ''
rules = json.load(open(ROOT/'data/curated/range_rules.json')); SYN, STALE, SP = rules['synonyms'], set(rules['stale']), rules['species']
ssar = json.load(open(ROOT/'data/derived/ssar_names.json'))
KMY, KMX = D*111.2, D*111.2*np.cos(np.radians(38))
def dist(mask, pad=60):
    """km to the nearest True cell; computed only in a window around the mask (beyond it: far)"""
    o = np.full((NY, NX), 9e9)
    if mask.any():
        r, c = np.where(mask); w = np.s_[max(0, r.min()-pad):r.max()+pad, max(0, c.min()-pad):c.max()+pad]
        o[w] = distance_transform_edt(~mask[w], sampling=(KMY, KMX))
    return o
def near(pts, km):
    m = np.zeros((NY, NX), bool)
    for x, y in pts: m |= np.hypot((XX-x)*111.2*np.cos(np.radians(y)), (YY-y)*111.2) <= km
    for x, y in pts:
        r, c = int((N-y)/D), int((x-W)/D)
        if 0 <= r < NY and 0 <= c < NX: m[r, c] = True
    return m & LAND
# --- GAP
flat = HUC.ravel(); order = np.argsort(flat, kind='stable'); srt = flat[order]
def cells(codes):
    codes = np.unique(np.asarray(codes, 'U12')); a = np.searchsorted(srt, codes); b = np.searchsorted(srt, codes, 'right'); m = np.zeros(flat.size, bool)
    for i, j in zip(a, b): m[order[i:j]] = True
    miss = [c for c, i, j in zip(codes, a, b) if i == j and c not in KNOWN]     # watershed renumbered since 2010: use its HUC10
    for p in {c[:10] for c in miss}:
        i, j = np.searchsorted(srt, p), np.searchsorted(srt, p+'~'); m[order[i:j]] = True
    return m.reshape(NY, NX) & LAND
import glob
KNOWN = set()
for fn in glob.glob(str(ROOT/'data/raw/wbd/h12_*.json')):
    import re; KNOWN |= set(re.findall(r'"huc12":\s*"(\d{12})"', open(fn).read()))
idx = {r['scientific_name']: r['strUC'] for r in csv.DictReader(open(ROOT/'data/raw/gap/index.csv')) if r['strUC'][0] in 'ar'}
rows = collections.defaultdict(list)
for f in ('amphibians', 'reptiles'):
    for r in csv.DictReader(open(ROOT/f'data/raw/gap/{f}.txt')):
        if r['intGapPres'] != '4': rows[r['strUC'].strip()].append((r['strHUC12RNG'].zfill(12), r['intGapOrigin']))
# About 4,000 current watersheds carry numbers GAP never lists, so no species could match them. Give their cells the GAP answer of the nearest listed cell.
LISTED = np.unique([h for v in rows.values() for h, _ in v]); GAPLESS = {str(h) for h in np.unique(HUC[LAND])} - set(LISTED.tolist())
HOLE = np.isin(HUC, list(GAPLESS)) & LAND; NR, NC = distance_transform_edt(HOLE | ~LAND, sampling=(KMY, KMX), return_distances=False, return_indices=True); NR, NC = NR[HOLE], NC[HOLE]
print('cells filled from the nearest watershed GAP lists:', int(HOLE.sum()), flush=True)
def fill(m): m = m.copy(); m[HOLE] = m[NR, NC]; return m
REV = rules['states']
cache = {}
def gap(names, origin='1'):
    m = np.zeros((NY, NX), bool)
    for n in names:
        if (n, origin) not in cache:
            c = [h for h, o in rows.get(idx.get(n, ''), []) if o == origin]
            cache[n, origin] = fill(cells(c)) if c else np.zeros((NY, NX), bool)
        m |= cache[n, origin]
    return m
# --- iNat
import pickle
CACHE = ROOT/'data/raw/inat_grid.pkl'          # delete to rebuild from the GeoPackages
if CACHE.exists(): want = {r['sci'] for r in ssar}; inat = {k: np.unpackbits(v, count=NX*NY).reshape(NY, NX).astype(bool) for k, v in pickle.load(open(CACHE, 'rb')).items()}
else:
    want = {r['sci'] for r in ssar}; inat = {}
    box = shapely.box(W, S, E, N)
    for f in ('Amphibia', 'Reptilia'):
        m, _, g, v = pyogrio.raw.read(str(ROOT/f'data/raw/inat/{f}.gpkg'), bbox=(W, S, E, N)); nm = v[list(m['fields']).index('name')]
        for i in np.where(np.isin(nm.astype('U80'), list(want)))[0]:
            geo = shapely.make_valid(shapely.from_wkb(g[i])); x0, y0, x1, y1 = shapely.bounds(shapely.intersection(geo, box)) if not shapely.is_empty(geo) else (0,)*4
            if np.isnan(x0): continue
            c0, c1 = max(0, int((x0-W)/D)), min(NX, int((x1-W)/D)+1); r0, r1 = max(0, int((N-y1)/D)), min(NY, int((N-y0)/D)+1)
            if c1 <= c0 or r1 <= r0: continue
            shapely.prepare(geo); k = np.zeros((NY, NX), bool); k[r0:r1, c0:c1] = shapely.contains_xy(geo, XX[r0:r1, c0:c1], YY[r0:r1, c0:c1]); inat[nm[i]] = k & LAND
    pickle.dump({k: np.packbits(v) for k, v in inat.items()}, open(CACHE, 'wb'))
print('inputs', round(time.time()-t0), 's; iNat', len(inat))
# --- vouchers (Pyron & Beamer specimen tables)
vou = collections.defaultdict(set)
for c in ('auriculatus_S1', 'conanti_fuscus_S1', 'pascagoula_S1', 'pisgah_S1', 'pisgah_S2'):
    for r in csv.DictReader(open(ROOT/f'data/raw/desmog/{c}.csv', encoding='utf-8-sig')):
        try: x, y = float(r.get('LongDD') or r.get('Long')), float(r.get('LatDD') or r.get('Lat'))
        except (TypeError, ValueError): continue
        s = r['Species'].strip(); s = 'conanti' if s == 'conanti C' else 'auriculatus' if s.startswith('auriculatus') else s
        n = 'Desmognathus '+s
        if n in want and W < x < E and S < y < N: vou[n].add((round(x, 4), round(y, 4)))
PAR, LIM, AST = rules['parents'], rules['limits'], rules['alien_states']
PTS = json.load(open(ROOT/'data/derived/desmog_points.json')); WIDE = {'fuscus', 'conanti', 'monticola', 'ochrophaeus'}
def region(rule):
    m = LAND.copy()
    if 'boxes' in rule: m &= np.any([(XX >= w) & (XX <= e) & (YY >= s) & (YY <= n) for w, s, e, n in rule['boxes']], axis=0)
    if 'bbox' in rule: w, s, e, n = rule['bbox']; m &= (XX >= w) & (XX <= e) & (YY >= s) & (YY <= n)
    if 'states' in rule: m &= np.isin(ST, rule['states'])
    if 'huc' in rule: m &= np.any([np.char.startswith(HUC, h) for h in rule['huc']], axis=0)
    if 'nothuc' in rule: m &= ~np.any([np.char.startswith(HUC, h) for h in rule['nothuc']], axis=0)
    return m
out, meta = {}, {}
over = {p.stem.replace('_', ' '): p for p in (ROOT/'data/source/ranges').glob('*/*.geojson')}
def build(r):
    n = r['sci']; rule = SP.get(n, {}); g = np.zeros((NY, NX), np.uint8); src = []
    I = inat.get(n); G = gap(SYN.get(n, [n])); V = vou.get(n)
    if n in over:
        _, _, gg, _ = pyogrio.raw.read(str(over[n])); u = shapely.union_all(shapely.make_valid(shapely.from_wkb(gg))); g[shapely.contains_xy(u, XX, YY) & LAND] = 2; src = ['contributed:'+over[n].parent.name]
    elif rule.get('method') == 'none': src = []
    elif rule.get('method') == 'points': g[near(rule['points'], rule['km'])] = 2; src = ['curated points']
    elif rule.get('method') == 'clip':
        R = region(rule); base = gap(rule['gap']); 
        if rule.get('any'): g[R] = 1
        g[R & base] = 2; src = ['GAP (parent), clipped']
        if I is not None: g[I & R] = 2; g[I & ~R & (dist(R) < 40) & (g == 0)] = 1; src.append('iNaturalist')
    elif rule.get('method') == 'inat': g[I] = 2; src = ['iNaturalist']
    elif n.startswith('Desmognathus') and (len(V or ()) >= 4 or len(PTS.get(n, [])) >= 12):
        mus = [q[:2] for q in PTS[n] if q[2] == 'm']; ob = [q[:2] for q in PTS[n] if q[2] == 'i']; P = np.array(list(V or []) + mus + ob, float)
        dk = np.hypot((P[:, None, 0]-P[None, :, 0])*90, (P[:, None, 1]-P[None, :, 1])*111.2); keep = (dk < 60).sum(1) > 2; keep[:len(V or [])] = True   # drop lone outlying observations
        Q = np.unique(P[keep].round(2), axis=0); d = dist(near(Q, 4)); few = len(P) < 100       # sparse sampling: wider buffer
        g[(d < (42 if few else 36)) & LAND] = 1; g[(d < (25 if few else 16)) & LAND] = 2
        if I is not None and n.split()[1] in WIDE: g[I & (d < np.where((YY > 38.5) | (XX < -86.5), 110, 30))] = 2
        if rule.get('union_gap'): g[G] = 2
        src = ['GAP'] * bool(rule.get('union_gap')) + [f'{len(V or [])} Pyron & Beamer voucher localities'] * bool(V) + [f'{len(mus)} museum records'] * bool(mus) + [f'{len(ob)} current-name observations'] * bool(ob)
    elif r.get('alien'):
        G2 = gap(SYN.get(n, [n]), '2') | G
        ok = np.isin(ST, AST[n]) if n in AST else np.zeros_like(LAND)
        if I is not None: g[I & ok] = 2; src.append('iNaturalist')
        if n in rules['alien_core']: g[(g == 2) & ~np.isin(ST, rules['alien_core'][n])] = 1
        if G2.any() and ok.any(): g[G2 & ok & (g == 0)] = 1 if I is not None else 2; src.append('GAP')
    elif I is not None and (n in PAR or n in STALE):      # split lineage: iNaturalist fenced by the pre-split GAP range
        base = gap(PAR.get(n) or SYN.get(n, [n]))
        if base.any(): d = dist(base); g[I & (d < 30)] = 2; src = ['iNaturalist', 'GAP (pre-split fence)']
        else: g[I] = 2; src = ['iNaturalist']
    elif G.any() and I is not None:
        d = dist(G); lim = min(40, 6+.04*G.sum())   # narrow endemics get a tight buffer
        g[G | (I & (d < lim))] = 1; g[G & I] = 2; src = ['GAP', 'iNaturalist']
        if not (G & I).any(): g[G] = 2
    elif G.any(): g[G] = 2; src = ['GAP']
    elif I is not None: g[I] = 2; src = ['iNaturalist']
    if n in LIM and n not in over: g[~region(LIM[n])] = 0
    if not r.get('alien') and n not in over and rule.get('method') not in ('none', 'points'):
        g2 = gap(SYN.get(n, [n]), '2'); g[g2 & (g == 0)] = 3           # native to CONUS, introduced here
    if n not in over:
        a = g.copy()
        for q in REV['add'].get(n, []):
            m = (ST == q); b = REV['box'].get(n, {}).get(q)
            if b: m &= (XX >= b[0]) & (XX <= b[2]) & (YY >= b[1]) & (YY <= b[3])
            new = m & (g == 0); i = new & I if I is not None else np.zeros_like(new); p = new & (G | (gap(PAR[n]) if n in PAR else False))
            if i.any() or p.any(): g[p] = 1; g[i] = 2
            elif b: g[new] = 1
        for q in REV['drop'].get(n, []): g[(ST == q) & (g < 3)] = 0
        for q in REV['exotic'].get(n, []): g[(ST == q) & (g > 0)] = 3
        if not np.array_equal(a > 0, g > 0): src = src + ['NatureServe state list']
    ix = np.flatnonzero(g)
    return n, (ix.astype(np.int32), g.ravel()[ix]), {'src': src, 'note': rule.get('note'), 'cite': rule.get('src'), 'n2': int((g == 2).sum()), 'n1': int((g == 1).sum()), 'n3': int((g == 3).sum())}
import multiprocessing as mp
with mp.get_context('fork').Pool(4) as pool:
    for n, o, m in pool.map(build, ssar, chunksize=12): out[n], meta[n] = o, m
np.savez_compressed(ROOT/'data/raw/ranges.npz', names=np.array(list(out)), off=np.cumsum([0]+[len(a) for a, _ in out.values()]), ix=np.concatenate([a for a, _ in out.values()]), st=np.concatenate([b for _, b in out.values()]))
json.dump(meta, open(ROOT/'data/derived/range_meta.json', 'w'), indent=0)
print('done', round(time.time()-t0), 's; empty native:', [r['sci'] for r in ssar if not r.get('alien') and meta[r['sci']]['n1']+meta[r['sci']]['n2'] == 0])
print('empty alien:', len([1 for r in ssar if r.get('alien') and meta[r['sci']]['n1']+meta[r['sci']]['n2'] == 0]))
print('GAP/iNat disagree badly:', [(n, m['n2'], m['n1']) for n, m in meta.items() if 'GAP' in m['src'] and 'iNaturalist' in m['src'] and m['n1'] > 3*m['n2']])
