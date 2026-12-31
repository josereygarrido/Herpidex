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
FX = {(n, ch) for n, ch, v in json.load(open(ROOT/'data/curated/corrections.json'))}
def dropped(n, ch, st): return (n, ch) in FX and st not in by[n]['t'].get(ch, [])        # quoted for a value that was corrected since
for n, ch, st, w, p, old in LB['species']: dropped(n, ch, st) or put(n, ch, st, p, w, 1, old, 2)
# Species accounts of the Catalogue of American Amphibians and Reptiles (ssar.json): a short quotation with the account it comes from, under the name the account uses
SR = json.load(open(ROOT/'data/curated/ssar.json'))
for n, ch, st, w, i, old in SR['species']:
    if dropped(n, ch, st): continue
    assert st in by[n]['t'].get(ch, []), (n, ch, st)
    L = out.setdefault(n, {}).setdefault(ch, []); k = sid(SR['works'][i])
    if sum(e[0] == st and e[3] < 2 for e in L) < 2 and all(e[1] != k for e in L): L.append([st, k, w, 1]+([old] if old else []))
for names, label, ch, st, w, i in SR['groups']:
    for n in names:
        L = out.setdefault(n, {}).setdefault(ch, [])
        if not any(e[0] == st for e in L): L.append([st, sid(SR['works'][i]), w, 2, label])
# Read in the two Peterson guides (guides.json): the page that states the character, in no words of the guide's own. `none` marks a character the full account leaves out,
# which is weaker: an account that describes the animal and names no collar, crest or mask. Kind 3 says so in the app.
GD = json.load(open(ROOT/'data/curated/guides.json'))
def guide(b, p): who, t, pub = GD['works'][b]; return sid([who, t, f'{pub}, page {p}', ''])
for n, ch, st, b, p, old in GD['species']:
    assert st in by[n]['t'].get(ch, []), (n, ch, st)
    L = out.setdefault(n, {}).setdefault(ch, [])
    if not any(e[0] == st and e[3] != 2 for e in L): L.append([st, guide(b, p), '', 0]+([old] if old else []))
for sel, label, ch, st, w, p in LB['groups']:
    for s in SP:
        if (s['n'].split()[0] in sel or '='+s['f'] in sel) and st in s['t'].get(ch, []) and not any(e[0] == st for e in out.get(s['n'], {}).get(ch, [])): put(s['n'], ch, st, p, w, 2, label, 1)
for names, label, ch, st, b, p in GD['groups']:
    for n in names:
        L = out.setdefault(n, {}).setdefault(ch, [])
        if not any(e[0] == st for e in L): L.append([st, guide(b, p), '', 2, label])
for n, ch, st, b, p, old in GD['none']:
    L = out.setdefault(n, {}).setdefault(ch, [])
    if not any(e[0] == st for e in L): L.append([st, guide(b, p), '', 3]+([old] if old else []))
# Where it lives, from the habitat comments in NatureServe Explorer, quoted
for s in SP:
    g = ROOT/'data/raw/natureserve'/(s['n'].replace(' ', '_')+'.json')
    if not g.exists() or 'hab' not in s['t']: continue
    d = json.load(open(g)); hc = html.unescape(re.sub(r'<[^>]+>', ' ', (d.get('animalCharacteristics') or {}).get('habitatComments') or (d.get('speciesCharacteristics') or {}).get('habitatComments') or ''))
    for st in s['t']['hab']:
        L = out.setdefault(s['n'], {}).setdefault('hab', [])
        if any(e[0] == st and e[3] < 2 for e in L): continue
        got = next(((c, m) for c in clauses(hc) if not HNO.search(c) and (m := re.search('(?i)'+HAB[st], c))), None)
        if got: L.append([st, sid(['NatureServe', 'NatureServe Explorer: '+d['scientificName'], 'habitat comments, CC BY 4.0', 'https://explorer.natureserve.org'+d['nsxUrl']]), trim(*got), 1])
# Description papers and the larval handbook, read one by one (papers.json). A quotation where the paper is open; the page and no words where it is a printed book
PP = json.load(open(ROOT/'data/curated/papers.json'))
for n, ch, st, w, k, old in PP['species']:
    if dropped(n, ch, st): continue
    assert st in by[n]['t'].get(ch, []), (n, ch, st)
    L = out.setdefault(n, {}).setdefault(ch, []); i = sid(PP['works'][k])
    if sum(e[0] == st and e[3] < 2 for e in L) < 2 and all(e[1] != i or e[0] != st for e in L): L.append([st, i, w, 1 if w else 0]+([old] if old else []))
for names, label, ch, st, w, k in PP['groups']:
    for n in names:
        L = out.setdefault(n, {}).setdefault(ch, [])
        if not any(e[0] == st for e in L): L.append([st, sid(PP['works'][k]), w, 2, label])
# A species split from another in recent years: what the older accounts say of the species it was part of, where the key gives both the same value. It is labelled as that species.
for n, P0 in PP['split'].items():
    for ch, vals in by[n]['t'].items():
        for st in vals:
            L = out.setdefault(n, {}).setdefault(ch, [])
            if any(e[0] == st for e in L): continue
            got = next(((p, e) for p in P0 for e in out.get(p, {}).get(ch, []) if e[0] == st), None)
            if got: p, e = got; L.append([st, e[1], e[2], 3, p] if e[3] == 3 else [st, e[1], e[2], 2, e[4] if e[3] == 2 else f'{p}, which it was split from'])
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
N = collections.Counter((by[n]['g'], c) for n, E in out.items() for c in E); own = sum(any(e[3] < 2 for e in L) for E in out.values() for L in E.values()); need = collections.Counter((s['g'], c) for s in SP for c in s['t'] if c not in ('hab', 'venom'))
print('hand-placed', len(rel), 'with a paper', sum(map(bool, rel.values())))
print(len(out), 'of', len(SP), 'species;', sum(N.values()), 'of', sum(need.values()), 'characters have a source,', own, 'of them for the species itself;', len(used), 'pages and papers,', len({tuple(src[i][:2]) for i in used}), 'works')
T = collections.Counter(); W = collections.Counter()
for s in SP:
    for c, v in s['t'].items():
        if c == 'venom': continue
        for st in v: K = {e[3] for e in out.get(s['n'], {}).get(c, []) if e[0] == st}; k = 'own' if K & {0, 1} else 'group' if 2 in K else 'not mentioned' if 3 in K else 'none'; T[k] += 1; W[s['g'], c] += k == 'none'
print('states', dict(T), 'none by character', sorted(((v, *k) for k, v in W.items() if v), reverse=True))
print('least covered', sorted(((round(N[k]/v, 2), *k, v) for k, v in need.items()))[:25])
