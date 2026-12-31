"""Dated records used to tell where a species has a population. Run once per source:
  nas      USGS Nonindigenous Aquatic Species database: status (established, collected, ...), county, place and the publication
  gbif     museum specimens and observations in GBIF, as counts per 0.09-degree square and year (no single coordinates are kept)"""
import json, re, sys, time, os, urllib.request, urllib.error, concurrent.futures as cf
from polite import get, q, UA
from grid import ROOT
from names import OLD
S = json.load(open(ROOT/'data/derived/ssar_names.json')); R = json.load(open(ROOT/'data/curated/range_rules.json')); NAMES = {r['sci'] for r in S}
X = ROOT/'data/curated/extra_aliens.json'; EXTRA = [x['sci'] for x in json.load(open(X))] if X.exists() else []
def save(p, d): json.dump(d, open(str(p)+'.tmp', 'w'), ensure_ascii=False, separators=(',', ':')); os.replace(str(p)+'.tmp', p)
def older(n):
    """The name itself, its older genera, and the subspecies it used to be."""
    g, e = n.split(); out = [n] + [f'{x} {e}' for x in OLD.get(g, [])]
    out += R['gbif_names'].get(n, [])
    for p in R['split_from'].get(n, []): out += [f'{p} {e}'] + [f'{x} {p.split()[1]} {e}' for x in OLD.get(p.split()[0], [])]
    return out
def nas(n):
    out = []
    for m in dict.fromkeys([n, *[x for x in older(n) if x.count(' ') == 1], *R['synonyms'].get(n, [])]):
        g, e = m.split()[:2]; d = get(f'https://nas.er.usgs.gov/api/v2/occurrence/search?genus={g}&species={e}', .3)
        if d is None: raise LookupError(n)
        for r in d.get('results', []):
            ref = (r.get('references') or [{}])[0]
            out.append([r.get('state'), r.get('county'), r.get('decimalLatitude'), r.get('decimalLongitude'), r.get('year'), r.get('status'), r.get('latLongAccuracy'), re.sub('<[^>]+>', '', f"{ref.get('author') or ''} {ref.get('year') or ''}. {ref.get('title') or ''}").strip(' .')[:200], r.get('huc8')])
    return out
# --- GBIF map tiles (vector tiles, read with a small protobuf reader)
def pb(b):
    i = 0
    def v():
        nonlocal i; s = x = 0
        while True:
            c = b[i]; i += 1; x |= (c & 127) << s; s += 7
            if c < 128: return x
    while i < len(b):
        t = v(); w = t & 7
        if w == 0: yield t >> 3, v()
        elif w == 2: l = v(); yield t >> 3, b[i:i+l]; i += l
        elif w == 5: yield t >> 3, b[i:i+4]; i += 4
        else: yield t >> 3, b[i:i+8]; i += 8
def ints(b):
    out = []; x = s = 0
    for c in b:
        x |= (c & 127) << s; s += 7
        if c < 128: out.append(x); x = s = 0
    return out
def tile(b):
    """Points of the tile as (x, y, {year: count}); x and y run from 0 to 1."""
    for k, L in pb(b):
        if k != 3: continue
        keys, vals, F, ext = [], [], [], 4096
        for f, x in pb(L):
            if f == 3: keys.append(x.decode())
            elif f == 4: vals.append(next(v >> 1 if k == 6 else v for k, v in pb(x)))  # type 6 is stored doubled
            elif f == 2: F.append(x)
            elif f == 5: ext = x
        for x in F:
            g = t = b''
            for f, y in pb(x):
                if f == 4: g = y
                elif f == 2: t = y
            c = ints(g); z = lambda n: (n >> 1) ^ -(n & 1); t = ints(t)
            yield z(c[1]) / ext, z(c[2]) / ext, {keys[a]: vals[b] for a, b in zip(t[::2], t[1::2])}
SETS = {'spec': 'basisOfRecord=PRESERVED_SPECIMEN', 'obs': 'basisOfRecord=HUMAN_OBSERVATION'}
def fetch(u):
    for i in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60) as r: return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (404, 204): return b''
            if e.code in (429, 500, 502, 503, 504): time.sleep(3 * 2 ** i); continue
            raise SystemExit(f'{u}: {e.code}')
        except OSError: time.sleep(2 * 2 ** i)
    raise LookupError(u)
def gbif(n):
    keys, inside = {}, {}
    for m in dict.fromkeys(older(n) + [x for x in R['synonyms'].get(n, []) if x.split()[1][:5] == n.split()[1][:5]]):
        d = json.loads(fetch(f'https://api.gbif.org/v1/species/match?kingdom=Animalia&phylum=Chordata&strict=true&name={q(m)}'))
        if d.get('matchType') != 'EXACT' or d.get('rank') not in ('SPECIES', 'SUBSPECIES'): continue
        keys[d['usageKey']] = d['canonicalName']; inside[d['usageKey']] = {d.get('acceptedUsageKey'), d.get('speciesKey')} - {None, d['usageKey']}
        a = d.get('acceptedUsageKey')
        if a and d.get('rank') == 'SPECIES' and d.get('species') not in NAMES - {n}: keys[a] = d.get('species')
    keys = {k: v for k, v in keys.items() if not inside.get(k, set()) & set(keys)}  # already counted under the accepted name
    out = {'keys': keys}
    for s, f in SETS.items():
        cells = {}
        if keys:
            for x, y, k in ((x, y, k) for x, y in ((1, 0), (2, 0), (1, 1), (2, 1)) for k in keys):
                b = fetch(f'https://api.gbif.org/v2/map/occurrence/density/2/{x}/{y}.mvt?srs=EPSG:4326&country=US&verbose=true&{f}&taxonKey={k}')
                for u, v, t in tile(b):
                    if not (0 <= u < 1 and 0 <= v < 1): continue  # the tile's border repeats its neighbor
                    lo, la = -180 + 45 * (x + u), 90 - 45 * (y + v)
                    if not (-125 < lo < -66.8 and 24.2 < la < 49.6): continue
                    c = cells.setdefault(f'{la:.3f},{lo:.3f}', {})
                    for yr, m in t.items():
                        if yr != 'total' or len(t) == 1: c[yr] = c.get(yr, 0) + m
        out[s] = cells
    return out
if __name__ == '__main__':
    w = sys.argv[1]; S.sort(key=lambda r: not r['alien']); P = ROOT/f'data/raw/records_{w}.json'; done = json.load(open(P)) if P.exists() else {}; todo = [n for n in [*[r['sci'] for r in S], *EXTRA] if n not in done]; t0 = time.time()
    if len(sys.argv) > 2: todo = sys.argv[2:]
    with cf.ThreadPoolExecutor(6 if w == 'gbif' else 2) as ex:
        F = {ex.submit({'nas': nas, 'gbif': gbif}[w], n): n for n in todo}
        for i, f in enumerate(cf.as_completed(F)):
            try: done[F[f]] = f.result()
            except LookupError: print('no answer for', F[f], flush=True)
            if i % 25 == 24: save(P, done); print(len(done), round(time.time()-t0), 's', flush=True)
    save(P, done); print('done', len(done), round(time.time()-t0), 's')
