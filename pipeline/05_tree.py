"""Join four published dated trees, keep only SSAR species, place the few the trees lack. -> app/public/data/tree.json

Inputs in data/raw/trees (not in git):
  new/portik_2023.tre, _100.tre          frogs: Portik, Streicher and Wiens 2023, doi 10.1016/j.ympev.2023.107907, files S3 and S4
  new/stewart_wiens_2025.tre, _200.tre   salamanders: Stewart and Wiens 2025, github.com/aast242/salamander-timetree, _final_trees/newick_files
  new/title_2024.tre, _100.tre           squamates: Title and others 2024, github.com/macroevolution/squamata, mainTrees and pseudoposterior
  turtle/bd.mcc.median_heights.tre       turtles: Thomson, Spinks and Shaffer 2021, zenodo.org/records/4458620
Each node: [parent, age in Ma, flag, tip name or 0, low, high]. flag 0 dated, 1 placed by hand without a date, 2 hybrid origin.
low and high are the central 95% of that node's age over the replicate trees published with each study
(turtles: the 95% interval written in the tree file).
"""
import sys, json, re, collections
from concurrent.futures import ProcessPoolExecutor
from grid import ROOT; from tree import *
sys.setrecursionlimit(99999); R = ROOT/'data/raw/trees'
ssar = json.load(open(ROOT/'data/derived/ssar_names.json')); meta = json.load(open(ROOT/'data/derived/range_meta.json')); GR = json.load(open(ROOT/'data/curated/grafts.json'))
from names import kept; keep = kept(); SSAR = {r['sci'] for r in ssar}
G = {'Dryophytes':['Hyla'],'Lithobates':['Rana'],'Anaxyrus':['Bufo'],'Incilius':['Bufo'],'Masticophis':['Coluber'],'Sonora':['Chionactis','Chilomeniscus'],'Liodytes':['Regina','Seminatrix'],'Seminatrix':['Liodytes'],'Virginia':['Haldea'],'Haldea':['Virginia'],'Rena':['Leptotyphlops'],'Aspidoscelis':['Cnemidophorus'],'Actinemys':['Emys'],'Emydoidea':['Emys'],'Pantherophis':['Elaphe'],'Rhinella':['Bufo'],'Smilisca':['Pternohyla'],'Plestiodon':['Eumeces'],'Eurycea':['Haideotriton','Typhlomolge'],'Pseudacris':['Hyla']}
SPELL = {'Graptemys nigrinoda':'ndelticola','Graptemys ouachitensis':'oouachitensis','Graptemys pseudogeographica':'ppseudogeographica','Terrapene ornata':'oluteola','Kinosternon stejnegeri':'arizonense','Pseudemys floridana':'cfloridana','Deirochelys reticularia':'rchrysea','Trachemys scripta':'sscripta'}
SETS = [(('frog',), 'new/portik_2023.tre', 'new/portik_2023_100.tre'), (('salamander',), 'new/stewart_wiens_2025.tre', 'new/stewart_wiens_2025_200.tre'), (('snake', 'lizard'), 'new/title_2024.tre', 'new/title_2024_100.tre'), (('turtle',), 'turtle/bd.mcc.median_heights.tre', None)]
def var(e):
    s = [e]
    for a, b in (('us','a'),('us','um'),('a','us'),('er','ra'),('is','e'),('ii','i'),('i','ii')):
        if e.endswith(a): s.append(e[:-len(a)]+b)
    return s
def heights(r):
    st = [(r, 0.)]; dep = {}
    while st:
        x, d = st.pop(); dep[x] = d; st += [(c, d+c.bl) for c in x.ch]
    H = max(dep.values()); return {k: H-v for k, v in dep.items()}
def trees(path):
    """(newick, {number: name}) for every tree in a Newick or NEXUS file"""
    t = open(R/path).read()
    if not t.lstrip().upper().startswith('#NEXUS'): return [(l, {}) for l in t.splitlines() if '(' in l]
    nm = dict(re.findall(r"^\s*(\d+)\s+'?([^\s',]+)'?,?\s*$", t, re.M)); return [(x, nm) for x in re.findall(r'^\s*tree [^=]*=\s*(?:\[[^\]]*\])?\s*(\(.*)', t, re.I | re.M)]
def node(age, name=None, flag=0): return {'a': age, 'n': name, 'c': [], 'f': flag, 'p': None}
def replicate(job):
    """Age of the common ancestor of each dated group in one replicate tree"""
    (nwk, nm), jobs = job; r = parse(nwk); h = heights(r); at = {nm.get(x.n, x.n): x for x in leaves(r)}; dep = {}; st = [(r, 0)]
    while st: x, d = st.pop(); dep[x] = d; st += [(c, d+1) for c in x.ch]
    def lca(a, b):
        while a is not b:
            if dep[a] >= dep[b]: a = a.p
            else: b = b.p
        return a
    got, out = {}, []
    for i, kids in jobs:
        k = [at.get(c) if isinstance(c, str) else got.get(c) for c in kids]; k = [x for x in k if x is not None]
        if len(k) < 2: got[i] = k[0] if k else None; out.append(None); continue
        z = k[0]
        for y in k[1:]: z = lca(z, y)
        got[i] = z; out.append(h[z])
    return out
def build(groups, path, reps):
    nwk, nm = trees(path)[0]; hpd = {}
    nwk = re.sub(r'\[&[^\]]*?height_95%_HPD=\{([^,]+),([^}]+)\}[^\]]*\]', r'~\1~\2', nwk); r = parse(nwk)
    st = [r]
    while st:                                       # 95% intervals written in the file, if any
        x = st.pop(); st += x.ch
        if x.n and '~' in x.n: x.n, lo, hi = x.n.split('~'); hpd[x] = (float(lo), float(hi))
    age = heights(r); tips = {}; raw = {}
    for x in leaves(r): raw[x] = nm.get(x.n, x.n); tips.setdefault(' '.join(raw[x].split('_')[:2]), x)
    def find(n):
        if GR['rename'].get(n) in tips: return GR['rename'][n]
        g, e = n.split(' ')[:2]
        for x in [g]+G.get(g, []):
            for v in ([SPELL[n]] if n in SPELL else [])+var(e):
                if f'{x} {v}' in tips: return f'{x} {v}'
    sp = [x['sci'] for x in keep if x['group'] in groups]; use, later, renamed = {}, [], []
    for n in sp:
        h = None if n in GR['hybrid'] else find(n)
        if h and tips[h] not in use:
            use[tips[h]] = n
            if h != n and h.split()[0] not in G.get(n.split()[0], []) or h.split()[1] != n.split()[1]: renamed.append(f'{n} = {h}')
        else: later.append(n)
    helper = {}                                     # tips needed only to anchor another species, dropped again below
    for n, s in GR['sister'].items():
        h = find(s)
        if n in later and s not in sp and h and tips[h] not in use: helper[n] = s; use[tips[h]] = s
    jobs, by = [], {}
    def conv(x):
        if not x.ch:
            if x not in use: return None
            o = node(0., use[x]); by[id(o)] = raw[x]; return o
        k = [c for c in map(conv, x.ch) if c]
        if len(k) < 2: return k[0] if k else None
        o = node(age[x]); o['c'] = k; by[id(o)] = len(jobs); jobs.append((len(jobs), [by[id(c)] for c in k])); o['j'] = len(jobs)-1
        if x in hpd: o['lo'], o['hi'] = hpd[x]
        for c in k: c['p'] = o
        return o
    root = conv(r); T_, dated = {}, []
    def idx(o):
        if o['n']: T_[o['n']] = o
        if 'j' in o: dated.append(o)
        for c in o['c']: idx(c)
    idx(root); rp = trees(reps) if reps else []; A = []
    if rp:
        with ProcessPoolExecutor(6) as ex: A = list(ex.map(replicate, [(t, jobs) for t in rp], chunksize=5))
    wide = 0
    for o in dated:
        v = sorted(a[o['j']] for a in A if a[o['j']] is not None)
        if 'lo' in o: continue
        if v and len(v) >= .8*len(rp): o['lo'], o['hi'] = v[round(.025*(len(v)-1))], v[round(.975*(len(v)-1))]; o['lo'] = min(o['lo'], o['a']); o['hi'] = max(o['hi'], o['a'])
        else: wide += 1
    def beside(n, t, flag, tag):
        p = t['p']
        if p.get('tag') == (tag, flag): o = p
        else:
            o = node(p['a']/2 if not t['c'] else (p['a']+t['a'])/2, flag=flag); o['tag'] = (tag, flag); o['c'] = [t]; o['p'] = p; p['c'][p['c'].index(t)] = o; t['p'] = o
        new = node(0., n, flag); new['p'] = o; o['c'].append(new); T_[n] = new
    def anc(o): return [o]+anc(o['p']) if o['p'] else [o]
    def common(L): return next(q for q in anc(L[0]) if all(any(q is z for z in anc(b)) for b in L[1:]))
    todo = later[:]
    for _ in range(5):
        for n in todo[:]:
            m = [T_[x] for x in GR['mrca'].get(n, []) if x in T_]; st = [T_[x] for x in GR['stem'].get(n, []) if x in T_]
            if GR['hybrid'].get(n) in T_: beside(n, T_[GR['hybrid'][n]], 2, GR['hybrid'][n])
            elif GR['sister'].get(n) in T_: beside(n, T_[GR['sister'][n]], 1, GR['sister'][n])
            elif len(st) > 1: beside(n, common(st), 1, n)
            elif len(m) > 1: s = common(m); new = node(0., n, 1); new['p'] = s; s['c'].append(new); T_[n] = new
            else: continue
            todo.remove(n)
    for s in set(helper.values()):
        o = T_.pop(s); p = o['p']; p['c'].remove(o)
        if len(p['c']) == 1: c = p['c'][0]; c['p'] = p['p']; p['p']['c'][p['p']['c'].index(p)] = c
    print(groups, 'SSAR', len(sp), '| dated', len(sp)-len(later), '| by hand', len(later)-len(todo), '| UNPLACED', todo, '| crown', round(root['a'], 1), [round(root[k], 1) for k in ('lo', 'hi') if k in root], '| no range', wide, '\n   read as:', '; '.join(renamed), '\n   by hand:', '; '.join(later))
    unused = [n for d in ('sister', 'mrca', 'stem') for n in GR[d] if n in sp and n not in later]
    if unused: print('   placement no longer needed:', unused)
    return root
def join(a, *k):
    o = node(a); o['c'] = list(k)
    for c in k: c['p'] = o
    return o
if __name__ == '__main__':
    fr, sa, sq, tu = [build(*s) for s in SETS]
    al = join(60, node(0., 'Alligator mississippiensis'), node(0., 'Caiman crocodilus')); al['f'] = 1; cr = join(90, al, node(0., 'Crocodylus acutus'))
    # frogs and salamanders: 251.1 and 251.2 Ma in the two amphibian trees; caecilians: 284 (Stewart and Wiens); the rest TimeTree
    am = join(284, join(251, fr, sa), node(0., 'Typhlonectes natans', 1)); root = join(352, am, join(280, sq, join(261, tu, cr))); flat = []
    def out(o, p):
        i = len(flat); flat.append([p, round(o['a'], 2), o['f']]+([o['n']] if o['n'] else [0, round(o['lo'], 2), round(o['hi'], 2)] if 'lo' in o and not o['f'] else []))
        for c in o['c']: assert c['a'] <= o['a']+1e-6, (o['a'], c['a'], c['n']); out(c, i)
    out(root, -1); names = [f[3] for f in flat if len(f) > 3 and f[3]]
    assert len(names) == len(set(names)), 'a species appears twice'
    assert not set(names)-SSAR, f'not on the SSAR list: {set(names)-SSAR}'
    assert set(names) == {r['sci'] for r in keep}, f"missing {sorted({r['sci'] for r in keep}-set(names))}"
    json.dump(flat, open(ROOT/'app/public/data/tree.json', 'w'), separators=(',', ':')); print('tips', len(names), 'all on the SSAR list, none missing')
