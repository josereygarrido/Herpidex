"""Which paper supports which key character. -> app/public/data/evidence.json
A species' own quoted description or NatureServe diagnosis counts as support for a character only when one clause names the body part and
the same state beside each other. Clauses that compare it with another species are skipped, because the words may describe the other one.
Passages read by eye in library scans (data/curated/library.json) are added after that. Whatever is left has no source, and the app says so."""
import json, re, collections, html
from grid import ROOT
P = ROOT/'app/public/data'; J = json.load(open(P/'species.json')); SP, C = J['sp'], J['chars']
from matcher import *
# Characters that hold for a whole family, from AmphibiaWeb's family pages (CC BY-NC 4.0)
FAM = {('Plethodontidae', 'groove', 'y'): 'naso-labial groove present', 
 ('Sirenidae', 'gill', 'y'): 'external gills', ('Proteidae', 'gill', 'y'): 'external gills present', ('Amphiumidae', 'feet', 'tiny'): 'Highly reduced limbs', ('Hylidae', 'pupil', 'horiz'): 'horizontal pupils', ('Ascaphidae', 'pupil', 'vert'): 'pupil vertically elliptical'}
src, no, out = [], {}, {}
def sid(rec):
    k = json.dumps(rec, ensure_ascii=False)
    if k not in no: no[k] = len(src); src.append(rec)
    return no[k]
for s in SP:
    T = []; f = P/'lit'/(s['n'].replace(' ', '_')+'.json'); lit = json.load(open(f)) if f.exists() else {'q': []}
    for q in lit['q']:
        if q.get('lang') or q.get('bad'): continue
        T.append((sid([', '.join(str(x) for x in (q.get('by'), q.get('y')) if x), q['t'], q.get('j', ''), q['u']]), q['q'], 1))
    g = ROOT/'data/raw/natureserve'/(s['n'].replace(' ', '_')+'.json')
    if g.exists():
        d = json.load(open(g)); dc = (d.get('speciesCharacteristics') or {}).get('diagnosticCharacteristics')
        if dc: T.append((sid(['NatureServe', 'NatureServe Explorer: '+d['scientificName'], 'diagnostic characteristics, CC BY 4.0', 'https://explorer.natureserve.org'+d['nsxUrl']]), dc, 1))
    for c, u, k in s.get('src', []):
        if 'd' in k: T.append((sid([c, '', '', u]), s['d'], 0))         # our wording of that paper, so shown without quotation marks
    E = {}
    for ch, vals in s['t'].items():
        rule = R.get(s['g'], {}).get(ch)
        if not rule: continue
        for st in vals:
            rx = rule[1].get(st)
            if ch == 'rows': rx = None
            if not rx: continue
            for i, t, quote in T:
                got = next(((c, m) for c in clauses(t) if (m := hit(c, rule[0], rx, st))), None)
                if got: E.setdefault(ch, []).append([st, i, trim(*got), quote]); break
        if ch == 'rows' and vals:
            v = vals[0]
            for i, t, quote in T:
                got = next(((c, m) for c in clauses(t) if (m := re.search(r'(?i)(?:dorsal|scale|rows)[^.;]{0,30}\b'+re.escape(v)+r'\b|\b'+re.escape(v)+r' (?:dorsal |scale )?rows', c)) and not CMP.search(c)), None)
                if got: E.setdefault(ch, []).append([v, i, trim(*got), quote]); break
    for ch, vals in s['t'].items():
        for st in vals:
            w = FAM.get((s['f'], ch, st))
            if w and not any(e[0] == st for e in E.get(ch, [])): E.setdefault(ch, []).append([st, sid(['AmphibiaWeb', s['f']+' family account', 'CC BY-NC 4.0', f"https://amphibiaweb.org/lists/{s['f']}.shtml"]), w, 2, 'its family'])
    if E: out[s['n']] = E
# Read by eye on 2026-12-31: matches about another animal, another body part, or too weak to support the character
DENY = '''Ambystoma opacum dcol vent|Anaxyrus americanus crest|Aneides ferreus build vent dcol|Aspidoscelis gularis belly|Clonophis kirtlandii patt dcol|Crotalus pricei dcol
Desmognathus pascagoula dors|Emydoidea blandingii dcol dors|Eurycea guttolineata dcol|Hypopachus variolosus spade|Kinosternon baurii dors|Lampropeltis elapsoides dcol|Lampropeltis gentilis dcol
Lampropeltis nigrita scale anal dcol|Lampropeltis rhombomaculata patt dcol|Lichanura trivirgata scale|Lithobates areolatus dors|Lithobates capito skin|Lithobates kauffeldi dors|Lithobates sphenocephalus dors dcol
Necturus maculosus dors vent tail|Opheodrys vernalis patt|Petrosaurus mearnsi patt|Plethodon cinereus dcol|Pseudacris fouquettei dcol|Pseudacris ornata vent|Rena dulcis patt|Siren reticulata dors
Smilisca baudinii dors|Sonora occipitalis patt|Spea intermontana fold|Stereochilus marginatus dcol|Dryophytes squirellus dors'''.replace('\n', '|').split('|')
for w in DENY:
    g, x, *cs = w.split()
    for c in cs: out.get(f'{g} {x}', {}).pop(c, None)
# Read by eye in the Biodiversity Heritage Library on 2026-12-31: passages about one species, and statements about a whole genus or family. library.json keeps the
# work, the page and the words. A name other than today's goes with the passage, because old names often covered what are now several species.
LB = json.load(open(ROOT/'data/curated/library.json')); by = {s['n']: s for s in SP}
def page(p): w, n = LB['pages'][p]; who, t, j = LB['works'][w]; return sid([who, t, ', '.join(x for x in (j, n and 'page '+n) if x), f'https://www.biodiversitylibrary.org/page/{p}'])
def put(n, ch, st, p, words, kind, note, most):
    assert st in by[n]['t'].get(ch, []), (n, ch, st)
    L = out.setdefault(n, {}).setdefault(ch, []); i = page(p); have = [e for e in L if e[0] == st and e[3] != 2]
    if len(have) < most and all(e[1] != i for e in have): L.append([st, i, words, kind]+([note] if note else []))
for n, ch, st, w, p, old in LB['species']: put(n, ch, st, p, w, 1, old, 2)
for sel, label, ch, st, w, p in LB['groups']:
    for s in SP:
        if (s['n'].split()[0] in sel or '='+s['f'] in sel) and st in s['t'].get(ch, []) and not any(e[0] == st for e in out.get(s['n'], {}).get(ch, [])): put(s['n'], ch, st, p, w, 2, label, 1)
out = {n: E for n, E in out.items() if E}
# The paper behind each species the published trees leave out (26_placed.py), or 0 where none could be read
GR, PL = json.load(open(ROOT/'data/curated/grafts.json')), json.load(open(ROOT/'data/curated/placed.json'))
rel = {n: [sid(PL[n][:4]), PL[n][4]] if n in PL else 0 for k in ('sister', 'mrca', 'hybrid', 'stem') for n in GR[k] if n in by}; assert set(PL) <= set(rel), set(PL)-set(rel)
used = sorted({v[0] for v in rel.values() if v} | {e[1] for E in out.values() for L in E.values() for e in L}); ren = {a: b for b, a in enumerate(used)}
for E in out.values():
    for L in E.values():
        for e in L: e[1] = ren[e[1]]
for v in rel.values():
    if v: v[0] = ren[v[0]]
json.dump({'src': [src[i] for i in used], 'sp': out, 'rel': rel}, open(P/'evidence.json', 'w'), ensure_ascii=False, separators=(',', ':'))
N = collections.Counter((by[n]['g'], c) for n, E in out.items() for c in E); own = sum(any(e[3] != 2 for e in L) for E in out.values() for L in E.values()); need = collections.Counter((s['g'], c) for s in SP for c in s['t'] if c not in ('hab', 'venom'))
print('hand-placed', len(rel), 'with a paper', sum(map(bool, rel.values())))
print(len(out), 'of', len(SP), 'species;', sum(N.values()), 'of', sum(need.values()), 'characters have a source,', own, 'of them for the species itself;', len(used), 'pages and papers,', len({tuple(src[i][:2]) for i in used}), 'works')
print('least covered', sorted(((round(N[k]/v, 2), *k, v) for k, v in need.items()))[:25])
