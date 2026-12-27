"""One small file per species with its quoted descriptions, newer revisions and links to research articles. -> app/public/data/lit/<Genus_species>.json
Quotes: public-domain originals (data/curated/originals.json) and open (CC0) Plazi treatments through GBIF. Articles: the ARC Conservation Document Library index
(public web addresses only, never the Library's own files), Crossref and Europe PMC. Run: python 18_literature.py <folder with seed.csv and ref.csv>"""
import csv, html, json, re, sys
from grid import ROOT
from names import forms, ssar
J = lambda p, d=None: json.load(open(ROOT/p)) if (ROOT/p).exists() else d
S = {r['sci']: r for r in ssar()}; W = {r['n'] for r in (lambda x: x if isinstance(x, list) else x.get('sp', x.get('species')))(J('app/public/data/species.json'))}
quotes, gb, rev = J('data/curated/originals.json'), J('data/raw/gbif_text.json', {}), J('data/curated/revisions.json')
epmc, cr = J('data/raw/articles_epmc.json', {}), J('data/raw/articles_crossref.json', {}); orig = J('data/raw/articles_origin.json', {})
Y = lambda n: int((re.findall(r'\d{4}', S[n]['auth']) or [0])[0]); clean = lambda t: ' '.join(html.unescape(html.unescape(re.sub(r'<[^>]+>', '', t or ''))).split()).rstrip('.')
P = {4: 1848, 6: 1852, 7: 1854, 8: 1856, 9: 1857, 10: 1858, 11: 1859, 12: 1860, 13: 1861, 15: 1863, 17: 1865, 18: 1866, 19: 1867, 21: 1869, 23: 1871, 35: 1883, 42: 1890, 53: 1901}
BOOK = {'Long': ('T. Say, in E. James', 1823, 'Account of an Expedition from Pittsburgh to the Rocky Mountains'), 'Harl35': ('R. Harlan', 1835, 'Medical and Physical Researches'), 'Marcy': ('S. F. Baird and C. Girard', 1853, 'Reptiles, in R. B. Marcy, Exploration of the Red River of Louisiana'),
  'Stans': ('S. F. Baird and C. Girard', 1852, 'Reptiles, in H. Stansbury, Exploration and Survey of the Valley of the Great Salt Lake of Utah'), 'BG53': ('S. F. Baird and C. Girard', 1853, 'Catalogue of North American Reptiles in the Museum of the Smithsonian Institution, Part 1: Serpents'),
  'PRR10': ('S. F. Baird and others', 1859, 'Reports of Explorations and Surveys for a Railroad from the Mississippi River to the Pacific Ocean'), 'Coop': ('J. G. Cooper and G. Suckley', 1859, 'The Natural History of Washington Territory'), 'Wheel5': ('H. C. Yarrow', 1875, 'Report upon Geographical Surveys West of the One Hundredth Meridian'),
  'Holb': ('J. E. Holbrook', 1842, 'North American Herpetology, second edition'), 'Cope89': ('E. D. Cope', 1889, 'The Batrachia of North America'), 'CSh2': ('J. E. Gray', 1855, 'Catalogue of Shield Reptiles in the Collection of the British Museum, Part 1'),
  'Stej93': ('L. Stejneger', 1893, 'Annotated List of the Reptiles and Batrachians Collected by the Death Valley Expedition'), 'DB9': ('Duméril, Bibron and Duméril', 1854, 'Erpétologie Générale'), 'Shaw3': ('G. Shaw', 1802, 'General Zoology'), 'OccM12': ('F. N. Blanchard', 1924, 'Occasional Papers of the Museum of Zoology, University of Michigan'), 'OccM': ('F. N. Blanchard', 1919, 'Occasional Papers of the Museum of Zoology, University of Michigan')}
SER = {'PANSP': 'Proceedings of the Academy of Natural Sciences of Philadelphia', 'JA': 'Journal of the Academy of Natural Sciences of Philadelphia', 'LYC': 'Annals of the Lyceum of Natural History of New York', 'USNM': 'Proceedings of the United States National Museum', 'PAPS': 'Proceedings of the American Philosophical Society',
  'PCAS': 'Proceedings of the California Academy of Sciences', 'BSW': 'Proceedings of the Biological Society of Washington', 'UC': 'University of California Publications in Zoology', 'RafAm': 'American Monthly Magazine and Critical Review'}
def paper(n, v):
    """Author, year, title and place of a quoted passage; a paper's own title is used where GBIF gives one."""
    k = v['vol']; b = next((BOOK[x] for x in (k, k.rstrip('0123456789')) if x in BOOK), None); a = re.sub(r'^\(|\)$', '', S[n]['auth']); by, y = a.rsplit(',', 1) if ',' in a else (a, '')
    pub = next((p[1] for p in gb.get(n, {}).get('pub', []) if p[1]), None); t = re.search(r'(?:^|\. )((?:On|Notes?|Descriptions?|Catalogue|Synopsis|Observations|A |An |The |New |Review|Contributions?|Some|Two|Three|Reptiles|Monograph|Prodromus|Report)[^.]{12,220})\.', pub or '')
    if b: return {'by': b[0], 'y': b[1], 't': b[2]} if v['how'] == 'e' or not k.startswith('Holb') else {'by': 'J. E. Holbrook', 'y': 1842, 't': b[2], 'n': f'He first named it in {Y(n)}.' if Y(n) < 1842 else ''}
    pre = re.match(r'[A-Za-z]+', k).group(0); vol = re.sub(r'\D', '', k); j = SER.get(k) or SER[pre]
    return {'by': by.strip(), 'y': int(re.sub(r'\D', '', y) or 0), 't': clean(t.group(1)) if t else j, 'j': f'{j}, volume {vol}' if t and vol else f'Volume {vol}' if vol else ''}
BADSRC = re.compile(r'Singapore|Venezuela|Tolima|Chelonian type|checklist|Catalogue of|Annotated list', re.I); WANT = {'diagnosis': 0, 'description': 1, 'variation': 2, 'coloration': 2}
OPEN = json.load(open(ROOT/'data/curated/open_originals.json'))
def opened(n):
    """The original description, when its paper has a Creative Commons licence."""
    v = OPEN.get(n)
    if not v: return []
    a = v['by']; who = a[0] if len(a) == 1 else f'{a[0]} and {a[1]}' if len(a) == 2 else f'{a[0]} and others'; lic = 'CC0' if 'zero' in v['lic'] else ' '.join(['CC', v['lic'].split('/')[1].upper(), *v['lic'].split('/')[2:3]])
    return [{'k': 'n', 'by': who, 'y': v['y'], 't': clean(v['t']), 'j': v['j'], 'u': 'https://doi.org/' + v['doi'], 'lic': lic, 'q': '\n'.join(f'{h}. {x}' for h, x in v['parts'] if h != 'Holotype')[:9000]}]
def modern(n):
    by = {}
    for x in gb.get(n, {}).get('text', []):
        ty, src, _, lang, t = (x + [''] * 5)[:5]
        if ty.lower() in WANT and not BADSRC.search(src) and len(t) > 120: by.setdefault(src, []).append((WANT[ty.lower()], ty, x[2], clean(t) + '.'))
    out = []
    for src, L in list(by.items())[:2]:
        t = '\n'.join(c for *_, c in sorted(L))[:3200]; t = t if len(t) < 3190 else t[:t.rfind('. ') + 1]
        cit = ' '.join(p[1] or '' for p in gb[n].get('pub', [])); own = Y(n) >= 2000 and re.search(r'new|description', src, re.I) and (re.sub(r'\W', '', clean(src).lower())[:40] in re.sub(r'\W', '', cit.lower()) or not cit)
        if own: print('original?', n, S[n]['auth'], '|', src[:110])
        out.append({'k': 'n' if own else 'm', 't': clean(src), 'u': f'https://www.gbif.org/species/{L[0][2]}' if str(L[0][2]).isdigit() else None, 'q': t})
    return out
HOST = re.compile(r'https?://(?:doi\.org|pubs\.usgs\.gov|ecos\.fws\.gov|(?:www\.)?federalregister\.gov|(?:www\.)?herpconbio\.org|(?:www\.)?fws\.gov|iris\.fws\.gov|irma\.nps\.gov|research\.fs\.usda\.gov|vtechworks\.lib\.vt\.edu|digitalrepository\.unm\.edu|ttu-ir\.tdl\.org|digital\.library\.txst\.edu|hdl\.handle\.net|(?:www\.)?jstor\.org|bearworks\.missouristate\.edu|scholarworks\.uno\.edu|stars\.library\.ucf\.edu|irl\.umsl\.edu|libres\.uncg\.edu|openalex\.org)/')
GOV = re.compile(r'usgs\.gov|fws\.gov|nps\.gov|federalregister|fs\.usda\.gov|herpconbio|/10\.3133/')
def library(folder):
    """Rows of the Library index with a public address, by common name in the species tags or by name in the title."""
    rows = []; low = {S[n]['common'].lower(): n for n in S}
    for f in ('seed.csv', 'ref.csv'):
        for r in csv.DictReader(open(f'{folder}/{f}', encoding='utf-8-sig', errors='replace')):
            u, t = (r.get('source_url') or '').strip(), clean(r.get('title'))
            if not HOST.match(u) or len(t) < 12 or re.search(r'landowner|private land|incidental take|habitat conservation plan|safe harbor|conservation bank', t, re.I): continue
            m = re.match(r'^([A-Z][^\d]{2,40}?) ((?:19|20)\d\d)[a-z]? - (.+)$', t); by = [m.group(1)] if m else [a.strip() for a in re.split(r';', r.get('authors') or '') if a.strip()]
            t = m.group(3) if m else t; y = re.sub(r'\D', '', r.get('year') or '')[:4]; free = bool(GOV.search(u)) or re.match(r'open|gold|green|yes|cc', (r.get('open_access') or '').lower()) is not None
            hit = {low[x.strip().lower()] for x in re.split('[;|]', r.get('species_focus') or '') if x.strip().lower() in low}
            tl = t.lower(); named = {n for c, n in low.items() if c in tl and re.search(r'\b' + re.escape(c) + r's?\b', tl)} | {n for n, rx in RX.items() if n.split(' ')[1][:5] in tl and rx.search(t)}
            if not named and re.search(r'snake|tortoise|turtle|salamander|frog|toad|lizard|skink|newt|hellbender|alligator', tl) and re.search(r'USFWS|Recovery Plan|Critical Habitat|Finding', t): hit = set()
            rows.append((t, by, int(y) if y else None, clean(r.get('journal')), u, free, hit, named))
    return rows
RX = {n: forms(n)[1] for n in S}
GEN = sorted({f.split(' ')[0] for n in S for f in forms(n)[0]})
STATES = 'Alabama Arizona Arkansas California Colorado Connecticut Delaware Florida Georgia Idaho Illinois Indiana Iowa Kansas Kentucky Louisiana Maine Maryland Massachusetts Michigan Minnesota Mississippi Missouri Montana Nebraska Nevada Ohio Oklahoma Oregon Pennsylvania Tennessee Texas Utah Vermont Virginia Washington Wisconsin Wyoming Mexico Carolina Dakota America American Canada USA Hampshire Jersey York'.split()
def calm(t):
    if sum(c.isupper() for c in t) < .6 * sum(c.isalpha() for c in t): return t
    t = t[:1].upper() + t[1:].lower()
    return re.sub(r'\b(' + '|'.join(GEN + STATES) + r')\b', lambda m: 'USA' if m.group(1).lower() == 'usa' else m.group(1).capitalize(), t, flags=re.I)
NOISE = re.compile(r'virus|bacteri|microb|trematod|nematod|cestod|helminth|parasit|eimeri|coccid|myxo|protein|peptide|venom|toxin|enzyme|crystal|receptor|genome sequence|mitochondrial genome|toxic|cell line|neuron|muscle|retina|oocyte|spermato|anaesth|anesth|cardiac|kinase|proteom|transcriptom|metabolom|gene expression|oxidative|microplastic|freez|hepat|enzym|hormon|corticosteron|plasma|serum|blood|in vitro|pesticide|herbicide|insecticide|atrazine|glyphosate', re.I)
CORE = re.compile(r'taxonom|systemat|phylogen|phylogeo|species limit|delimit|new species|description|revision|(?:geographic|morphological|colou?r|genetic) variation|identif|key to|distribution|\brange|home range|natural history|ecology|habitat|reproduct|breeding|diet|conservation|status|population|survival|movement|larva|tadpole|\begg|\bnest|morpholog|hybrid|\bcalls?\b|calling|advertisement', re.I)
OFF = re.compile(r'\b(Bacopa|Cyprinella|Notropis|Etheostoma|Quercus|Carex|Euphorbia|butterfly|beetle|sparrow|warbler|trout|darter)\b')
def articles(n, lib):
    out = {}; rx = forms(n)[1]; ce = S[n]['common'].lower()
    def add(u, t, by, y, j, free, own):
        t = calm(clean(re.sub(r'</?[a-zA-Z][^<>]{0,40}>', '', html.unescape(html.unescape(t))))); k = re.sub(r'\W+', '', t.lower())[:70]
        if len(k) < 12 or OFF.search(t): return
        o = out.get(k)
        if o: o['f'] |= free; o['own'] |= own; return
        out[k] = {'t': t, 'a': by, 'y': y, 'j': clean(j), 'u': u, 'f': free, 'own': own}
    for t, by, y, j, u, free, hit, named in lib:
        if n in named or (n in hit and not named and len(hit) < 3): add(u, t, by, y, j, free, True)
    for src, D in ((2, orig.get(n) or {}), (0, epmc.get(n) or {}), (1, cr.get(n) or {})):
        for d, x in D.items():
            pm = x[4] if len(x) > 4 else None
            u = f'https://doi.org/{d}' if d.startswith('10.') else 'https://europepmc.org/article/' + '/'.join(d.upper().split(':', 1))
            add(u, x[0], x[1], x[2], x[3], bool(pm), src == 2)
    L = sorted(out.values(), key=lambda x: (-(2 * x['own'] + 2 * bool(CORE.search(x['t'])) - 2 * bool(NOISE.search(x['t'])) + bool(x['f'])), -(x['y'] or 0)))
    au = lambda a: '' if not a else a[0] if len(a) == 1 else f'{a[0]} and {a[1]}' if len(a) == 2 else f'{a[0]} and others'
    return [[x['t'], au([html.unescape(b) for b in x['a']]), x['y'], x['j'], x['u'].replace('https://doi.org/', 'd:'), int(x['f'])] for x in L[:150]]
if __name__ == '__main__':
    lib = library(sys.argv[1]); out = ROOT/'app/public/data/lit'; out.mkdir(exist_ok=True); tot = [0, 0, 0, 0]; none = []; names = {r for x in rev for r in x['species']} - W
    if names: print('not on the list, left out of the revision notes:', sorted(names))
    for n in sorted(W):
        if n not in S: continue
        v = quotes.get(n); q = ([{'k': v['how'], **paper(n, v), 'u': f"https://archive.org/details/{v['ia']}?q={n.split(' ')[1]}", 'q': v['text'], **({'lang': v['lang']} if 'lang' in v else {}), **({'bad': 1} if v['q'] < .72 else {})}] if v else []) + (opened(n) or modern(n))
        a = articles(n, lib); r = [{k: x[k] for k in ('says', 'status', 'who', 'year', 'title', 'journal', 'doi', 'url', 'free') if k in x} for x in rev if n in x['species']]
        json.dump({'q': q, 'r': r, 'a': a}, open(out/f"{n.replace(' ', '_')}.json", 'w'), ensure_ascii=False, separators=(',', ':')); tot[0] += bool(q); tot[1] += bool(r); tot[2] += len(a); tot[3] += bool(a)
        if not a: none.append(n)
    print(f'{len(W)} species: {tot[0]} with quotes, {tot[1]} with newer revisions, {tot[2]} article links over {tot[3]} species; none for', none[:30])
