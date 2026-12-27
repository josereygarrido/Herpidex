"""Pack ranges for the app, export one GeoJSON range map per species, and write the base map lines."""
import numpy as np, json, shapely, os, multiprocessing as mp, pyogrio
from grid import *
OUT = ROOT/'app/public/data'; z = np.load(ROOT/'data/raw/ranges.npz'); nm, off, ix, st = z['names'], z['off'], z['ix'], z['st']; meta = json.load(open(ROOT/'data/derived/range_meta.json'))
def varint(a):
    o = bytearray()
    for v in a:
        v = int(v)
        while v > 127: o.append(v & 127 | 128); v >>= 7
        o.append(v)
    return bytes(o)
def runs(i, s):                                     # -> starts, lengths, status (runs never cross a row)
    if not len(i): return np.zeros((0, 3), int)
    b = np.flatnonzero((np.diff(i) != 1) | (np.diff(s) != 0) | (i[1:] % NX == 0))+1; a = np.r_[0, b]; e = np.r_[b, len(i)]; return np.c_[i[a], e-a, s[a]]
def geo(k):
    i, s = ix[off[k]:off[k+1]], st[off[k]:off[k+1]]; F = []
    for v, lab in ((2, 'published record' if 'dots' in meta[nm[k]]['kind'] else 'published range'), (1, 'published before the species was split'), (5, 'published before the species was split'), (6, 'published before the species was split'), (3, 'introduced here')):
        q = runs(i[s == v], s[s == v])
        if not len(q): continue
        r, c = q[:, 0]//NX, q[:, 0] % NX; u = shapely.set_precision(shapely.union_all(shapely.box(W+c*D, N-(r+1)*D, W+(c+q[:, 1])*D, N-r*D)), 1e-3)
        F.append('{"type":"Feature","properties":%s,"geometry":%s}' % (json.dumps({'species': str(nm[k]), 'status': lab, 'source': meta[nm[k]]['src'], 'map_was_made_for': meta[nm[k]]['old']}), shapely.to_geojson(u).replace(', ', ',')))
    if F: open(ROOT/'data/ranges'/(str(nm[k]).replace(' ', '_')+'.geojson'), 'w').write('{"type":"FeatureCollection","features":['+',\n'.join(F)+']}')
if __name__ == '__main__':
    os.makedirs(ROOT/'data/ranges', exist_ok=True); [p.unlink() for p in (ROOT/'data/ranges').glob('*.geojson')]; buf, idx = bytearray(), {}
    for k, n in enumerate(nm):
        q = runs(ix[off[k]:off[k+1]], st[off[k]:off[k+1]])
        if not len(q): continue
        p = 0; seq = [len(q)]
        for a, l, s in q: seq += [a-p, l*8+s]; p = a+l
        b = varint(seq); idx[str(n)] = len(buf); buf += b
    (OUT/'ranges.bin').write_bytes(buf); json.dump({'w': W, 'n': N, 'd': D, 'nx': NX, 'ny': NY, 'at': idx}, open(OUT/'ranges.json', 'w'), separators=(',', ':')); print('ranges.bin', len(buf)//1024, 'KB', len(idx), 'species')
    with mp.get_context('fork').Pool(4) as p: p.map(geo, range(len(nm)), chunksize=8)
    def lines(g, tol): return [[[round(x, 3), round(y, 3)] for x, y in l.coords] for l in shapely.get_parts(shapely.line_merge(shapely.simplify(g, tol))) if l.geom_type == 'LineString' and l.length > .05]
    m, _, g, v = pyogrio.raw.read('/vsizip/'+str(ROOT/'data/raw/census/cb_2023_us_state_5m.zip')); f = dict(zip(m['fields'], v)); k = [i for i, s in enumerate(f['STUSPS']) if s in CONUS]; G = shapely.make_valid(shapely.from_wkb(g[k])); G = shapely.set_precision(G, 1e-4)
    U = shapely.union_all(G); coast = shapely.boundary(U); inner = shapely.difference(shapely.union_all(shapely.boundary(G)), shapely.buffer(coast, 1e-3)); base = {'coast': lines(coast, .015), 'state': lines(inner, .008)}
    m, _, g, v = pyogrio.raw.read('/vsizip/'+str(ROOT/'data/raw/census/cb_2023_us_county_5m.zip')); f = dict(zip(m['fields'], v)); k = [i for i, s in enumerate(f['STUSPS']) if s in CONUS]; C = shapely.set_precision(shapely.make_valid(shapely.from_wkb(g[k])), 1e-3)
    base['county'] = lines(shapely.difference(shapely.union_all(shapely.boundary(C)), shapely.buffer(shapely.boundary(U), 3e-3)), .012)
    R = []
    for fn in ('ne_10m_rivers_lake_centerlines', 'ne_10m_rivers_north_america'):
        for x in json.load(open(ROOT/f'data/raw/ne/{fn}.geojson'))['features']:
            p = {a.lower(): b for a, b in x['properties'].items()}
            if x['geometry'] and (p.get('scalerank') or 9) <= (9 if 'lake' in fn else 10): R.append(shapely.from_geojson(json.dumps(x['geometry'])))
    base['river'] = lines(shapely.intersection(shapely.union_all(R), U), .012); json.dump(base, open(OUT/'base.json', 'w'), separators=(',', ':')); print({a: len(b) for a, b in base.items()}, os.path.getsize(OUT/'base.json')//1024, 'KB')
