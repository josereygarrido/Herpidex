"""USGS Gap Analysis Project habitat maps (30 m, 2001 land cover): for each species the share of every 0.05-degree cell mapped as
suitable, and the land cover types its model uses. Needs the series list `ScienceBaseHabMapCSV`. -> data/raw/gaph/<code>.npz, models.json"""
import csv, json, shutil, sys, time, os, io, zipfile, urllib.request, concurrent.futures as cf, numpy as np
from grid import *
from polite import UA
import rasterio, pyproj, tempfile
O = ROOT/'data/raw/gaph'; O.mkdir(parents=True, exist_ok=True)
def fetch(u, t=300):
    for i in range(7):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t) as r: return r.read()
        except Exception as e: err = e; time.sleep(4 * 2 ** i)
    raise LookupError(f'{u}: {err}')
def save(u, p):
    for i in range(7):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=300) as r, open(p, 'wb') as f: shutil.copyfileobj(r, f, 1 << 20); n = r.headers.get('Content-Length')
            if n and os.path.getsize(p) != int(n): raise OSError('cut short')
            return
        except Exception as e: err = e; time.sleep(4 * 2 ** i)
    raise LookupError(f'{u}: {err}')
def one(r):
    c = r['GAP_code']; P = O/f'{c}.npz'; M = O/f'{c}.json'
    if P.exists() and M.exists(): return 'had'
    d = json.loads(fetch(r['ScienceBase_url'] + '?format=json', 120)); F = {f['name']: f for f in d['files']}
    m = next(f for n, f in F.items() if 'HabModel' in n); z = next(f for n, f in F.items() if n.endswith('.zip')); M.write_bytes(fetch(m['url']))
    with tempfile.TemporaryDirectory(dir='/tmp') as t:
        p = f'{t}/a.zip'; save(z['url'], p); tif = next(n for n in zipfile.ZipFile(p).namelist() if n.lower().endswith('.tif'))
        zipfile.ZipFile(p).extract(tif, t); hit = np.zeros(NX*NY, np.int64); tot = None
        with rasterio.open(f'{t}/{tif}') as s:
            T = pyproj.Transformer.from_crs(s.crs, 4326, always_xy=True); nd = s.nodata; vals = {}
            for _, w in s.block_windows(1) if s.block_shapes[0][0] > 64 else ((0, rasterio.windows.Window(0, y, s.width, min(512, s.height-y))) for y in range(0, s.height, 512)):
                a = s.read(1, window=w); k = (a > 0) & (a != nd) if nd is not None else a > 0
                if not k.any(): continue
                for v, n in zip(*np.unique(a[k], return_counts=True)): vals[int(v)] = vals.get(int(v), 0) + int(n)
                y, x = np.nonzero(k[::2, ::2]); y *= 2; x *= 2; X, Y = rasterio.transform.xy(s.window_transform(w), y, x); lo, la = T.transform(np.asarray(X), np.asarray(Y))
                i, j = ((N-la)/D).astype(int), ((lo-W)/D).astype(int); q = (i >= 0) & (i < NY) & (j >= 0) & (j < NX); hit += np.bincount(i[q]*NX+j[q], minlength=NX*NY)
            px = abs(s.transform.a * s.transform.e)
    i = np.flatnonzero(hit); np.savez_compressed(str(P)+'.tmp.npz', i=i.astype(np.int32), km2=(hit[i]*4*px/1e6).astype(np.float32), vals=json.dumps(vals)); os.replace(str(P)+'.tmp.npz', P); return f'{len(i)} cells {vals}'
if __name__ == '__main__':
    R = [r for r in csv.DictReader(open(sys.argv[1], encoding='latin1')) if r['GAP_code'][0] in 'ar' and r['GAP_code'].endswith('x')]; want = set(sys.argv[2:]); R = [r for r in R if not want or r['GAP_code'] in want]; t0 = time.time()
    with cf.ProcessPoolExecutor(10, max_tasks_per_child=4) as ex:
        F = {ex.submit(one, r): r for r in R}
        for n, f in enumerate(cf.as_completed(F)):
            try: m = f.result()
            except Exception as e: m = 'FAILED ' + repr(e)[:150]
            if n < 6 or n % 20 == 0 or 'FAIL' in m: print(n, F[f]['GAP_code'], F[f]['scientific_name'], m, round(time.time()-t0), flush=True)
