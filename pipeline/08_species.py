"""Merge names, traits, ranges, background text and citations into the app's species file. -> app/public/data/species.json"""
import json, re, html, collections, sys
from grid import ROOT
C = json.load(open(ROOT/'data/curated/characters.json')); ssar = json.load(open(ROOT/'data/derived/ssar_names.json')); meta = json.load(open(ROOT/'data/derived/range_meta.json'))
NOTE = json.load(open(ROOT/'data/curated/range_rules.json'))['notes']; SPE = {r['sci']: r for r in ssar}; out, err = [], []
def kv(s): return dict(re.findall(r'(\w+)=("[^"]*"|\S+)', s))
def size(s): a, _, b = s.partition('-'); return [float(a), float(b or a)]
GEN, seen = {}, set()
for g in ('salamander', 'frog', 'turtle', 'crocodilian', 'lizard', 'snake', 'caecilian'):
    gen, d, eggs, larv = None, {}, '', ''
    for ln in open(ROOT/f'data/curated/traits/{g}.txt'):
        ln = ln.strip()
        if not ln or ln[0] == '#': continue
        if ln[0] == '@':
            gen, tr, eggs, larv = (ln[1:].split(';')+['', ''])[:4]; d = kv(tr); GEN[gen] = 1; continue
        ep, sz, tr, note = ln.split(';', 3); n = f'{gen} {ep}'; seen.add(n)
        if n not in SPE: err.append('unknown '+n); continue
        if SPE[n].get('alien') and meta[n]['kind'] == 'none': continue      # no population in the lower 48
        t = {**d, **kv(tr)}; r = SPE[n]; m = meta[n]; o = {'n': n, 'g': g, 'c': r['common'], 'f': r['family'], 'a': re.sub(r'\s+', ' ', html.unescape(r.get('auth') or '')), 's': size(sz), 'd': note.strip()}
        for k, v in {'turtle': {'hinge': '0', 'dors': 'plain'}, 'frog': {'eyemask': 'n'}}.get(g, {}).items(): t.setdefault(k, v)
        for k, f in (('cx', 'x'), ('call', 'call')):
            if k in t: o[f] = t.pop(k).strip('"')
        if t.pop('aq', 0) == '1': o['aq'] = 1
        if t.pop('src', '') == 'lit': o['lit'] = 1
        nolarva = t.pop('larva', '') == 'none'
        if r.get('alien'): o['al'] = 1
        for k, v in t.items():
            if C[g]['chars'].get(k, {}).get('free'): continue
            if k not in C[g]['chars']: err.append(f'{n} char {k}'); continue
            for x in v.split('/'):
                if x not in C[g]['chars'][k]['states']: err.append(f'{n} {k}={x}')
        o['t'] = {k: v.split('/') for k, v in t.items()}; o['e'] = eggs; o['l'] = larv if not nolarva or n.endswith('aeneus') else 'Hatches as a tiny adult; no swimming larva.'
        o['r'] = {k: v for k, v in {'k': m['kind'], 's': m['src'], 'o': m['old'], 'd': m['dots'], 'st': m['states'], 'n': NOTE.get(n)}.items() if v}

        rf = r.get('refs')
        if rf: o['ref'] = [re.sub(r'\s+', ' ', html.unescape(x)).strip() for x in (rf if isinstance(rf, list) else [rf])][:6]
        if r.get('subspecies'): o['sub'] = r['subspecies']
        out.append(o)
# facts from named sources override the compiled lines
KEY, by = {}, {o['n']: o for o in out}
for ln in open(ROOT/'data/curated/sourced.txt'):
    ln = ln.strip()
    if not ln or ln[0] == '#': continue
    if ln[0] == '!': k, c, u = ln[1:].split(';', 2); KEY[k] = [c, u]; continue
    n, ks, F = ln.split(';', 2); F = re.split(r';(?=[delst]=)', F); o = by.get(n)
    if o is None: err.append('sourced: unknown '+n); continue
    assert not o.get('src'), n; o['src'] = []
    F = {f.split('=', 1)[0]: f.split('=', 1)[1].strip() for f in F}; assert set(F) <= set('delts'), (n, set(F))
    if 'd' in F:
        if F['d'] != '*': o['d'] = F['d']
        o['lit'] = 1
    if 's' in F: o['s'] = size(F['s'])
    for k in 'el':
        if k in F: o[k] = F[k]; o[k+'s'] = 1
    for k, v in kv(F.get('t', '')).items():
        for x in v.split('/'):
            if x not in C[o['g']]['chars'][k]['states']: err.append(f'sourced {n} {k}={x}')
        o['t'][k] = v.split('/')
    for k in ks.split(','): o['src'].append([*KEY[k], ''.join(q for q in 'del' if q in F)])
# Characters corrected against a source read later (the source is in guides.json, ssar.json or library.json)
for n, k, v in json.load(open(ROOT/'data/curated/corrections.json')):
    for x in v: assert k == 'rows' or x in C[by[n]['g']]['chars'][k]['states'], (n, k, x)
    by[n]['t'][k] = v
US = [('Grey', 'Gray'), ('grey', 'gray'), ('olour', 'olor'), ('entre ', 'enter '), ('entre,', 'enter,'), ('entre.', 'enter.'), ('entres', 'enters'), ('entred', 'entered')]
for o in out:
    for k in 'del':
        if o.get(k):
            for x, y in US: o[k] = o[k].replace(x, y)
keep = {r['sci'] for r in ssar if not r.get('alien') or meta[r['sci']]['kind'] != 'none'}
print('species', len(out), 'missing traits', sorted(keep-seen), 'extra', sorted(seen-keep)); print('errors', len(err), collections.Counter(e.split(' ', 2)[-1] for e in err).most_common(60))
cx = collections.Counter(o.get('x') for o in out); print('one-member complexes', [k for k, v in cx.items() if v == 1])
json.dump({'chars': C, 'sp': out}, open(ROOT/'app/public/data/species.json', 'w'), separators=(',', ':'), ensure_ascii=False)
