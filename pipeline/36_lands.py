"""Public and protected lands for the Place tab. -> app/public/data/lands.json, lands.bin
Needs 3 GeoParquet files in data/raw/lands/, copies of public domain data kept by the Boettiger Lab on source.coop:
combined.parquet (USGS PAD-US 4.1), rd.parquet (Forest Service ranger districts, 2025), own.parquet (Forest Service surface ownership).
Each unit becomes the 0.01-degree cells it touches, so a distance is good to about half a mile. National forests are the land the
Forest Service owns, split by ranger district. Left out: conservation easements (private land, except wildlife management areas open to
the public), tribal land, marine areas, proclaimed boundaries (except military land), privately owned tracts, sites closed to the public, mitigation and buyout parcels, unnamed local sites, local and trust sites under 10 acres and city sites under 40."""
import json, re, sys, collections, concurrent.futures as cf, numpy as np, pyarrow.parquet as pq, shapely, pyproj
from rasterio import features, transform
from packs import A, ROOT, varint
RAW = ROOT/'data/raw/lands'; RES, TOP, LEFT, NR, NC = .01, 49.5, -124.9, 2510, 5810
GROUPS = ['National forests, by ranger district', 'National parks', 'National wildlife refuges', 'Bureau of Land Management', 'Other federal land', 'State wildlife areas', 'State parks', 'State forests and other state land', 'County and regional land', 'City and town land', 'Land trusts and nonprofits', 'Military land, permission needed']
OK48 = set('AL AZ AR CA CO CT DE DC FL GA ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split())
WMA = re.compile(r'wildlife management|\bWMA\b|wildlife area|game land|public hunting|wildlife refuge', re.I); NONAME = re.compile(r'^\W*$|^(unnamed|unknown|none|n/?a|not available|no name|null|tax parcel|parcel|open space|town land|city land|county land)\b', re.I)
CLUTTER = re.compile(r'hazard mitigation|buyout|buy.?out|farm service agency|land and water fund|regional office|district office|right.of.way|airport|industrial|landfill|golf|cemeter|\bschool|elementary|sewer|sewage|waste ?water|treatment plant|prison|correction|parking|hydro.?elec|tax (parcel|lot)|\bestate\b|[ -]owned|\btracts?\b.*\bdonation|stadium|ball ?field|baseball|softball|swimming|aquatic cent|community cent|recreation cent|office|armory|homeowners|\bhoa\b|mitigation|acquisition', re.I); CODE = re.compile(r'^[\W\d]*([A-Z]{0,3}[\W\d]+)*$'); PLAIN = re.compile(r'^(park|city park|county park|community park|neighborhood park|refuge|preserve|conservation area|greenspace|green space|greenway|trail|playground|natural area|nature preserve|field|forest|woods|flap)$', re.I)
COLS = ['_cng_fid', 'Category', 'Own_Type', 'Own_Name', 'Mang_Type', 'Mang_Name', 'Loc_Mang', 'Des_Tp', 'Loc_Ds', 'Unit_Nm', 'Loc_Nm', 'State_Nm', 'GIS_Acres', 'Pub_Access']
def group(r):
    t, m, d, n = r['Mang_Type'], r['Mang_Name'], r['Des_Tp'], r['Unit_Nm'] or ''
    if m in ('UNK', 'JNT', 'OTHS', 'UNKL') and r['Own_Type'] not in (None, 'UNK', 'JNT'): t, m = r['Own_Type'], r['Own_Name'] if m != 'OTHS' else m
    if t == 'TRIB' or d == 'TRIBL' or m == 'USFS': return None
    if t == 'FED': return {'NPS': 1, 'FWS': 2, 'BLM': 3}.get(m, 4) if m not in ('DOD', 'OTHF') else None
    if t == 'STAT' or t in ('UNK', 'JNT', None) and d in ('SCA', 'SP', 'SRMA', 'SREC', 'SHCA', 'SW'):
        if m == 'SFW' or d in ('SCA', 'SW') and m in ('UNK', 'JNT') or WMA.search(n): return 5
        return 6 if m == 'SPR' or d in ('SP', 'SREC') else 7
    if t == 'DIST' or m in ('CNTY', 'REG', 'RWD'): return 8
    if t == 'LOC' or d in ('LP', 'LREC', 'LCA', 'LRMA', 'LOTH', 'LHCA', 'LTHCA'): return 9
    if t == 'NGO' or t in ('UNK', 'JNT', None) and d == 'PCON': return 10  # privately owned tracts are left out, since many carry a person's name
    return None
def want(r):
    c, d, n, a = r['Category'], r['Des_Tp'], (r['Unit_Nm'] or '').strip(), r['GIS_Acres'] or 0
    if r['State_Nm'] not in OK48: return None
    n = re.sub(r'^(state) lands? [\d-]+$', r'\1 land', n, flags=re.I)
    if c == 'Easement':
        if not (WMA.search(n) and r['Pub_Access'] in ('OA', 'RA') and r['Mang_Type'] == 'STAT'): return None
    elif c == 'Designation':
        if d not in ('SCA', 'NWR', 'NCA', 'NM', 'REC', 'SREC', 'PCON'): return None
    elif c == 'Proclamation':
        return (11, n, r['State_Nm'], 'XA', a) if d == 'MIL' and a >= 500 and len(n) > 3 and not CLUTTER.search(n) else None
    elif c not in ('Fee', 'Other'): return None
    g = group(r)
    if g is None or g in (8, 10) and a < 10 or g == 9 and a < 40: return None
    if g in (4, 8, 9, 10) and (r['Pub_Access'] == 'XA' or CLUTTER.search(n) or PLAIN.match(n)) or g in (2, 5, 6, 7) and CLUTTER.search(n): return None
    if NONAME.match(n) or len(n) < 3 or CODE.match(n):
        if g in (8, 9, 10): return None
        n = (r['Loc_Ds'] or '').strip()
        if NONAME.match(n) or len(n) < 4 or CODE.match(n): n = {3: 'BLM land', 7: 'State land', 5: 'State wildlife land', 6: 'State park land'}.get(g)
        if not n: return None
    if g == 3 and n.lower().endswith('office'): n = f'BLM land, {n}'
    return g, re.sub(r'\s+', ' ', n), r['State_Nm'], r['Pub_Access'] or 'UK', a
def cells(g):
    """Cells a shape touches."""
    x0, y0, x1, y1 = g.bounds; c0, c1, r0, r1 = int((x0-LEFT)/RES), int((x1-LEFT)/RES), int((TOP-y1)/RES), int((TOP-y0)/RES)
    if x1 < LEFT or y0 > TOP or c0 >= NC or r0 >= NR: return np.empty(0, np.int64)
    c0, r0 = max(0, c0), max(0, r0); c1, r1 = min(NC-1, c1), min(NR-1, r1)
    if c0 == c1 and r0 == r1: return np.array([r0*NC+c0])
    m = features.rasterize([g], out_shape=(r1-r0+1, c1-c0+1), transform=transform.from_origin(LEFT+c0*RES, TOP-r0*RES, RES, RES), all_touched=True, dtype='uint8'); i, j = np.nonzero(m); return (i+r0)*NC+j+c0
def crs(f, col):
    c = json.loads(pq.read_schema(f).metadata[b'geo'])['columns'][col].get('crs'); return pyproj.CRS.from_json_dict(c) if c else pyproj.CRS.from_epsg(4326)
def shapes(f, col, i, T):
    G = shapely.from_wkb(pq.ParquetFile(f).read_row_group(i, columns=[col])[col].to_numpy(zero_copy_only=False))
    return shapely.transform(G, lambda p: np.column_stack(T.transform(p[:, 0], p[:, 1]))) if T else G
def tr(f, col): c = crs(f, col); return None if c.is_geographic else pyproj.Transformer.from_crs(c, 4326, always_xy=True)
def part(i):
    f = RAW/'combined.parquet'; R = pq.ParquetFile(f).read_row_group(i, columns=COLS).to_pylist(); W = [want(r) for r in R]
    if not any(W): return []
    G = shapes(f, 'SHAPE', i, tr(f, 'SHAPE')); return [(w, cells(g)) for w, g in zip(W, G) if w and g is not None and not g.is_empty]
def forest():
    """Ranger districts, each kept to the cells where the Forest Service owns land."""
    f = RAW/'own.parquet'; T = tr(f, 'geom'); own = np.zeros(NR*NC, bool); P = pq.ParquetFile(f)
    for i in range(P.num_row_groups):
        k = P.read_row_group(i, columns=['OWNERCLASS'])['OWNERCLASS'].to_pylist()
        for o, g in zip(k, shapes(f, 'geom', i, T)):
            if o and 'FOREST SERVICE' in o.upper() and g is not None and not g.is_empty: own[cells(g)] = True
    f = RAW/'rd.parquet'; T = tr(f, 'geom'); P = pq.ParquetFile(f); out = []
    for i in range(P.num_row_groups):
        for r, g in zip(P.read_row_group(i, columns=['FORESTNAME', 'DISTRICTNA']).to_pylist(), shapes(f, 'geom', i, T)):
            c = cells(g); c = c[own[c]]
            if len(c): out.append(((0, f"{r['DISTRICTNA']}, {r['FORESTNAME']}", '', 'OA', 0), c))
    return out
def main():
    U = {}; n = pq.ParquetFile(RAW/'combined.parquet').num_row_groups
    with cf.ProcessPoolExecutor(4) as ex:
        fo = ex.submit(forest)
        for k, L in enumerate(ex.map(part, range(n))):
            for (g, nm, st, ac, a), c in L: u = U.setdefault((g, re.sub(r'\W+', ' ', nm.lower()).strip(), '' if g < 5 else st), [collections.Counter(), collections.Counter(), []]); u[0][nm] += 1; u[1][ac] += a + 1; u[2].append(c)
            if k % 40 == 0: print(k, n, len(U), flush=True)
        for (g, nm, st, ac, a), c in fo.result(): u = U.setdefault((g, nm.lower(), ''), [collections.Counter(), collections.Counter(), []]); u[0][nm] += 1; u[1][ac] += 1; u[2].append(c)
    out, J = bytearray(), []
    for (g, k, st), (N, AC, C) in sorted(U.items(), key=lambda x: x[0]):
        c = np.unique(np.concatenate(C))
        if not len(c): continue
        b = np.flatnonzero(np.diff(c, prepend=-9) != 1); e = np.append(b[1:], len(c)); varint(out, len(b)); last = 0
        for s, t in zip(b, e): varint(out, int(c[s])-last); varint(out, int(t-s)); last = int(c[s])
        J.append([N.most_common(1)[0][0], g, 'OA RA XA UK'.split().index(AC.most_common(1)[0][0])])
    (A/'lands.bin').write_bytes(out); json.dump({'g': GROUPS, 'nc': NC, 'u': J}, open(A/'lands.json', 'w'), separators=(',', ':'), ensure_ascii=False)
    print(len(J), len(out), (A/'lands.json').stat().st_size, collections.Counter(GROUPS[x[1]] for x in J), collections.Counter(x[2] for x in J))
if __name__ == '__main__': main()
