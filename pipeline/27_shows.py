"""Which bundled photo of a species shows which feature, checked one by one by eye. data/curated/shows.json {species: {feature: {answer: photo id}}} -> app/public/data/shows.json, app/public/show/
Also applies bad_photos.json and lead_photos.json to the packed photo list, so a change there does not need the raw downloads."""
import json, sys, io, concurrent.futures as cf, urllib.request
from pathlib import Path
from PIL import Image, ImageOps
from focus import cut
ROOT = Path(__file__).resolve().parents[1]; D = ROOT/'app/public/data'; C = ROOT/'data/curated'; EXT = ['jpg', 'jpeg', 'png', 'gif', 'JPG']; LOOK = {'build', 'dors', 'dcol', 'patt', 'coll', 'shell', 'dome'}
CACHE = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT/'data/raw/med'; CACHE.mkdir(parents=True, exist_ok=True)
P = json.load(open(D/'photos.json')); BAD = set(json.load(open(C/'bad_photos.json'))); FIRST = json.load(open(C/'lead_photos.json')); SHOW = json.load(open(C/'shows.json')); SP = {s['n']: s for s in json.load(open(D/'species.json'))['sp']}
def med(i, e):
    f = CACHE/f'{i}.jpg'
    if not f.exists():
        with urllib.request.urlopen(f'https://inaturalist-open-data.s3.amazonaws.com/photos/{i}/medium.{e}', timeout=40) as r: f.write_bytes(r.read())
    return ImageOps.exif_transpose(Image.open(f)).convert('RGB')
for n, v in P['p'].items():
    if not v.get('a'): continue
    was = v['a'][0][0]; v['a'] = sorted([x for x in v['a'] if x[0] not in BAD], key=lambda x: x[0] != FIRST.get(n)); x = v['a'][0]
    if x[0] != was: cut(med(x[0], EXT[x[1]]), None, 1, 1.06, .3).resize((168, 168), Image.LANCZOS).save(ROOT/f"app/public/thumb/{n.replace(' ', '_')}.webp", 'WEBP', quality=70); print('new lead', n, x[0])
json.dump(P, open(D/'photos.json', 'w'), separators=(',', ':'), ensure_ascii=False)
out, want, drop = {}, {}, []
for n, F in SHOW.items():
    a = {x[0]: x for x in P['p'][n]['a']}; lead = P['p'][n]['a'][0][0]
    for ch, M in F.items():
        for st, i in M.items():
            if i not in a or st not in SP[n]['t'].get(ch, []): drop.append((n, ch, st, i)); continue
            out.setdefault(n, {}).setdefault(ch, {})[st] = i
            if ch not in LOOK or i != lead: want[i] = EXT[a[i][1]]
O = ROOT/'app/public/show'; O.mkdir(exist_ok=True)
def one(i):
    f = O/f'{i}.webp'
    if not f.exists(): im = med(i, want[i]); im.thumbnail((240, 240), Image.LANCZOS); im.save(f, 'WEBP', quality=48, method=6)
with cf.ThreadPoolExecutor(8) as ex: list(ex.map(one, want))
for f in O.glob('*.webp'):
    if int(f.stem) not in want: f.unlink()
json.dump(out, open(D/'shows.json', 'w'), separators=(',', ':'))
print('species', len(out), 'pairs', sum(len(m) for F in out.values() for m in F.values()), 'photos', len(want), 'no longer fit', drop)
