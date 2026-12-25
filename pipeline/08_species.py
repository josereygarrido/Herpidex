"""Merge names, traits, ranges, background text and citations into the app's species file. -> app/public/data/species.json"""
import json, re, html, collections, sys
from grid import ROOT
C = json.load(open(ROOT/'data/curated/characters.json')); ssar = json.load(open(ROOT/'data/derived/ssar_names.json')); meta = json.load(open(ROOT/'data/derived/range_meta.json'))
SPE = {r['sci']: r for r in ssar}; out, err = [], []
def kv(s): return dict(re.findall(r'(\w+)=("[^"]*"|\S+)', s))
def size(s): a, _, b = s.partition('-'); return [float(a), float(b or a)]
GEN, seen = {}, set()
for g in ('salamander', 'frog', 'turtle', 'crocodilian', 'lizard', 'snake'):
    gen, d, eggs, larv = None, {}, '', ''
    for ln in open(ROOT/f'data/curated/traits/{g}.txt'):
        ln = ln.strip()
        if not ln or ln[0] == '#': continue
        if ln[0] == '@':
            gen, tr, eggs, larv = (ln[1:].split(';')+['', ''])[:4]; d = kv(tr); GEN[gen] = 1; continue
        ep, sz, tr, note = ln.split(';', 3); n = f'{gen} {ep}'; seen.add(n)
        if n not in SPE: err.append('unknown '+n); continue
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
        o['r'] = {'s': m['src'], 'c': m['cite'], 'x': [m['n2'], m['n1']]}; 
        if m['note']: o['r']['n'] = m['note']
        rf = r.get('refs')
        if rf: o['ref'] = [re.sub(r'\s+', ' ', html.unescape(x)).strip() for x in (rf if isinstance(rf, list) else [rf])][:6]
        if r.get('subspecies'): o['sub'] = r['subspecies']
        out.append(o)
keep = {r['sci'] for r in ssar if not r.get('alien') or meta[r['sci']]['n1']+meta[r['sci']]['n2']}
print('species', len(out), 'missing traits', sorted(keep-seen), 'extra', sorted(seen-keep)); print('errors', len(err), collections.Counter(e.split(' ', 2)[-1] for e in err).most_common(60))
try: W = json.load(open(ROOT/'data/raw/wiki.json'))
except FileNotFoundError: W = {}
cx = collections.Counter(o.get('x') for o in out); print('one-member complexes', [k for k, v in cx.items() if v == 1])
def clip(s, n):
    s = re.sub(r'\s+', ' ', s); 
    if len(s) <= n: return s
    s = s[:n]; return s[:s.rfind('. ')+1] or s+'…'
bg = {}
for o in out:
    w = W.get(o['n'])
    if not w: continue
    S = w['sec']; f = lambda *ks: next((S[k] for k in S if any(q in k for q in ks) and len(S[k]) > 60), None); b = {'u': w['url'], 'rev': w['rev'], 'lead': clip(S['lead'], 420)}
    for k, ks, n in (('desc', ('description', 'identification', 'appearance', 'characteristic'), 900), ('hab', ('habitat',), 420), ('rep', ('reproduc', 'breeding', 'life cycle', 'life history'), 600), ('ety', ('etymology', 'taxonomy and etym'), 360)):
        v = f(*ks)
        if v: b[k] = clip(v, n)
    bg[o['n']] = b
json.dump({'chars': C, 'sp': out}, open(ROOT/'app/public/data/species.json', 'w'), separators=(',', ':'), ensure_ascii=False); json.dump(bg, open(ROOT/'app/public/data/background.json', 'w'), separators=(',', ':'), ensure_ascii=False); print('background', len(bg))
