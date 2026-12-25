"""Compact photo manifest with credits, bundled thumbnails and call list. -> app/public/data/photos.json, calls.json, app/public/thumb/"""
import json, io, requests, re, concurrent.futures as cf
from PIL import Image, ImageOps
from grid import ROOT
P = json.load(open(ROOT/'data/raw/photos.json')); EXT = ['jpg', 'jpeg', 'png', 'gif', 'JPG']; OK = json.load(open(ROOT/'data/raw/link_ok.json')); LK = ['cc-by', 'cc-by-nc', 'cc0', 'cc-by-sa', 'cc-by-nc-sa']; cred, ci, out = [], {}, {}
FIRST = json.load(open(ROOT/'data/curated/lead_photos.json')) if (ROOT/'data/curated/lead_photos.json').exists() else {}
TX = json.load(open(ROOT/'data/raw/taxon_photos.json')) if (ROOT/'data/raw/taxon_photos.json').exists() else {}; BAD = set(json.load(open(ROOT/'data/curated/bad_photos.json'))) if (ROOT/'data/curated/bad_photos.json').exists() else set()
def pk(x):
    i, e, l, by, obs = x[:5]; e = OK.get(str(i), e.lower())
    if e not in EXT or l not in LK: return None
    if by not in ci: ci[by] = len(cred); cred.append(by)
    return [i, EXT.index(e), LK.index(l), ci[by], obs]
for n, v in P.items():
    if not v: continue
    tx = TX.get(n, []); ti = {x[0] for x in tx}; v['a'] = [x for x in tx+[x for x in v['a'] if x[0] not in ti] if x[0] not in BAD]
    a = sorted(v['a'], key=lambda x: x[0] != FIRST.get(n)); d = {k: [y for y in map(pk, a if k == 'a' else v[k]) if y] for k in 'alej' if v.get(k)}
    if any(d.values()): out[n] = d
json.dump({'c': cred, 'p': out}, open(ROOT/'app/public/data/photos.json', 'w'), separators=(',', ':'), ensure_ascii=False)
raw = {}
for n, v in P.items():
    for k in 'alej':
        for x in (v or {}).get(k) or []: raw[x[0]] = (x, n)
for v in json.load(open(ROOT/'data/raw/undersides.json')).values():
    for x in v: raw[x[0]] = (x, x[5])
LN = {'cc-by': 'CC BY', 'cc-by-nc': 'CC BY-NC', 'cc0': 'CC0', 'cc-by-sa': 'CC BY-SA', 'cc-by-nc-sa': 'CC BY-NC-SA'}; feat = {}
for g, C in json.load(open(ROOT/'data/curated/feature_photos.json')).items():
    for ch, M in C.items():
        for st, i in M.items():
            if i not in raw or raw[i][0][2] not in LN: print('feature photo missing', g, ch, st, i); continue
            x, n = raw[i]; feat.setdefault(g, {}).setdefault(ch, {})[st] = {'url': f"https://inaturalist-open-data.s3.amazonaws.com/photos/{i}/medium.{OK.get(str(i)) or x[1]}", 'n': n, 'by': x[3], 'lic': LN[x[2]], 'obs': x[4]}
json.dump(feat, open(ROOT/'app/public/data/features.json', 'w'), separators=(',', ':'), ensure_ascii=False)
T = ROOT/'app/public/thumb'; T.mkdir(exist_ok=True); log = ROOT/'data/derived/thumb_ids.json'; have = json.load(open(log)) if log.exists() else {}
S = requests.Session()
def th(n):
    if not out[n].get('a'): return n, None
    i, e = out[n]['a'][0][:2]; f = T/(n.replace(' ', '_')+'.webp')
    if have.get(n) == i and f.exists(): return n, i
    for _ in range(3):
        try:
            r = S.get(f'https://inaturalist-open-data.s3.amazonaws.com/photos/{i}/small.{EXT[e]}', timeout=30)
            if r.ok: ImageOps.fit(Image.open(io.BytesIO(r.content)).convert('RGB'), (148, 148), Image.LANCZOS, centering=(.5, .5)).save(f, 'WEBP', quality=68); return n, i
        except Exception: pass
    return n, None
with cf.ThreadPoolExecutor(8) as ex: have = dict(ex.map(th, out))
json.dump(have, open(log, 'w'))
c = ROOT/'data/raw/calls.json'
if c.exists(): json.dump({k: v for k, v in json.load(open(c)).items() if v}, open(ROOT/'app/public/data/calls.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print('species with photos', len(out), 'photos', sum(len(x) for v in out.values() for x in v.values()), 'thumbs', sum(1 for v in have.values() if v), 'few', [n for n, v in out.items() if len(v.get('a', [])) < 3])
