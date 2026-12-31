"""Which paper supports which key character. -> app/public/data/evidence.json
A species' own quoted description or NatureServe diagnosis counts as support for a character only when one clause names the body part and
the same state beside each other. Clauses that compare it with another species are skipped, because the words may describe the other one.
Whatever is left has no source, and the app says so."""
import json, re, collections, html
from grid import ROOT
P = ROOT/'app/public/data'; J = json.load(open(P/'species.json')); SP, C = J['sp'], J['chars']
COL = {'black': r'black(?!ish[- ](?:brown|gr[ae]y))|jet', 'brown': r'brown|chestnut|umber|chocolate', 'red': r'\bred(?:dish)?\b|vermil+ion|crimson|scarlet|chestnut|salmon', 'orange': r'orange', 'yellow': r'yellow|\btan\b|buff|ochr', 'grey': r'gr[ae]y|\bash|slate|cinereous|plumbeous|lead[- ]colou?r', 'olive': r'olive|olivaceous', 'green': r'green|olivaceous-green', 'pale': r'pinkish|whit(?:e|ish)|pale|flesh|cream', 'pink': r'pink', 'blue': r'blue|bluish'}
PAT = {'plain': r'unicolou?r|uniform|immaculate|without (?:any )?(?:spots|markings)|unspotted|unmarked', 'spots': r'spot(?:s|ted)\b|ocell', 'bands': r'(?:cross|transverse)[- ]?(?:bands?|bars?|blotches)|\bbanded\b|annul', 'stripe': r'\bstripe[sd]?\b|\bvittat?e?\b|longitudinal (?:lines?|bands?|stripes?)|\blines?\b', 'blotch': r'blotch', 'mottle': r'mottl|marbl', 'flecks': r'fleck|specks?|speckl|punctulat', 'net': r'reticul|net-?work|lichen', 'diamond': r'diamond|rhomb|lozenge', 'saddle': r'saddle'}
UND = r'\b(?:(?:beneath|below)(?! (?:the|which|this|a|an|it|each|and behind)\b)|abdom\w+|belly|bell(?:y|ies)|vent(?:er|ral surfaces?|rally)|under(?:side|surface|neath| (?:parts|surface|side))|lower (?:surfaces?|parts)|inferior surfaces?)\b'
TOP = r'\b(?:above(?! (?:the|which|this|a|an|it|each|and behind)\b)|back|dors(?:um|al (?:surfaces?|colou?r\w*|ground|pattern)|ally)|upper (?:surfaces?|parts)|ground[- ]colou?r|body)\b'
VENT = {'pale': r'whit(?:e|ish)|pale|cream|light', 'dark': r'dark|dusky|slate|brown', 'blk': r'black(?!ish)|indigo', 'grey': COL['grey'], 'brown': r'brown', 'salt': r'salt[- ]and[- ]pepper', 'mott': PAT['mottle'], 'spot': r'\bspot', 'yel': r'yellow', 'orange': r'orange', 'red': r'\bred|vermil|crimson', 'pink': r'pink|salmon|coral', 'plain': r'immaculate|uniform|unspotted|unmarked|without (?:spots|markings)', 'check': r'checker|tessell?at', 'blot': r'blotch', 'stripe': r'\bstripe|\blines?\b', 'bars': r'\bbars?\b'}
R = {  # group -> character -> (body part, {state: words}); a body part of None means the words name it themselves
 'salamander': {'gill': (None, {'y': r'(?:external|persistent|three|bushy) (?:pairs? of )?(?:external )?(?:gills|branchi\w+)|(?:gills|branchi\w+) (?:persistent|external|present|three)'}),
  'feet': (None, {'5': r'(?:posterior|hind)[^.;]{0,40}(?:five|5)[- ](?:toe|digit)\w*|(?:toes|digits) (?:five|4[-–/ ]5)', '4': r'(?:hind|posterior)[^.;]{0,40}(?:four|4)[- ](?:toe|digit)\w*|toes 4[-–]4|four toes on (?:all|each)'}),
  'groove': (None, {'y': r'naso-?labial groove'}), 'jaw': (None, {'y': r'(?:line|stripe|bar)[^.;]{0,40}(?:from|between)(?: the)? (?:posterior )?(?:corner of the |edge of the )?(?:eye|orbit)[^.;]{0,30}(?:jaw|mouth)'}),
  'tail': (r'\btails?\b', {'rnd': r'\bround(?:ed|ish)?\b|terete|cylindrical|conical', 'keel': r'\bkeel|carinat|trigonal|triangular|knife-edged', 'fin': r'\bfin(?:ned|s)?\b', 'cons': r'constrict'}),
  'build': (r'\b(?:body|species|salamander|form|habit|build)\b', {'rob': r'stout|robust|thick|heavy', 'slim': r'slender|elongated?|slim', 'worm': r'eel-like|worm-like|vermiform', 'flat': r'depressed|flattened'}), 'dors': (TOP, PAT), 'dcol': (TOP, COL), 'vent': (UND, VENT)},
 'frog': {'pupil': (r'pupils?', {'horiz': r'horizontal', 'vert': r'vertical|erect', 'round': r'round'}), 'skin': (r'\bskin|\babove\b|\bback\b|\bdors\w+|upper surface', {'warty': r'\bwart|tubercul', 'smooth': r'smooth', 'rough': r'rough|rugose|pustul', 'granular': r'granul'}),
  'par': (r'parotoids?|paratoids?|parotids?|parotid glands?', {'none': r'\bno\b|absent|wanting|indistinct', 'oval': r'oval|ovate|ellipt|ovoid', 'round': r'\bround|circular|globular', 'kidney': r'reniform|kidney', 'triang': r'triang'}), 'crest': (r'(?:cranial |bony |supra-?orbital )?(?:crests?|ridges)', {'none': r'\bno\b|absent|without|wanting', 'strong': r'strong|prominent|well[- ]developed|elevated|high', 'weak': r'weak|low|indistinct|slight', 'boss': r'\bboss'}),
  'pads': (r'toe-?tips?|digit\w*|fingers?|toes?|dis[ck]s?', {'none': r'\bno dis[ck]s|without dis[ck]s|not dilated', 'small': r'small dis[ck]s?|slightly dilated|dis[ck]s? small', 'large': r'large dis[ck]s?|dis[ck]s? (?:very )?large|well[- ]developed dis[ck]s'}), 'fold': (r'dorso-?lateral (?:folds?|ridges?)|(?:glandular|lateral) folds?', {'none': r'\bno\b|absent|without', 'full': r'continuous|prominent|extending', 'broken': r'broken|interrupted|discontinuous|inset', 'weak': r'indistinct|weak'}),
  'eyemask': (None, {'y': r'(?:dark|black|brown) (?:mask|vitta|patch)[^.;]{0,50}(?:eye|tympan|orbit)|(?:mask|patch)[^.;]{0,30}through the eye'}), 'spade': (r'spades?|metatarsal (?:tubercle|shovel|process)|cuneiform', {'sickle': r'sickle|elongate|falciform|long', 'round': r'round|wedge|cuneiform|short'}), 'dors': (TOP, PAT), 'dcol': (TOP, COL), 'vent': (UND, VENT)},
 'turtle': {'hinge': (r'hinged?|movable|lobes?', {'1': r'(?:one|single) hinge|anterior lobe (?:only )?movable', '2': r'two hinges|both lobes|double[- ]hinged|lobes movable'}), 'keel': (r'carapace|shell|\bkeel\w*|carin\w+', {'1': r'(?:median|vertebral|single|one|dorsal|mid-?dorsal) (?:keel|carin\w+)|\bunicarinate', '3': r'(?:three|3) (?:\w+ )?(?:keel|carin|ridge)\w*|tricarinate', '0': r'keelless|without (?:a )?keel|no keel|smooth', 'knob': r'\bknobs?|tubercular|protuberan'}),
  'head': (r'\bhead|\bneck|orbit\w*|\beyes?\b|temporal', {'stripes': r'\bstripe|\blines?\b', 'spots': r'\bspot|dots?\b', 'blotch': r'blotch|postorbital (?:mark|bar|spot)|crescent', 'net': r'reticul|marbl|mottl', 'plain': r'uniform|unmarked'}), 'dors': (r'carapace|\bshell|above|scutes?|costals?|shields?', {'stripe': r'stripe|radiat|\blines?\b|\brays?\b', 'spots': r'\bspot', 'net': r'reticul|network', 'blotch': r'blotch', 'rings': r'concentric|annul', 'plain': r'uniform|immaculate|unicolou?r'}),
  'plas': (r'plastron|sternum|beneath|below', {'plain': r'immaculate|uniform|plain|unmarked|without (?:spots|markings)|(?:is )?yellow(?:ish)?(?=[,.;]|$)', 'dark': r'(?:central|dark|dusky|black) (?:figure|blotch|pattern)', 'blotch': r'blotch|black spots?', 'small': r'small|narrow|cruciform|cross'}), 'dcol': (r'carapace|\bshell|above', COL)},
 'lizard': {'limb': (None, {'0': r'limbless|legless|no (?:external )?limbs|without limbs|limbs (?:absent|wanting)'}), 'pads': (r'digits?|toes?|fingers?', {'y': r'dilat|expanded|lamellae broad'}), 'scal': (r'scales?|back|dorsal\w*|above', {'keeled': r'keel|carinat', 'spiny': r'mucronat|spinous|spiny|pointed', 'shiny': r'smooth|gloss|polished', 'granular': r'granul', 'tubercle': r'tuberc'}),
  'fold': (r'(?:lateral|gular|side|throat)?[- ]?\bfolds?\b', {'y': r'lateral|gular|present|distinct|strong'}), 'coll': (r'collars?', {'1': r'(?:one|single|a) (?:\w+ ){0,2}(?:black )?collar|black collar|collar black', '2': r'(?:two|double|pair)'}), 'belly': (UND, {'blue': r'blue', 'bars': r'\bbars?\b', 'mott': PAT['mottle'], 'yel': r'yellow', 'pink': r'pink|salmon|\bred', 'grey': COL['grey'], 'plain': r'immaculate|uniform|unmarked|whit(?:e|ish)(?=[,.;]|$)', 'spot': r'black (?:spot|blotch|patch)'}), 'patt': (TOP, {**PAT, 'bars': r'cross-?bars|tessell|checker'}), 'dcol': (TOP, COL)},
 'snake': {'rattle': (None, {'y': r'\brattle'}), 'pit': (None, {'y': r'(?:loreal |deep )?pit (?:between|in front of|present)|\bloreal pit'}), 'pupil': (r'pupils?', {'vert': r'vertical|ellipt', 'round': r'round|circular'}), 'scale': (r'scales?|dorsal (?:rows|scales)', {'keeled': r'(?<!feebly )(?<!weakly )(?<!slightly )(?<!faintly )(?:carinat|keeled)', 'weak': r'(?:feebly|weakly|slightly|faintly|obsoletely) (?:carinat|keeled)', 'smooth': r'smooth|without keels?|not (?:carinat|keeled)|perfectly plain'}),
  'anal': (r'\banal(?: (?:plate|shield|scute|scutella|scale))?|post-?abdominal scutella', {'1': r'entire|undivided|single|not divided', '2': r'(?<!un)(?<!not )divided|bifid|double'}), 'snout': (r'snout|rostral|rostrum|muzzle', {'up': r'recurved|upturned|turned up|trihedral', 'point': r'pointed|elongat'}), 'patt': (TOP, {**PAT, 'diamond': PAT['diamond'], 'blotch': r'blotch|saddle|quadrate spots|dorsal spots', 'collar': r'\bcollar|occipital ring|neck[- ]ring', 'ring3': r'\brings?\b|annul'}), 'belly': (UND, {**VENT, 'dark': r'dark|dusky|slate', 'ring': r'encircl|\brings?\b|annul'}), 'dcol': (TOP, COL), 'rows': (None, {})}}
OTHER = re.compile(r'(?i)\b(?:tail|head|throat|chin|neck|limbs?|legs?|feet|sides?|flanks?|lips?|labials?|eyes?|iris|tongue|gular|beneath|below|abdom\w+|belly|venter|above|back|dorsum|plastron|carapace|sternum|snout|occiput|temples?|toes?|fingers?|young|juveniles?|larva\w*)\b')
CMP = re.compile(r'(?i)distinguish|differ|whereas|unlike|instead of|versus|\bvs\b|compared|rather than|resembl|\bthan (?:in|that|those)|(?:from|in|of|to) [A-Z]\. [a-z]{3,}|young|juvenile|larva|hatchling|tadpole|eggs?\b')
NEG = re.compile(r'(?i)\b(?:not|never|lacks?|lacking|without|no|absent|wanting)\b')
def clauses(t):
    t = re.sub(r'<[^>]+>', '', html.unescape(t)); t = re.sub(r'\s+', ' ', t)
    for s in re.split(r'(?<=[a-z)\]”"0-9])[.;](?=\s)|[—]', t):
        s = s.strip(' ,.;:')
        if 12 < len(s) < 420: yield s
def hit(cl, body, rx, st):
    if CMP.search(cl) or re.search(r'(?i)\binch|\d lines|lines? long|\bmm\b.*\bmm\b', cl): return None
    for m in re.finditer('(?i)(?<![a-z])(?:'+rx+')', cl):
        if NEG.search(cl[max(0, m.start()-22):m.start()]) and not re.match(r'(?i)no|with|not|un|im|key', m[0]): continue
        if body is None: return m
        for b in re.finditer('(?i)'+body, cl):
            if b.start() <= m.start() < b.end() and b.end() >= m.end(): continue
            a, z = (b.end(), m.start()) if b.end() <= m.start() else (m.end(), b.start())
            if z-a > 45: continue
            if OTHER.search(cl[a:z]): continue
            # "tail brown above, belly yellow": a new part named just before the body word owns it
            return m
    return None
def trim(cl, m):
    if len(cl) <= 230: return cl
    a, z = max(0, m.start()-115), min(len(cl), m.end()+115)
    while a and cl[a-1] != ' ': a -= 1
    while z < len(cl) and cl[z-1] != ' ': z += 1
    return ('… ' if a else '')+cl[a:z].strip()+(' …' if z < len(cl) else '')
# Characters that hold for a whole family, from AmphibiaWeb's family pages (CC BY-NC 4.0)
FAM = {('Plethodontidae', 'groove', 'y'): 'naso-labial groove present', 
 ('Sirenidae', 'gill', 'y'): 'external gills', ('Proteidae', 'gill', 'y'): 'external gills present', ('Amphiumidae', 'feet', 'tiny'): 'Highly reduced limbs', ('Hylidae', 'pupil', 'horiz'): 'horizontal pupils', ('Ascaphidae', 'pupil', 'vert'): 'pupil vertically elliptical'}
src, no, out, N = [], {}, {}, collections.Counter()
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
            if w and not any(e[0] == st for e in E.get(ch, [])): E.setdefault(ch, []).append([st, sid(['AmphibiaWeb', s['f']+' family account', 'CC BY-NC 4.0', f"https://amphibiaweb.org/lists/{s['f']}.shtml"]), w, 2])
    for ch in E: N[s['g'], ch] += 1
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
out = {n: E for n, E in out.items() if E}
used = sorted({e[1] for E in out.values() for L in E.values() for e in L}); ren = {a: b for b, a in enumerate(used)}
for E in out.values():
    for L in E.values():
        for e in L: e[1] = ren[e[1]]
json.dump({'src': [src[i] for i in used], 'sp': out}, open(P/'evidence.json', 'w'), ensure_ascii=False, separators=(',', ':'))
tot = sum(len([c for c in s['t'] if c in R.get(s['g'], {})]) for s in SP); print('species', len(out), 'of', len(SP), 'character entries', sum(N.values()), 'of', tot, 'sources', len(used)); print(N.most_common())
