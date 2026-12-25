"""Fetch generalised CONUS HUC12 polygons (USGS WBD) used to draw GAP ranges."""
import requests, json, pathlib, concurrent.futures as cf
OUT = pathlib.Path(__file__).resolve().parents[1]/'data/raw/wbd'
U = 'https://hydro.nationalmap.gov/arcgis/rest/services/wbd/MapServer/6/query'
def get(h2, off):
    f = OUT/f'h12_{h2}_{off}.json'
    if f.exists(): return json.loads(f.read_text())['n']
    p = dict(where=f"huc12 LIKE '{h2}%'", outFields='huc12,name', outSR=4326, f='geojson', geometryPrecision=4,
             maxAllowableOffset=0.006, resultOffset=off, resultRecordCount=1000, orderByFields='huc12')
    for i in range(4):
        try:
            j = requests.get(U, params=p, timeout=90).json(); fs = j['features']; break
        except Exception as e: err = e
    else: print('FAIL', h2, off, err); return 0
    f.write_text(json.dumps({'n': len(fs), 'features': fs})); return len(fs)
def region(h2):
    off = 0; tot = 0
    while (n := get(h2, off)): tot += n; off += n
    return h2, tot
with cf.ThreadPoolExecutor(6) as ex:
    for r in ex.map(region, [f'{i:02d}' for i in range(1, 19)]): print(*r, flush=True)
