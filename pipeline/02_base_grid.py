"""Assign each grid cell a state and a HUC12 -> data/raw/base_grid.npz"""
import json, glob, numpy as np, shapely, pyogrio, time
from grid import *
t = time.time()
pts = shapely.points(XX.ravel(), YY.ravel())
def assign(geoms, labels, dtype):
    tree = shapely.STRtree(geoms); out = np.full(pts.size, '', dtype=dtype)
    p, g = tree.query(pts, predicate='within'); out[p] = np.asarray(labels, dtype=dtype)[g]; return out
m, _, g, v = pyogrio.raw.read('/vsizip/'+str(ROOT/'data/raw/census/cb_2023_us_state_5m.zip')); f = dict(zip(m['fields'], v))
k = [i for i, s in enumerate(f['STUSPS']) if s in CONUS]
sg = shapely.make_valid(shapely.from_wkb(g[k])); st = assign(sg, f['STUSPS'][k], 'U2')
# keep coastal cells: any cell box touching land takes that state
boxes = shapely.box(XX.ravel()-D/2, YY.ravel()-D/2, XX.ravel()+D/2, YY.ravel()+D/2)
b, gi = shapely.STRtree(sg).query(boxes, predicate='intersects')
need = st[b] == ''; st[b[need]] = f['STUSPS'][k][gi[need]]
ids, gs = [], []
for fn in sorted(glob.glob(str(ROOT/'data/raw/wbd/h12_*.json'))):
    for ft in json.load(open(fn))['features']:
        if ft['geometry']: ids.append(ft['properties']['huc12']); gs.append(json.dumps(ft['geometry']))
gs = shapely.make_valid(shapely.from_geojson(gs))
h = assign(gs, ids, 'U12')
miss = np.where((h == '') & (st != ''))[0]
if miss.size:
    near = shapely.STRtree(gs).nearest(pts[miss]); h[miss] = np.asarray(ids)[near]
h[st == ''] = ''
np.savez_compressed(ROOT/'data/raw/base_grid.npz', state=st.reshape(NY, NX), huc=h.reshape(NY, NX))
print(NX, NY, 'land cells', (st != '').sum(), 'filled', miss.size, 'huc12s', len(ids), round(time.time()-t), 's')
