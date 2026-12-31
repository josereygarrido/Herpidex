"""Compact photo manifest with credits, bundled thumbnails and call list. -> app/public/data/photos.json, calls.json, app/public/thumb/"""
import json, io, requests, re, concurrent.futures as cf
from PIL import Image, ImageOps
from grid import ROOT
from focus import boxes, cut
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
for v in json.load(open(ROOT/'data/raw/undersides_v1.json')).values():
    for x in v: raw[x[0]] = (x, x[5])
for n, v in json.load(open(ROOT/'data/raw/undersides.json')).items():
    for x in v:
        if x[0] not in raw or not raw[x[0]][0][4]: raw[x[0]] = (x, n)
for v in json.load(open(ROOT/'data/raw/parts.json')).values():
    for x in v: raw.setdefault(x[0], (x, x[7]))
for i, (e, l, by, obs, n) in json.load(open(ROOT/'data/curated/extra_photos.json')).items(): raw[int(i)] = ([int(i), e, l, by, obs], n)
LN = {'cc-by': 'CC BY', 'cc-by-nc': 'CC BY-NC', 'cc0': 'CC0', 'cc-by-sa': 'CC BY-SA', 'cc-by-nc-sa': 'CC BY-NC-SA'}; feat = {}
S = requests.Session(); MED = ROOT/'data/raw/med'; MED.mkdir(exist_ok=True); FD = ROOT/'app/public/feat'; FD.mkdir(exist_ok=True)
def med(i, e):
    f = MED/f'{i}.jpg'
    for _ in range(3):
        if f.exists(): return f
        try:
            r = S.get(f'https://inaturalist-open-data.s3.amazonaws.com/photos/{i}/medium.{e}', timeout=30)
            if r.ok: f.write_bytes(r.content)
        except Exception: pass
    return f if f.exists() else None
# A curated entry is a photo id, or [id, x, y, width]: the middle and width of the feature itself, as fractions of the photo.
F = [(g, ch, st, *(v if isinstance(v, list) else [v])) for g, C in json.load(open(ROOT/'data/curated/feature_photos.json')).items() for ch, M in C.items() for st, v in M.items()]
F = [x for x in F if (x[3] in raw and raw[x[3]][0][2] in LN) or print('feature photo missing', x)]; ext = {i: OK.get(str(i)) or raw[i][0][1] for i in {x[3] for x in F}}
with cf.ThreadPoolExecutor(8) as ex: got = dict(zip(ext, ex.map(lambda i: med(i, ext[i]), ext)))
box = boxes({i: p for i, p in got.items() if p}); used = set()
for g, ch, st, i, *spot in F:
    if not got[i]: print('no file', g, ch, st, i); continue
    x, n = raw[i]; im = ImageOps.exif_transpose(Image.open(got[i])).convert('RGB'); b = box.get(str(i)); name = str(i)
    if spot: cx, cy, w = spot; h = w*im.width/im.height*.75; b = [cx-w/2, cy-h/2, w, h]; name += f'-{int(cx*100)}-{int(cy*100)}-{int(w*100)}'
    f = FD/f'{name}.webp'; used.add(f.name)
    if not f.exists(): cut(im, b, 4/3, *((1, .1) if spot else ())).resize((480, 360), Image.LANCZOS).save(f, 'WEBP', quality=72)
    b = b or [0, 0, 1, 1]; feat.setdefault(g, {}).setdefault(ch, {})[st] = {'f': f'feat/{f.name}', 'url': f"https://inaturalist-open-data.s3.amazonaws.com/photos/{i}/large.{ext[i]}", 'at': [round(b[0]+b[2]/2, 2), round(b[1]+b[3]/2, 2)], 'w': round(b[2], 2), 'n': n, 'by': x[3], 'lic': LN[x[2]], 'obs': x[4]}
for f in FD.glob('*.webp'):
    if f.name not in used: f.unlink()
json.dump(feat, open(ROOT/'app/public/data/features.json', 'w'), separators=(',', ':'), ensure_ascii=False)
# One belly, vent or plastron photo per species, picked by eye: [photo id, answer it shows (null when it shows the species' usual one), optional middle x, middle y, width].
UD = ROOT/'app/public/under'; UD.mkdir(exist_ok=True); PK = {n: v for n, v in json.load(open(ROOT/'data/curated/under_photos.json')).items() if (v[0] in raw and raw[v[0]][0][2] in LN and raw[v[0]][1] == n) or print('belly photo missing', n, v)}
E2 = {v[0]: OK.get(str(v[0])) or raw[v[0]][0][1] for v in PK.values()}; und, used = {}, set()
with cf.ThreadPoolExecutor(8) as ex: got = dict(zip(E2, ex.map(lambda i: med(i, E2[i]), E2)))
box = boxes({i: p for i, p in got.items() if p})
for n, (i, st, *spot) in PK.items():
    if not got[i]: print('no file', n, i); continue
    x = raw[i][0]; im = ImageOps.exif_transpose(Image.open(got[i])).convert('RGB'); b = box.get(str(i)); name = str(i)
    if spot: cx, cy, w = spot; h = w*im.width/im.height*.75; b = [cx-w/2, cy-h/2, w, h]; name += f'-{int(cx*100)}-{int(cy*100)}-{int(w*100)}'
    f = UD/f'{name}.webp'; used.add(f.name)
    if not f.exists(): cut(im, b, 4/3, *((1, .1) if spot else (1.08, .3))).resize((400, 300), Image.LANCZOS).save(f, 'WEBP', quality=70)
    und[n] = {'f': f'under/{f.name}', 'url': f'https://inaturalist-open-data.s3.amazonaws.com/photos/{i}/large.{E2[i]}', 'by': x[3], 'lic': LN[x[2]], 'obs': x[4], 'id': i, **({'st': st} if st else {})}
for f in UD.glob('*.webp'):
    if f.name not in used: f.unlink()
json.dump(und, open(ROOT/'app/public/data/under.json', 'w'), separators=(',', ':'), ensure_ascii=False)
T = ROOT/'app/public/thumb'; T.mkdir(exist_ok=True); log = ROOT/'data/derived/thumb_ids.json'; have = json.load(open(log)) if log.exists() else {}
lead = {n: v['a'][0][:2] for n, v in out.items() if v.get('a')}
with cf.ThreadPoolExecutor(8) as ex: got = dict(zip(lead, ex.map(lambda x: med(x[0], EXT[x[1]]), lead.values())))
box = boxes({lead[n][0]: p for n, p in got.items() if p})
for n, p in got.items():
    f, i = T/(n.replace(' ', '_')+'.webp'), lead[n][0]
    if p and not (have.get(n) == [i, 2] and f.exists()): cut(ImageOps.exif_transpose(Image.open(p)).convert('RGB'), box.get(str(i)), 1, 1.06, .3).resize((168, 168), Image.LANCZOS).save(f, 'WEBP', quality=70); have[n] = [i, 2]
json.dump(have, open(log, 'w'))
c = ROOT/'data/raw/calls.json'
if c.exists(): json.dump({k: v for k, v in {**json.load(open(c)), **json.load(open(ROOT/'data/curated/calls_extra.json'))['calls']}.items() if v}, open(ROOT/'app/public/data/calls.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print('species with photos', len(out), 'photos', sum(len(x) for v in out.values() for x in v.values()), 'thumbs', sum(1 for v in have.values() if v), 'few', [n for n, v in out.items() if len(v.get('a', [])) < 3])
