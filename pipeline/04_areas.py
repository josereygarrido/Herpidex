"""Offline lookup layers for the app: ID rasters (row run-lengths) for EPA level IV ecoregion, county and HUC8,
plus place gazetteer, public PARCAs and base-map lines. -> app/public/data"""
import json, glob, sys, os, io, csv, zipfile, collections, numpy as np, shapely, pyogrio, time, pathlib
import rasterio.features, rasterio.transform, pyproj
from grid import *
OUT = ROOT/'app/public/data'; R = .01; RX, RY = round((E-W)/R), round((N-S)/R); TF = rasterio.transform.from_origin(W, N, R, R)
def varint(a):
    o = bytearray()
    for v in a:
        v = int(v)
        while v > 127: o.append(v & 127 | 128); v >>= 7
        o.append(v)
    return bytes(o)
def write(name, geoms, labels):                    # labels -> 1-based id; file = per row: [nruns, (len, id)*]; row byte offsets in the json
    labs = sorted(set(labels)); no = {l: i+1 for i, l in enumerate(labs)}
    A = rasterio.features.rasterize(((g, no[l]) for g, l in zip(geoms, labels)), out_shape=(RY, RX), transform=TF, fill=0, dtype='uint16')
    buf, off = bytearray(), []
    for row in A:
        off.append(len(buf)); c = np.flatnonzero(np.diff(row))+1; st = np.r_[0, c]; ln = np.diff(np.r_[st, RX]); p = np.empty(2*len(st), int); p[::2] = ln; p[1::2] = row[st]; buf += varint([len(st)])+varint(p)
    (OUT/f'{name}.bin').write_bytes(buf); print(name, len(labs), 'units', len(buf)//1024, 'KB', flush=True); return labs, off
def eco():
    m, _, g, v = pyogrio.raw.read('/vsizip/'+str(ROOT/'data/raw/epa/us_eco_l4.zip')+'/us_eco_l4_no_st.shp'); f = dict(zip(m['fields'], v))
    t = pyproj.Transformer.from_crs(m['crs'], 4326, always_xy=True); G = shapely.transform(shapely.from_wkb(g), lambda x, y: t.transform(x, y), interleaved=False)
    labs, off = write('eco', G, list(f['US_L4CODE'])); info = {c: [n, a, b, d, e, h, i, j] for c, n, a, b, d, e, h, i, j in zip(f['US_L4CODE'], f['US_L4NAME'], f['US_L3CODE'], f['US_L3NAME'], f['NA_L2CODE'], f['NA_L2NAME'], f['NA_L1CODE'], f['NA_L1NAME'], f['NA_L3CODE'])}
    json.dump({'off': off, 'u': [[l]+[str(x) for x in info[l]] for l in labs]}, open(OUT/'eco.json', 'w'), separators=(',', ':'))
def county():
    m, _, g, v = pyogrio.raw.read('/vsizip/'+str(ROOT/'data/raw/census/cb_2023_us_county_5m.zip')); f = dict(zip(m['fields'], v)); k = [i for i, s in enumerate(f['STUSPS']) if s in CONUS]
    G = shapely.from_wkb(g[k]); labs, off = write('county', G, list(f['GEOID'][k])); nm = {f['GEOID'][i]: (f['NAMELSAD'][i], f['STUSPS'][i]) for i in k}
    json.dump({'off': off, 'u': [[l, *nm[l]] for l in labs]}, open(OUT/'county.json', 'w'), separators=(',', ':'))
def huc():
    G, L = [], []
    for fn in glob.glob(str(ROOT/'data/raw/wbd/h12_*.json')):
        for ft in json.load(open(fn))['features']:
            if ft['geometry']: G.append(ft['geometry']); L.append(ft['properties']['huc12'][:8])
    labs, off = write('huc8', G, L); nm = {}
    for fn in glob.glob(str(ROOT/'data/raw/wbd/huc8_names*.json')):
        for x in json.load(open(fn))['features']: nm[x['attributes']['huc8']] = (x['attributes']['name'], x['attributes']['states'])
    print('huc8 without name', [l for l in labs if l not in nm][:5]); json.dump({'off': off, 'u': [[l, *nm.get(l, ('', ''))] for l in labs]}, open(OUT/'huc8.json', 'w'), separators=(',', ':'))
def misc():
    z = zipfile.ZipFile(ROOT/'data/raw/census/2023_Gaz_place_national.zip'); rows = csv.reader(io.TextIOWrapper(z.open(z.namelist()[0]), 'utf-8'), delimiter='\t'); h = [x.strip() for x in next(rows)]
    P = []
    for r in rows:
        d = dict(zip(h, [x.strip() for x in r]))
        if d['USPS'] in CONUS: P.append([d['NAME'].removesuffix(' CDP').removesuffix(' city').removesuffix(' town').removesuffix(' village').removesuffix(' borough'), d['USPS'], round(float(d['INTPTLAT']), 3), round(float(d['INTPTLONG']), 3), int(float(d['ALAND_SQMI'])*10)])
    P.sort(key=lambda p: -p[4]); json.dump(P, open(OUT/'places.json', 'w'), separators=(',', ':')); print('places', len(P))
    f = json.load(open(os.path.expanduser('~/Desktop/ARC_PORTFOLIO_DEPLOY/public/allparcas.geojson')))['features']; o = []
    for x in f:                                    # PUBLIC PARCAs only; name, state and area only
        p = x['properties']
        if p.get('protected') != 'No' or p['state'] == 'Alaska': continue
        g = shapely.make_valid(shapely.from_geojson(json.dumps(x['geometry']))).simplify(.002)
        polys = [q for q in shapely.get_parts(g) if q.geom_type in ('Polygon', 'MultiPolygon')]; polys = [r for q in polys for r in shapely.get_parts(q)]
        o.append({'n': p['parca'].strip(), 's': p['state'], 'a': p['area_sqmi'], 'g': [[[ [round(a, 4), round(b, 4)] for a, b in ring.coords] for ring in [q.exterior, *q.interiors]] for q in polys]})
    json.dump(o, open(OUT/'parcas.json', 'w'), separators=(',', ':')); print('public PARCAs', len(o), os.path.getsize(OUT/'parcas.json')//1024, 'KB')
if __name__ == '__main__': t = time.time(); globals()[sys.argv[1]](); print(sys.argv[1], round(time.time()-t), 's')
