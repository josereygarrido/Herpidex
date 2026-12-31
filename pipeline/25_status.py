"""Conservation status and life-history notes from NatureServe Explorer (CC BY 4.0), federal listings from USFWS ECOS, and State Wildlife
Action Plan lists from the USGS SGCN database. -> app/public/data/status.json, app/public/data/background.json"""
import json, re, csv, html, collections, datetime
from grid import ROOT, CONUS
P = ROOT/'app/public/data'; SP = json.load(open(P/'species.json'))['sp']; syn = json.load(open(ROOT/'data/curated/range_rules.json'))['synonyms']
ST = {**{r['source_state']: r['source_state_initials'] for r in csv.DictReader(open(ROOT/'data/raw/sgcn_species_all_records.csv', encoding='utf-8', errors='replace'))}}
def clean(t): return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<br ?/?>', ' ', re.sub(r'</?[ibu]>|</?em>|</?a[^>]*>', '', t or '')))).strip()
def clip(t, n):
    t = clean(t)
    if len(t) <= n: return t
    c = t[:n]; k = max((m.end() for m in re.finditer(r'[a-z)\]]\. (?=[A-Z])', c)), default=0); return c[:k].strip() if k > 60 else c[:c.rfind(' ')]+' …'
# federal: exact species, its subspecies and named populations
# names the ESA list still uses for species of this app, checked by eye against every listed amphibian and reptile
OLD = {'Eumeces egregius': 'Plestiodon egregius', 'Neoseps reynoldsi': 'Plestiodon reynoldsi', 'Gambelia silus': 'Gambelia sila', 'Rana chiricahuensis': 'Lithobates chiricahuensis', 'Rana sevosa': 'Lithobates sevosus',
       'Bufo houstonensis': 'Anaxyrus houstonensis', 'Batrachoseps aridus': 'Batrachoseps major aridus'}
OLD['Lampropeltis extenuat'] = 'Lampropeltis extenuata'
ELSEWHERE = {'Trachemys scripta callirostris', 'Caiman crocodilus apaporiensis'}   # subspecies that never occur in the US
US_ONLY = {'Caretta caretta': 'Northwest Atlantic|North Pacific', 'Chelonia mydas': 'the North Atlantic|East Pacific', 'Crocodylus acutus': r'^U\.S\.A'}   # listings by population: only those of the lower 48
E = collections.defaultdict(list)
for cn, sn, st, desc, date in json.load(open(ROOT/'data/raw/ecos.json'))['data']:
    if not sn or st not in ('Endangered', 'Threatened', 'Proposed Threatened', 'Proposed Endangered', 'Under Review', 'Similarity of Appearance (Threatened)', 'Candidate', 'Recovery'): continue
    v = re.sub(r'\(=[^)]*\)\s*', '', sn['value']); w = v.split()
    if v in ELSEWHERE or any(k == ' '.join(w[:2]) and not re.search(q, desc or '') for k, q in US_ONLY.items()): continue
    old = v; v = next((v.replace(k, x, 1) for k, x in OLD.items() if v.startswith(k)), v); w = v.split()
    if len(w) > 1: E[' '.join(w[:2])].append([st, v if len(w) > 2 else '', clean(desc) or '', date or '', sn['url']])
# action plans: the newest list of each state
rows = list(csv.DictReader(open(ROOT/'data/raw/sgcn_species_all_records.csv', encoding='utf-8', errors='replace'))); new = collections.defaultdict(int)
for r in rows: new[r['source_state_initials']] = max(new[r['source_state_initials']], int(r['source_year']))
G = collections.defaultdict(dict)
GENUS = {'Coluber': 'Masticophis', 'Rana': 'Lithobates', 'Bufo': 'Anaxyrus', 'Hyla': 'Dryophytes', 'Eumeces': 'Plestiodon', 'Cnemidophorus': 'Aspidoscelis', 'Elaphe': 'Pantherophis', 'Clemmys': 'Glyptemys', 'Regina': 'Liodytes'}
for r in rows:   # a state's own name counts as well as the checked one, and older genera are tried too
    y = int(r['source_year']); s = r['source_state_initials']
    if s not in CONUS or y != new[s]: continue
    for k in ('validated_scientific_name', 'source_scientific_name', 'source_scientific_name_edited', 'process_scientific_name_cleaned'):
        w = re.sub(r'\([^)]*\)', ' ', r[k] or '').split()
        if len(w) < 2 or not w[1].isalpha() or w[1] in ('sp', 'spp'): continue
        sub = int(len(w) > 2 and w[2].isalpha() and w[2].islower() and w[2] not in ('ssp', 'subsp', 'pop', 'population', 'complex'))
        for g in {w[0], GENUS.get(w[0], w[0])}: n = f'{g} {w[1].lower()}'; G[n][s] = min(G[n].get(s, 9), sub)
out, bg, none = {}, {}, []
RANK = re.compile(r'^(?:S|N|G|T)?')
for s in SP:
    n = s['n']; o = {}; names = [n, *syn.get(n, [])]; f = ROOT/'data/raw/natureserve'/(n.replace(' ', '_')+'.json')
    if f.exists():
        d = json.load(open(f)); g = d.get('speciesGlobal') or {}
        o['g'] = d.get('grank') or ''; o['gy'] = (d.get('grankReviewDate') or '')[:4]; o['u'] = d['nsxUrl']
        if d['scientificName'] != n: o['as'] = d['scientificName']
        if d.get('iucn'): o['i'] = d['iucn']['iucnCode']
        for N in d.get('elementNationals', []):
            if N['nation']['isoCode'] != 'US': continue
            o['nr'] = N.get('nrank') or ''
            q = {x['subnation']['subnationCode']: x['srank']+('*' if (x.get('speciesSubnational') or {}).get('exotic') else '') for x in N.get('elementSubnationals') or [] if x['subnation']['subnationCode'] in CONUS and x.get('srank')}
            if q: o['s'] = q
        if g.get('interpretedUsesa'): o['es'] = g['interpretedUsesa']
        c = d.get('speciesCharacteristics') or {}; b = {}
        for k, v, m in (('desc', 'diagnosticCharacteristics', 1100), ('hab', 'habitatComments', 700), ('rep', 'reproductionComments', 700), ('eco', 'ecologyComments', 500)):
            if len(clean(c.get(v))) > 30: b[k] = clip(c[v], m)
        ph = clean((d.get('animalCharacteristics') or {}).get('animalPhenologyComments'))
        if len(ph) > 30: b['phe'] = clip(ph, 400)
        if len(clean(d.get('taxonomicComments'))) > 40: b['tax'] = clip(d['taxonomicComments'], 900)
        if b:
            t = ' '.join(b.values()); R = []
            for r in d.get('references') or []:
                a, y = (r.get('shortCitationAuthor') or '').split(' et al')[0].split(' and ')[0].strip(' .'), str(r.get('shortCitationYear') or '')
                if a and y and re.search(re.escape(a)+r'[^()]{0,40}?'+y, t): R.append(clean(r['citation']))
            b['u'] = d['nsxUrl']; b['by'] = clean(d.get('conservationStatusFactorsEditionAuthors') or '')
            if R: b['ref'] = R[:14]
            if d['scientificName'] != n: b['as'] = d['scientificName']
            bg[n] = b
    else: none.append(n)
    L = [x for x in E.get(n, [])] or [x+[m] for m in names[1:] for x in E.get(m, []) if x[0] in ('Endangered', 'Threatened') and s['r'].get('k') != 'old'][:4]
    if L: o['f'] = L
    for m in names:
        if m in G and (m == n or s['r'].get('k') != 'old'): o['w'] = {**G[m], **o.get('w', {})}
    if o: out[n] = o
for n, (x, by, u) in json.load(open(ROOT/'data/curated/habitat.json')).items():   # habitat where NatureServe has none, in our words, with the page
    if 'hab' not in bg.get(n, {}): bg.setdefault(n, {})['hs'] = [x, by, u]
json.dump({'date': datetime.date.today().isoformat(), 'swap': {k: v for k, v in sorted(new.items()) if k in CONUS}, 'law': json.load(open(ROOT/'data/curated/state_law.json')), 'names': json.load(open(ROOT/'data/curated/names.json')), 'sp': out}, open(P/'status.json', 'w'), ensure_ascii=False, separators=(',', ':')); json.dump(bg, open(P/'background.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('status', len(out), 'S ranks', sum('s' in o for o in out.values()), 'IUCN', collections.Counter(o.get('i') for o in out.values()), 'federal', sum('f' in o for o in out.values()), 'plans', sum('w' in o for o in out.values()), 'background', len(bg)); print('no NatureServe record', none)
