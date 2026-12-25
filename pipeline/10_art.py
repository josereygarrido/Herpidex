"""Draw the lino-cut animal silhouettes: spines with a width profile, unioned, then carved with tapering cuts. -> app/src/art.json"""
import numpy as np, shapely, json
from scipy.interpolate import splprep, splev
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union
from shapely import affinity
from grid import ROOT
rng = np.random.default_rng(7)
def spine(p, n=120):
    p = np.array(p, float); k = min(3, len(p)-1); t, _ = splprep(p.T, s=0, k=k); u = np.linspace(0, 1, n); x, y = splev(u, t); dx, dy = splev(u, t, der=1); L = np.hypot(dx, dy)+1e-9; return np.c_[x, y], np.c_[-dy/L, dx/L], u
def limb(p, w, n=120):                               # w: widths evenly spaced along the spine
    c, m, u = spine(p, n); r = np.interp(u, np.linspace(0, 1, len(w)), w)/2
    a = [Point(c[i]).buffer(max(r[i], .05), 12) for i in range(0, n, 2)]
    return unary_union([unary_union([a[i], a[i+1]]).convex_hull for i in range(len(a)-1)])
def cut(p, w=.9): return limb(p, [.05, w, w*.8, .05], 40)
def ribs(p, a, b, k, half, w=.8, bend=0):           # carved bars across a body
    c, m, u = spine(p, 200); o = []
    for t in np.linspace(a, b, k):
        i = int(t*199); h = half(t) if callable(half) else half; d = c[min(i+3, 199)]-c[max(i-3, 0)]; d = d/np.hypot(*d); o.append(cut([c[i]-m[i]*h, c[i]+d*bend, c[i]+m[i]*h], w))
    return unary_union(o)
def dots(p, a, b, k, off, r):
    c, m, u = spine(p, 200); return unary_union([affinity.scale(Point(c[int(t*199)]+m[int(t*199)]*off*(1 if j % 2 else -1)).buffer(r*(.8+.4*rng.random()), 8), 1.15, .9) for j, t in enumerate(np.linspace(a, b, k))])
def foot(x, y, ang, n, L, w=1.1, spread=1.5): return unary_union([limb([(x, y), (x+np.cos(ang+t)*L*.5, y+np.sin(ang+t)*L*.5), (x+np.cos(ang+t)*L, y+np.sin(ang+t)*L)], [w*1.1, w*.8, w], 16) for t in np.linspace(-spread/2, spread/2, n)])
def leg(p, w, ang, n, L, tw=1.1, spread=1.5): return unary_union([limb(p, w, 40), foot(*p[-1], ang, n, L, tw, spread)])
def eyes(pts, r): return unary_union([Point(p).buffer(r, 8) for p in pts])
A = {}
# salamander, S-curve from above
b = [(14, 34), (24, 33), (36, 26), (50, 25), (62, 34), (74, 42), (88, 38), (97, 24), (112, 19)]
sal = unary_union([limb(b, [7, 10.5, 8, 9.5, 10, 8.5, 7, 4.5, .6], 200), leg([(28, 34), (25, 44), (31, 50)], [4, 3, 2.6], 1.2, 4, 5), leg([(31, 27), (29, 17), (22, 13)], [4, 3, 2.6], -2.4, 4, 5), leg([(63, 38), (56, 47), (60, 54)], [4.6, 3.6, 3], 1.1, 5, 5.4), leg([(68, 33), (73, 22), (68, 15)], [4.6, 3.6, 3], -2.1, 5, 5.4)])
A['salamander'] = sal.difference(unary_union([ribs(b, .24, .56, 9, 4.2, .75, .8), dots(b, .66, .9, 6, 1.1, .8), eyes([(16.5, 30.6), (17.6, 36.8)], 1.1), cut([(21, 38), (22, 34), (21, 29)], .7)]))
# frog from above
bod = unary_union([affinity.scale(Point(60, 34).buffer(15, 24), 1, 1.18), Polygon([(47, 26), (52, 11), (60, 5.5), (68, 11), (73, 26)]).buffer(3.2)])
def fl(s): X = lambda x: 60+s*(x-60); q = lambda P: [(X(x), y) for x, y in P]; ang = lambda a: a if s == 1 else np.pi-a; return unary_union([limb(q([(66, 47), (80, 40), (90, 34)]), [10, 10, 6], 40), limb(q([(90, 34), (84, 45), (76, 53)]), [6, 6.4, 3.6], 40), limb(q([(76, 53), (84, 56), (91, 57)]), [3.6, 3.2, 2.6], 40), foot(X(91), 57, ang(.15), 5, 11, 1.2, 1.3), limb(q([(72, 25), (81, 24), (83, 14)]), [6, 5, 3.4], 40), foot(X(83), 14, ang(-1.35), 4, 6.5, 1.3, 1.9)])
A['frog'] = unary_union([bod, fl(1), fl(-1)]).difference(unary_union([cut([(50, 18), (48, 32), (53, 48)], 1.1), cut([(70, 18), (72, 32), (67, 48)], 1.1), eyes([(52.3, 13.6), (67.7, 13.6)], 2.1)]+[affinity.rotate(affinity.scale(Point(x, y).buffer(1.9, 8), 1.2, .9), a) for x, y, a in ((57, 22, 20), (64, 25, -20), (56, 31, 0), (65, 34, 30), (59, 40, 10), (60, 14, 0))]+[cut([(80, 44.5), (84, 41), (89, 39.5)], .9), cut([(40, 44.5), (36, 41), (31, 39.5)], .9), cut([(76, 41), (79, 37), (84, 34)], .9), cut([(44, 41), (41, 37), (36, 34)], .9)])).union(eyes([(52.3, 13.6), (67.7, 13.6)], 1.05))
# box turtle from above
car = affinity.scale(Point(60, 32).buffer(20, 40), 1.3, 1); gr = [cut([(60+26*np.cos(t)*.52, 32+20*np.sin(t)*.52), (60+26*np.cos(t)*.75, 32+20*np.sin(t)*.75), (60+26*np.cos(t)*.99, 32+20*np.sin(t)*.99)], .9) for t in np.linspace(0, 2*np.pi, 13)[:-1]]
hexes = [Polygon([(x-5.4, 32), (x-3.4, 25), (x+3.4, 25), (x+5.4, 32), (x+3.4, 39), (x-3.4, 39)]) for x in (47, 60, 73)]
A['turtle'] = unary_union([car.difference(unary_union([affinity.scale(car, .84, .82).exterior.buffer(.45)]+[h.buffer(.8).difference(h) for h in hexes]+gr+[cut([(x-2.4, 32+d), (x, 32+d*1.4), (x+2.6, 32+d)], .9) for x in (47, 60, 73) for d in (-3, 3)])), limb([(33, 32), (24, 31), (15, 30)], [6, 8.6, 5.4]).difference(eyes([(18.5, 27.6), (18.8, 32.7)], .95)), limb([(86, 33), (92, 35), (97, 39)], [3.5, 2.4, .4])]+[unary_union([limb(q, [8, 7, 6], 30), foot(*q[-1], a, 4, 4.6, 1.5, 1.2)]) for q, a in (([(42, 17), (35, 10), (30, 6)], -2.3), ([(42, 47), (35, 54), (30, 58)], 2.3), ([(78, 17), (84, 10), (89, 7)], -.8), ([(78, 47), (84, 54), (89, 57)], .8))])
# fence lizard
b = [(12, 30), (24, 31), (40, 34), (56, 31), (70, 30), (84, 37), (98, 41), (114, 30)]
liz = unary_union([limb(b, [4.6, 9.6, 8, 11.5, 10, 5.5, 3.4, 2, .4], 200), leg([(33, 36), (31, 46), (22, 49)], [4.4, 3.4, 2.4], 2.7, 5, 6.5, .9), leg([(35, 28), (38, 18), (30, 12)], [4.4, 3.4, 2.4], -2.5, 5, 6.5, .9), leg([(63, 35), (58, 47), (69, 52)], [5.6, 4.4, 2.8], .4, 5, 9, .95), leg([(65, 26), (62, 14), (73, 9)], [5.6, 4.4, 2.8], -.4, 5, 9, .95)])
zig = [cut([np.array(p)+m*-4, np.array(p)+np.array([2.2, 0]), np.array(p)+m*4], 1.1) for p, m in ((( x, y), np.array([0, 1.])) for x, y in ((37, 33.4), (43, 33.6), (49, 32.6), (55, 31.2), (61, 30.4)))]
A['lizard'] = liz.difference(unary_union(zig+[ribs(b, .68, .92, 8, 1.7, .8), eyes([(18.6, 27.8), (18.4, 34)], 1), cut([(27, 27.5), (28.4, 32), (27, 36)], .8)]))
# snake
b = [(12, 20), (22, 18), (32, 27), (40, 43), (54, 47), (62, 33), (60, 18), (73, 10), (85, 20), (84, 36), (92, 49), (106, 45), (113, 34)]
c, m, u = spine(b, 260); sad = []
for t in np.linspace(.12, .93, 19):
    i = int(t*259); h = 3.3*(1-.72*max(0, t-.6)/.4); sad.append(limb([c[i]-m[i]*h*1.3, c[i], c[i]+m[i]*h*1.3], [1.7, .7, 1.7], 20))
A['snake'] = limb(b, [6.4, 5, 7, 8, 8.4, 8.4, 8.2, 8, 7.4, 6.4, 5, 3.4, .5], 260).union(limb([(12, 20), (6, 21), (4, 19)], [.9, .7, .4], 12)).union(limb([(8, 20.8), (5, 23)], [.7, .4], 12)).difference(unary_union(sad+[eyes([(14, 18), (14.6, 22)], .8)]))
# alligator
b = [(6, 32), (22, 32), (40, 32), (58, 33), (76, 31), (92, 37), (114, 32)]
g = unary_union([limb(b, [5.6, 6.4, 9, 13.5, 14, 11, 7, 4, .8], 200)]+[leg(q, [5, 4.4, 3.4], a, 4, 4.6, 1.5, 1.3) for q, a in (([(42, 38), (41, 48), (35, 51)], 2.5), ([(42, 27), (41, 17), (35, 14)], -2.5), ([(66, 38), (69, 49), (63, 54)], 2.5), ([(66, 26), (69, 16), (63, 11)], -2.5))])
A['crocodilian'] = g.difference(unary_union([ribs(b, .34, .93, 17, lambda t: 4.6 if t < .62 else 4.6-9*(t-.62), .95), eyes([(22, 29.4), (22, 34.8)], 1), eyes([(8, 31), (8, 33.2)], .5)]))
def path(g):
    g = shapely.simplify(g, .07); o = ''
    for P in shapely.get_parts(g):
        if P.area < .3: continue
        for R in [P.exterior]+[r for r in P.interiors if Polygon(r).area > .12]:
            q = np.array(R.coords)[:-1]; q = q+rng.normal(0, .06, q.shape); o += 'M'+'L'.join(f'{x:.1f} {y:.1f}' for x, y in q)+'Z'
    return o
if __name__ == '__main__':
    json.dump({k: path(v) for k, v in A.items()}, open(ROOT/'app/src/art.json', 'w'), separators=(',', ':'))
    print({k: len(path(v)) for k, v in A.items()})
    from PIL import Image, ImageDraw
    im = Image.new('RGB', (1500, 560), 'white'); d = ImageDraw.Draw(im)
    for j, (k, g) in enumerate(A.items()):
        ox, oy = (j % 3)*500, (j//3)*280
        for P in shapely.get_parts(g):
            d.polygon([(ox+x*4, oy+y*4) for x, y in P.exterior.coords], fill='#1f4d3a')
            for r in P.interiors: d.polygon([(ox+x*4, oy+y*4) for x, y in r.coords], fill='white')
    im.save('/private/tmp/claude-501/s/680560198584/scratchpad/art.png')
