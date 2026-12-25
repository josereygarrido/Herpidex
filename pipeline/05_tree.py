"""Prune published dated trees to SSAR names, graft recent splits, join the orders. -> app/public/data/tree.json"""
import sys, json, re
from grid import ROOT; from tree import *
sys.setrecursionlimit(99999)
ssar = json.load(open(ROOT/'data/derived/ssar_names.json')); meta = json.load(open(ROOT/'data/derived/range_meta.json')); GR = json.load(open(ROOT/'data/curated/grafts.json'))
keep = [r for r in ssar if not r.get('alien') or meta[r['sci']]['n1']+meta[r['sci']]['n2']]
G = {'Dryophytes':['Hyla'],'Lithobates':['Rana'],'Anaxyrus':['Bufo'],'Incilius':['Bufo'],'Masticophis':['Coluber'],'Sonora':['Chionactis','Chilomeniscus'],'Liodytes':['Regina','Seminatrix'],'Rena':['Leptotyphlops'],'Aspidoscelis':['Cnemidophorus'],'Actinemys':['Emys'],'Emydoidea':['Emys'],'Haldea':['Virginia'],'Pantherophis':['Elaphe'],'Rhinella':['Bufo'],'Smilisca':['Pternohyla'],'Plestiodon':['Eumeces'],'Eurycea':['Haideotriton','Typhlomolge'],'Pseudacris':['Hyla']}
SPELL = {'Graptemys nigrinoda':'ndelticola','Graptemys ouachitensis':'oouachitensis','Graptemys pseudogeographica':'ppseudogeographica','Terrapene ornata':'oluteola','Kinosternon stejnegeri':'arizonense','Pseudemys floridana':'cfloridana'}
def var(e):
    s = [e]
    for a, b in (('us','a'),('us','um'),('a','us'),('er','ra'),('is','e'),('ii','i'),('i','ii')):
        if e.endswith(a): s.append(e[:-len(a)]+b)
    return s
def load(path, group):
    t = open(ROOT/path).read(); names = {}
    if t.startswith('#NEXUS'):
        names = {a: b for a, b in re.findall(r"^\s*(\d+)\s+'?([^\s',]+)'?,?\s*$", t, re.M)}; t = re.search(r'tree [^=]*=\s*(?:\[[^\]]*\])?\s*(\(.*)', t, re.I).group(1)
    r = parse(t); st = [(r, 0.)]; dep = {}
    while st:
        x, d = st.pop(); dep[x] = d; st += [(c, d+c.bl) for c in x.ch]
    H = max(dep.values()); tips = {}
    for x in leaves(r):
        n = names.get(x.n, x.n); p = n.split('_')
        for nm in (' '.join(p[:2]),): tips.setdefault(nm, x)
    return r, {k: H-v for k, v in dep.items()}, tips
def ntip(age, name=None, flag=0): return {'a': age, 'n': name, 'c': [], 'f': flag, 'p': None}
def find(n, tips):
    if n in GR['rename'] and GR['rename'][n] in tips: return GR['rename'][n]
    g, e = n.split(' ')[:2]
    for x in [g]+G.get(g, []):
        for v in ([SPELL[n]] if n in SPELL else [])+var(e):
            if f'{x} {v}' in tips: return f'{x} {v}'
def build(path, groups):
    r, age, tips = load(path, groups); sp = [x['sci'] for x in keep if x['group'] in groups and not (x['sci'].startswith('Desmognathus'))]
    use, later = {}, []
    for n in sp:
        h = find(n, tips)
        if h and tips[h] not in use: use[tips[h]] = n
        else: later.append((n, h))
    desm = [tips[k] for k in tips if k.startswith('Desmognathus')] if 'salamander' in groups else []
    helper = {}                                     # tips needed only as graft anchors (e.g. Crotalus mitchellii)
    for d in ('sister', 'hybrid'):
        for n, s in GR[d].items():
            h = find(s, tips)
            if n in sp and h and tips[h] not in use: helper[tips[h]] = s; use[tips[h]] = s
    if desm:
        D = desm[0]; path_ = lambda x: [x]+path_(x.p) if x.p else [x]
        s = set(path_(D))
        for d in desm[1:]: s &= set(path_(d))
        crown = min(s, key=lambda x: age[x])
    def conv(x):
        if desm and x is crown: return desmo(age[x])
        if not x.ch: return ntip(0., use[x]) if x in use else None
        k = [c for c in map(conv, x.ch) if c]
        if not k: return None
        if len(k) == 1: return k[0]
        o = ntip(age[x]); o['c'] = k
        for c in k: c['p'] = o
        return o
    root = conv(r); T_ = {}
    def idx(o):
        if o['n']: T_[o['n']] = o
        for c in o['c']: idx(c)
    idx(root)
    def onto(n, s, flag):
        t = T_[s]; p = t['p']; o = ntip(p['a']/2, flag=1); new = ntip(0., n, flag); o['c'] = [t, new]; o['p'] = p; p['c'][p['c'].index(t)] = o; t['p'] = new['p'] = o; T_[n] = new
    def anc(o): return [o]+anc(o['p']) if o['p'] else [o]
    todo = [n for n, _ in later]; miss = []
    for rnd in range(4):
        for n in todo[:]:
            for d in ('sister', 'hybrid'):
                s = GR[d].get(n)
                if s and s in T_: onto(n, s, 2 if d == 'hybrid' and n not in GR['notHybrid'] else 1); todo.remove(n); break
            else:
                m = [T_[x] for x in GR['mrca'].get(n, []) if x in T_]
                if rnd == 3 and not m: m = [o for k, o in T_.items() if k.split()[0] == n.split()[0]]
                if len(m) == 1 and rnd == 3: onto(n, m[0]['n'], 1); todo.remove(n)
                elif len(m) > 1:
                    s = [q for q in anc(m[0]) if all(any(q is z for z in anc(b)) for b in m[1:])][0]; new = ntip(0., n, 1); new['p'] = s; s['c'].append(new); T_[n] = new; todo.remove(n)
    for s in helper.values():                       # drop anchors that are not SSAR species on the list
        if s in sp: continue
        o = T_.pop(s, None)
        if o:
            p = o['p']; p['c'].remove(o)
            if len(p['c']) == 1: c = p['c'][0]; c['p'] = p['p']; p['p']['c'][p['p']['c'].index(p)] = c
    print(groups, 'tips', len(sp), 'dated', len(sp)-len(later), 'grafted', len(later)-len(todo), 'UNPLACED', todo, 'root', round(root['a'], 1)); return root
def desmo(a0):
    def depth(x): return 0 if isinstance(x, str) else 1+max(map(depth, x))
    def mk(x, top):
        if isinstance(x, str): return ntip(0., 'Desmognathus '+x, 1)
        if len(x) == 1: return mk(x[0], top)
        o = ntip(top, flag=1); d = depth(x)
        for c in x: k = mk(c, top*depth(c)/d if not isinstance(c, str) else 0); k['p'] = o; o['c'].append(k)
        return o
    r = mk(GR['desmognathus']['tree'], a0); r['f'] = 0; return r
am = build('data/raw/trees/amph.tre', ('frog', 'salamander')); sq = build('data/raw/trees/squam/phylogenies/Tonini_dna.tre', ('snake', 'lizard')); tu = build('data/raw/trees/turtle/bd.mcc.median_heights.tre', ('turtle',))
def join(a, *k):
    o = ntip(a); o['c'] = list(k)
    for c in k: c['p'] = o
    return o
cr = join(90, *[ntip(0., r['sci']) for r in keep if r['group'] == 'crocodilian'])
am = join(315, am, ntip(0., 'Typhlonectes natans', 1))
root = join(352, am, join(280, sq, join(261, tu, cr))); flat = []
def out(o, p):
    i = len(flat); flat.append([p, round(o['a'], 2), o['f']]+([o['n']] if o['n'] else [])); [out(c, i) for c in o['c']]
out(root, -1); json.dump(flat, open(ROOT/'app/public/data/tree.json', 'w'), separators=(',', ':'))
n = [f[3] for f in flat if len(f) > 3]; print('tips', len(n), 'dup', len(n)-len(set(n)), 'missing', [r['sci'] for r in keep if r['sci'] not in n])
def mrca(a, b):
    A = []; i = [k for k, f in enumerate(flat) if f[3:] == [a]][0]
    while i >= 0: A.append(i); i = flat[i][0]
    i = [k for k, f in enumerate(flat) if f[3:] == [b]][0]
    while i not in A: i = flat[i][0]
    return flat[i][1:3]
for a, b in (('Desmognathus wrighti', 'Desmognathus fuscus'), ('Anaxyrus americanus', 'Anaxyrus fowleri'), ('Plethodon cinereus', 'Plethodon glutinosus'), ('Crotalus horridus', 'Agkistrodon contortrix'), ('Terrapene carolina', 'Terrapene ornata'), ('Lithobates clamitans', 'Hyla'), ('Anolis carolinensis', 'Sceloporus undulatus'), ('Dryophytes cinereus', 'Ambystoma opacum')):
    try: print(a, b, mrca(a, b))
    except Exception: pass
