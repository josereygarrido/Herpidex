"""Older scientific names a paper may use for the same species: genus moves only, with the changed Latin ending."""
import json, re
from grid import ROOT
OLD = {'Lithobates': ['Rana'], 'Anaxyrus': ['Bufo'], 'Incilius': ['Bufo'], 'Rhinella': ['Bufo', 'Chaunus'], 'Dryophytes': ['Hyla'], 'Pseudacris': ['Hyla'], 'Pantherophis': ['Elaphe'], 'Bogertophis': ['Elaphe'], 'Senticolis': ['Elaphe'], 'Plestiodon': ['Eumeces'], 'Aspidoscelis': ['Cnemidophorus'], 'Masticophis': ['Coluber'], 'Coluber': ['Masticophis'], 'Actinemys': ['Clemmys', 'Emys'], 'Emydoidea': ['Emys'], 'Glyptemys': ['Clemmys'], 'Craugastor': ['Eleutherodactylus'], 'Eleutherodactylus': ['Syrrhophus'], 'Smilisca': ['Pternohyla'], 'Spea': ['Scaphiopus'], 'Ommatotriton': ['Triturus'], 'Hydromantes': [], 'Rena': ['Leptotyphlops'], 'Pituophis': [], 'Haldea': ['Virginia'], 'Regina': ['Liodytes'], 'Liodytes': ['Regina', 'Seminatrix'], 'Nerodia': ['Natrix'], 'Gyalopion': [], 'Sonora': ['Chionactis', 'Chilomeniscus'], 'Hypsiglena': [], 'Uma': [], 'Trachemys': ['Pseudemys', 'Chrysemys'], 'Pseudemys': ['Chrysemys'], 'Cubophis': [], 'Isthmura': ['Pseudoeurycea'], 'Kinosternon': [], 'Plethodon': [], 'Phyllorhynchus': []}
def forms(n):
    g, e = n.split(' ')[:2]; stem = re.sub(r'(us|a|um|is|e)$', '', e) if len(e) > 5 else e
    return [f'{x} {y}' for x in [g] + OLD.get(g, []) for y in ({e} if x == g else {e, *({stem + 'a', stem + 'us'} if re.search('(us|a|um)$', e) else ())})], re.compile(r'\b(?:' + '|'.join([g] + OLD.get(g, [])) + r'|[A-Z]\.)\s*(?:\([A-Z][a-z]+\)\s*)?(?:[a-z]+\s+)?' + re.escape(stem) + r'(?:us|a|um|is|e)?\b')
_NS = {}
def states(n):
    """States where NatureServe records the species as native."""
    if not _NS:
        _NS['x'] = json.load(open(ROOT/'data/curated/range_rules.json'))['states_extra']; L = json.load(open(ROOT/'data/raw/natureserve.json')); _NS['by'] = {x['n']: x for x in L}; _NS['syn'] = {}
        for x in L:
            for s in x['syn']: _NS['syn'].setdefault(' '.join(s.split()[:2]), x['n'])
    if n in _NS['x']: return _NS['x'][n]
    x = _NS['by'].get(n) or _NS['by'].get(_NS['syn'].get(n, '')); return sorted(s for s, v in x['st'].items() if v[0] and not v[1]) if x else []
def exotic(n):
    """States where the species was brought in, from NatureServe and data/curated/range_rules.json."""
    states(n); R = json.load(open(ROOT/'data/curated/range_rules.json')); x = _NS['by'].get(n)
    return sorted({s for s, v in (x['st'].items() if x else ()) if v[1]} - set(R['native_despite_natureserve'].get(n, [])) | set(R['introduced_states'].get(n, [])))
def kept():
    """Species with a page: natives, plus introduced species with a population and with traits written for them."""
    have = set()
    for f in (ROOT/'data/curated/traits').glob('*.txt'):
        g = ''
        for l in open(f):
            if l[0] == '@': g = l[1:].split(';')[0]
            elif l.strip() and l[0] != '#': have.add(f"{g} {l.split(';')[0]}")
    m = json.load(open(ROOT/'data/derived/range_meta.json')); return [r for r in json.load(open(ROOT/'data/derived/ssar_names.json')) if not r['alien'] or r['sci'] in have and m[r['sci']]['kind'] != 'none']
def ssar(): return [r for r in json.load(open(ROOT/'data/derived/ssar_names.json')) if not r['alien']]
