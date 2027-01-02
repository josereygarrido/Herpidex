"""Checks every packed range against the USGS 30 m habitat map of the same species and against its records, and rewrites ranges.bin.
USGS range maps are lists of whole 12-digit watersheds, so an estuary turtle reaches as far inland as its watershed does.
1. Coastal species keep only cells with at least 1 square km of mapped habitat (5 for sea turtles), or an accurate record.
2. Everywhere else a mapped cell more than 10 km from any mapped habitat, and more than 15 km from any record, becomes "possible".
   It stays listed: the habitat maps use 2001 land cover and miss small pools, seeps and burrows.
3. States a paper rules out are cleared (STATES), and parts of an old map that went to another species are no longer listed (OLD). Run once after 09_pack.py; the untouched files are kept in data/raw/before.
Also writes place.bin: where each range is core, edge or cut off from the main range, on a 0.1-degree grid."""
import csv, json, sys, importlib.util as iu
from packs import *
from scipy import ndimage as nd
m = iu.spec_from_file_location('near', ROOT/'pipeline/33_near.py'); NR = iu.module_from_spec(m); m.loader.exec_module(NR)
COAST = {'Caretta caretta', 'Chelonia mydas', 'Eretmochelys imbricata', 'Lepidochelys kempii', 'Lepidochelys olivacea', 'Dermochelys coriacea', 'Malaclemys terrapin', 'Nerodia clarkii', 'Crocodylus acutus'}
STATES = {'Eurycea chamberlaini': ({'NC', 'SC'}, 'Wray, Means and Steppan 2017, page 31')}
# Parts of an older, wider map that now belong to another species: still drawn as the old map, never listed.
OLD = {'Desmognathus planiceps': (lambda: (STN[CO] == 'VA') & np.isin(CNN[CO], ['Roanoke', 'Roanoke city', 'Salem city', 'Martinsville city', 'Danville city', 'Radford city', 'Botetourt', 'Bedford', 'Franklin', 'Floyd', 'Patrick', 'Henry', 'Montgomery', 'Pittsylvania', 'Carroll']),
           'Altig and McDiarmid 2015, page 74: southeastern Blue Ridge to Patrick County, Virginia, and east to the Piedmont; Hutcheson 2026, page 21: from near Roanoke'),
       'Desmognathus conanti': (lambda: STN[CO] != 'TX', 'Pyron and Beamer 2023, page 478: Texas animals are D. catahoula'),
       'Desmognathus aureatus': (lambda: np.isin(BASIN, ['0306', '0307', '0313', '0315']) | (BASIN == '0305') & (STN[CO] == 'SC'), 'Pyron and Beamer 2023, Zootaxa 5270: Gulf and Atlantic drainages, not the Tennessee River'),
       'Desmognathus organi': (lambda: side() > 0, 'Crespi, Browne and Rissler 2010: northeast of the French Broad River'),
       'Desmognathus wrighti': (lambda: side() < 0, 'Crespi, Browne and Rissler 2010: southwest of the French Broad River')}
def side():
    """Above 0 northeast of the French Broad River, below 0 southwest, following the river towns in places.json."""
    T = {(a, b): (y, x) for a, b, y, x, *_ in json.load(open(A/'places.json'))}; L = [T[k] for k in (('Rosman', 'NC'), ('Brevard', 'NC'), ('Asheville', 'NC'), ('Marshall', 'NC'), ('Hot Springs', 'NC'), ('Newport', 'TN'), ('Knoxville', 'TN'))]
    L = [(2*L[0][0]-L[1][0], 2*L[0][1]-L[1][1])] + L; best = np.full((NY, NX), 1e9); z = np.zeros((NY, NX))
    for (y0, x0), (y1, x1) in zip(L, L[1:]):
        k = .82; ax, ay, bx, by = x0*k, y0, x1*k, y1; px, py = XX*k, YY; t = np.clip(((px-ax)*(bx-ax)+(py-ay)*(by-ay))/((bx-ax)**2+(by-ay)**2), 0, 1); d = np.hypot(px-ax-t*(bx-ax), py-ay-t*(by-ay)); q = (by-ay)*(px-ax)-(bx-ax)*(py-ay); w = d < best; best[w] = d[w]; z[w] = np.sign(q[w])
    return z
RULE = json.load(open(ROOT/'data/curated/range_rules.json'))['synonyms']
def cells(n, NB, NJ):
    """Record cells of a species from near.bin, or None where it is packed by county."""
    if n not in NJ['at']: return None
    f = reader(NB, NJ['at'][n]); c = []; q = 0
    for _ in range(f()): q += f(); c.append(q); f()
    return np.array(c)
def runs(g):
    f = g.ravel(); e = np.flatnonzero(np.diff(np.concatenate([[0], f, [0]]))); return [(a, b-a, f[a]) for a, b in zip(e[:-1], e[1:]) if f[a]]
def pack(out, g):
    R = runs(g.astype(int)); varint(out, len(R)); q = 0
    for a, l, s in R: varint(out, int(a-q)); varint(out, int(l) << 3 | int(s)); q = a + l
def main():
    global STN, CO, BASIN, CNN
    K = ROOT/'data/raw/before'; J = json.load(open(K/'ranges.json')); B = (K/'ranges.bin').read_bytes(); S = {s['n']: s for s in json.load(open(A/'species.json'))['sp']}
    NB = (A/'near.bin').read_bytes(); NJ = json.load(open(A/'near.json')); G, U = counties(); STN = np.array([''] + [u[2] for u in U]); CNN = np.array([''] + [u[1].replace(' County', '')for u in U]); CO = np.zeros((NY, NX), np.int16); k = 5
    CO = G[2::k, 2::k][:NY, :NX]; CO = np.pad(CO, ((0, NY-CO.shape[0]), (0, NX-CO.shape[1]))); LAND = nd.maximum_filter(CO, 1) > 0
    h = json.load(open(A/'huc12.json')); hb = (A/'huc12.bin').read_bytes(); BASIN = np.full((NY, NX), '    ')
    for r in range(NY):
        q = reader(hb, h['off'][r*5+2]); m1 = q(); u = x = 0
        for _ in range(m1):
            l = q(); v = q(); u += -(v+1)//2 if v % 2 else v//2
            if u: BASIN[r, max(0, (x+2)//5):(x+l+2)//5] = h['u'][u-1][0][:4]
            x += l
    C = {r['scientific_name']: r['GAP_code'] for r in csv.DictReader(open(sys.argv[1], encoding='latin1')) if r['GAP_code'][0] in 'ar' and r['GAP_code'].endswith('x')}
    out, at, rep, po, pj = bytearray(), {}, {}, bytearray(), {}
    for n, o in sorted(J['at'].items(), key=lambda x: x[1]):
        g = NR.grid_of(B, o).copy(); s = S[n]; own = [n, *RULE.get(n, [])] + (s['r'].get('o') or '').split(', '); hab = np.zeros(NX*NY)
        for c in {C[x] for x in own if x in C}:
            p = ROOT/f'data/raw/gaph/{c}.npz'
            if p.exists(): z = np.load(p); hab[z['i']] += z['km2']
        hab = hab.reshape(NY, NX); rc = cells(n, NB, NJ); rec = np.zeros(NX*NY, bool)
        if rc is not None: rec[rc] = True
        elif n in NJ['co']: rec |= np.isin(CO, [x[0] for x in NJ['co'][n]]).ravel()
        rec = rec.reshape(NY, NX); before = (g > 0).sum(); ch = 0
        if hab.any():
            if n in COAST: bad = (g > 0) & (hab < (5 if S[n]['f'] in ('Cheloniidae', 'Dermochelyidae') else 1)) & (~rec if rc is not None else True); g[bad] = 0; ch = int(bad.sum())
            elif (g == 2).any():
                bad = (g == 2) & (nd.distance_transform_edt(hab < .01) * 5 > 10) & ((nd.distance_transform_edt(~rec) * 5 > 15) if rec.any() else True); g[bad] = 1; ch = int(bad.sum())
        if n in STATES: bad = (g > 0) & ~np.isin(STN[CO], list(STATES[n][0])); g[bad] = 0; ch += int(bad.sum())
        if n in OLD: bad = np.isin(g, (1, 2)) & ~OLD[n][0](); g[bad] = 5; ch += int(bad.sum())
        if ch or hab.any(): rep[n] = [int(before), ch]
        at[n] = len(out); pack(out, g)
        if s['r']['k'] in ('map', 'old') and (g == 2).sum() > 40 and n not in COAST:
            r = (g == 2)[:NY//2*2, :NX//2*2].reshape(NY//2, 2, NX//2, 2).any((1, 3)); land = LAND[:NY//2*2, :NX//2*2].reshape(NY//2, 2, NX//2, 2).any((1, 3))
            y = np.nonzero(r)[0].mean(); kx = 11.13 * np.cos(np.radians(N - y * .1)); sam = (11.1, kx)
            fill = nd.binary_closing(np.pad(r, 2), iterations=1)[2:-2, 2:-2] | r; gap, q = nd.label(~fill & land); size = np.bincount(gap.ravel()); fill |= (gap > 0) & (size[gap] < 12)
            near = nd.distance_transform_edt(~r, sampling=sam) <= 25; lab, q = nd.label(near, np.ones((3, 3))); lab = lab * r; ar = np.bincount(lab.ravel())[1:] * 11.1 * kx
            if ar.sum() < 5000: pj[n] = -1; continue
            dist = nd.distance_transform_edt(~(land & ~fill), sampling=sam); main_ = int(ar.argmax()) + 1; z = np.zeros(r.shape, int)
            for i in range(1, q+1):
                w = lab == i
                if not w.any(): continue
                z[w] = 2 if i != main_ and ar[i-1] < ar.max() / 2 else 0; 
                if z[w][0] == 0: z[w & (dist >= min(40, dist[w].max() / 2))] = 1
                if z[w].max() != 2: z[w & (z == 0)] = 3
            pj[n] = len(po); pack(po, z)
    J['at'] = at; J['note'] = {n: x[1] for n, x in {**STATES, **OLD}.items()}; J['coast'] = sorted(COAST & set(at)); J['odd'] = sorted(n for n, (b, c) in rep.items() if c and n not in COAST and n not in OLD and n not in STATES); (A/'ranges.bin').write_bytes(out); json.dump(J, open(A/'ranges.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    (A/'place.bin').write_bytes(po); json.dump(pj, open(A/'place.json', 'w'), separators=(',', ':')); json.dump(rep, open(ROOT/'data/derived/range_check.json', 'w'), separators=(',', ':'))
    print('checked', len(rep), 'changed', sum(c > 0 for _, c in rep.values()), 'place', len(pj), 'small', sum(v == -1 for v in pj.values()), len(out), len(po)); print(sorted(((c, b, n) for n, (b, c) in rep.items() if c), reverse=True)[:25])
if __name__ == '__main__': main()
