"""Animal silhouettes, traced from real animals. -> app/src/art.json, app/public/icon.svg, Android launcher icon
Outlines are published by their authors on phylopic.org under CC0 or CC BY 4.0 (credits: data/curated/silhouettes/credits.json).
The outline is only scaled to fit, never redrawn."""
import json, sys, numpy as np, shapely, rasterio.features, urllib.request
from PIL import Image
from shapely.geometry import Polygon
from grid import ROOT
SRC = ROOT/'data/curated/silhouettes'; RES = ROOT/'app/android/app/src/main/res/drawable'; UA = {'User-Agent': 'species-guide-builder/1.0 (automated)'}
CR = json.load(open(SRC/'credits.json'))
def outline(p):
    """Smooth vector outline of the picture's opaque part, in pixels."""
    im = Image.open(p).convert('RGBA'); k = max(1, 2400/max(im.size)); im = im.resize((round(im.width*k), round(im.height*k)), Image.LANCZOS)
    a = np.asarray(im.getchannel('A')) > 127; a = np.pad(a, 4)
    g = [shapely.geometry.shape(s) for s, v in rasterio.features.shapes(a.astype('uint8'), mask=a) if v]; mx = max(x.area for x in g)
    return shapely.union_all([x for x in g if x.area > mx*.002]).buffer(2.4).buffer(-4.8).buffer(2.4)          # takes off the pixel stairs only
def fit(g, w, h, pad=.5):
    x0, y0, x1, y1 = g.bounds; k = min((w-2*pad)/(x1-x0), (h-2*pad)/(y1-y0)); return shapely.affinity.affine_transform(g, [k, 0, 0, k, w/2-k*(x0+x1)/2, h/2-k*(y0+y1)/2])
def path(g, tol=.035, nd=2):
    o = ''; g = shapely.simplify(g, tol)
    for P in shapely.get_parts(g):
        for R in [P.exterior]+[r for r in P.interiors if Polygon(r).area > .1]: o += 'M'+'L'.join(f'{x:.{nd}f} {y:.{nd}f}' for x, y in list(R.coords)[:-1])+'Z'
    return o
if __name__ == '__main__':
    import concurrent.futures as cf
    for g, c in CR.items():
        f = SRC/f'{g}.png'
        if not f.exists(): f.write_bytes(urllib.request.urlopen(urllib.request.Request(c['png'], headers=UA), timeout=60).read())
    with cf.ProcessPoolExecutor(4) as ex: O = dict(zip(CR, ex.map(outline, [SRC/f'{g}.png' for g in CR])))
    art = {g: path(fit(s, 120, 64)) for g, s in O.items() if g != 'logo'}; print({g: len(p) for g, p in art.items()})
    json.dump(art, open(ROOT/'app/src/art.json', 'w'), separators=(',', ':'))
    logo = O['logo']; s = fit(logo, 108, 108, 6); ic = path(s, .03); BG, FG = '#1f4d3a', '#ffd257'
    open(ROOT/'app/public/icon.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108"><rect width="108" height="108" rx="22" fill="{BG}"/><path fill="{FG}" d="{ic}"/></svg>')
    a = path(fit(logo, 108, 108, 22), .03); X = '<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108"><path android:fillType="evenOdd" android:fillColor="%s" android:pathData="%s"/></vector>\n'
    for n, c, d in (('foreground', FG, a), ('mono', '#000000', a), ('background', BG, 'M0 0h108v108H0z')): (RES/f'ic_launcher_{n}.xml').write_text(X % (c, d))
