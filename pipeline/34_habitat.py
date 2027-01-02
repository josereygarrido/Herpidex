"""Core habitat by life stage, and the land cover types of the USGS habitat model. -> app/public/data/habitat.json
Notes are our own words, from the account named in `u` or `s` (data/curated/habitat). Types are the primary ecological systems of each GAP
model (30 m, 2001 land cover). `km` packs the share of each 0.05-degree cell that GAP maps as habitat, in 5 steps, as runs."""
import csv, json, re, sys, collections
from packs import *
STAGE = {'L': 'Larvae', 'E': 'Eggs', 'N': 'Nests'}
def notes():
    H = {}
    for p in sorted((ROOT/'data/curated/habitat').glob('*.txt')):
        for l in p.read_text().splitlines():
            if not l.strip() or l[0] == '#': continue
            n, t = l.split(': ', 1); a, *more = t.split(' | '); o = [a.strip()]
            for m in more: k, v = m.split(': ', 1); o.append([STAGE[k.strip()], v.strip()])
            assert n not in H, n; H[n] = o
    return H
def main():
    S = json.load(open(A/'species.json'))['sp']; B = json.load(open(A/'background.json')); H = notes(); N = {s['n'] for s in S}; assert not set(H) - N, set(H) - N
    C = {r['scientific_name']: r['GAP_code'] for r in csv.DictReader(open(sys.argv[1], encoding='latin1')) if r['GAP_code'][0] in 'ar' and r['GAP_code'].endswith('x')}
    old = json.load(open(ROOT/'data/curated/gap_names.json')) if (ROOT/'data/curated/gap_names.json').exists() else {}
    T, ti, O = [], {}, {}
    for s in S:
        n = s['n']; b = B.get(n, {}); e = {}
        if n in H: e['a'] = H[n]
        if b.get('hs'): e['s'] = b['hs'][1:3]
        elif b.get('u'): e['u'] = b['u']
        c = C.get(n) or C.get(old.get(n, '')); p = ROOT/f'data/raw/gaph/{c}.json'
        if c and p.exists():
            d = json.loads(p.read_text()); q = collections.Counter(x[1] for m in d['models'].values() for x in m.get('PrimEcoSys') or [])
            if q: e['g'] = [ti.setdefault(x, len(ti)) for x in sorted(q)]; e['d'] = d['doi'].replace('https://doi.org/', '')
        if e: O[n] = e
    json.dump({'types': list(ti), 'sp': O}, open(A/'habitat.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    L = [len(e['a'][0]) for e in O.values() if 'a' in e]; print(len(L), 'notes, longest', max(L), '| models', sum('g' in e for e in O.values()), 'types', len(ti), '| no source', [n for n, e in O.items() if 'a' in e and 's' not in e and 'u' not in e][:20], (A/'habitat.json').stat().st_size)
if __name__ == '__main__': main()
