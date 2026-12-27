"""The checked passages from old descriptions. -> data/curated/originals.json
16_originals.py proposes passages; the ones kept were read against the species by hand and stored in PICKS (species -> volume, start, whether it is the original).
Holbrook 1842 is found by plate number, because the machine reading of its headings is poor. All of it was published before 1931, so it is in the public domain in the US."""
import importlib, json, re, sys
from grid import ROOT
from names import ssar
O = importlib.import_module('16_originals'); S = {r['sci']: r for r in ssar()}
OUT = ROOT/'data/curated/originals.json'
# Holbrook's plates: volume, plate -> species (o = his own new species, e = an early account of a species named by someone else)
PLATES = {'Terrapene carolina': 'Holb1 II e', 'Trachemys scripta': 'Holb1 V e', 'Malaclemys terrapin': 'Holb1 XII e', 'Graptemys pseudogeographica': 'Holb1 XV e', 'Kinosternon subrubrum': 'Holb1 XXI e',
  'Apalone ferox': 'Holb2 I e', 'Apalone mutica': 'Holb2 II e', 'Dermochelys coriacea': 'Holb2 VI e', 'Alligator mississippiensis': 'Holb2 VII|VIZ e', 'Aspidoscelis sexlineatus': 'Holb2 XV e', 'Plestiodon laticeps': 'Holb2 XVI e',
  'Crotalus horridus': 'Holb3 I e', 'Crotalus oreganus': 'Holb3 III o', 'Agkistrodon piscivorus': 'Holb3 VII e', 'Drymarchon couperi': 'Holb3 XVI o', 'Lampropeltis triangulum': 'Holb3 XV e', 'Lampropeltis rhombomaculata': 'Holb3 XXIII o', 'Lampropeltis elapsoides': 'Holb3 XXV[nI]+ o', 'Cemophora coccinea': 'Holb3 XXX e', 'Sistrurus catenatus': 'Holb3 VI e',
  'Opheodrys aestivus': 'Holb4 III e', 'Thamnophis saurita': 'Holb4 IV e', 'Nerodia sipedon': 'Holb4 VI e', 'Nerodia taxispilota': 'Holb4 VII[IJ] o', 'Thamnophis sirtalis': 'Holb4 XI e', 'Pseudacris crucifer': 'Holb4 XXXIV e',
  'Anaxyrus terrestris': 'Holb5 I e', 'Anaxyrus quercicus': 'Holb5 III o', 'Eurycea guttolineata': 'Holb5 VII o', 'Pseudotriton ruber': 'Holb5 LY|IX e', 'Plethodon cinereus': 'Holb5 XL|XI e', 'Desmognathus auriculatus': 'Holb5 XII o', 'Notophthalmus viridescens': 'Holb5 XVII e', 'Ambystoma opacum': 'Holb5 XXIII e', 'Ambystoma maculatum': 'Holb5 XXII e'}
SPOTS = {'Anaxyrus nelsoni': ('Stej93', 585457, 'o'), 'Regina grahamii': ('Coop', 1419933, 'e'), 'Thamnophis radix': ('Coop', 1418491, 'e'), 'Lampropeltis calligaster': ('Holb3', 102055, 'e'), 'Lampropeltis zonata': ('BG53', 333770, 'e'), 'Tantilla planiceps': ('BG53', 334712, 'e'), 'Micrurus tener': ('BG53', 67860, 'o')}
WRONG = {'Crotalus ornatus', 'Lithobates grylio', 'Chrysemys dorsalis', 'Desmognathus fuscus', 'Desmognathus intermedius', 'Heterodon simus', 'Lithobates pipiens', 'Sistrurus miliarius', 'Pseudotriton montanus', 'Sauromalus ater'}
NEXT = re.compile(r'^\W*(?:\d{1,3}\W+)?[A-Z][\w.’]+\.? [\w.’]{4,}[ ,.]{1,3}(?:B\. ?(?:&|and) ?G|nob|nov|new sp|n\. sp|sp\. n|Baird|Girard|Cope|Kennicott|Hallowell|Say\b)')
CH = re.compile(r'(?i)\bCh[ao]rac?ters?[.,] ')

def holbrook(spec):
    k, pl, how = spec.split(); t = O.vol(k); ms = list(CH.finditer(t))
    for i, m in enumerate(ms):
        if not re.search(r'(?:P[li][a-z]+|Piatt|Plctte) (?:' + pl + r')[.\s*]*$', t[max(0, m.start() - 40):m.start()].strip()): continue
        end = next((x.start() - 150 for x in ms[i+1:] if re.search(r'P[li][a-z]+ [A-Z]+[.*\s]*$', t[max(0, x.start() - 30):x.start()].strip())), m.start() + 9000)
        c = O.clean(t[m.start():min(end, m.start() + 9000)]); d = re.search(r'\bDesc[a-z]{5,7}[.,]', c); s = re.search(r'\bSynon[yv]m\w*[.,]', c)
        if d and s and s.start() < d.start(): c = c[:s.start()].strip() + '\n' + c[d.start():]
        return how, k, m.start(), c
    return None

# words that begin the next account or an unrelated passage on the same page, found by reading each quote to its end
STOP = {'Acris gryllus': '6. Rana* mgrita', 'Dryophytes versicolor': 'The animals comprised in the division', 'Ambystoma tigrinum': 'cies of the genus Saurus', 'Anaxyrus microscaphus': 'Phiynosoma douglassii', 'Aneides lugubris': 'The Committee on Dr', 'Aspidoscelis gularis': 'VI. LYGOSOMA', 'Aspidoscelis tigris': 'Genus Crotaphytus', 'Crotalus ruber': 'Locality. From whom', 'Crotaphytus collaris': 'Rocky Mountains. 253', 'Gastrophryne olivacea': 'Ambystoma luriddm',
  'Hypsiglena chlorophaea': 'Tachymenis Wiegmann', 'Lampropeltis zonata': 'planiceps', 'Tantilla planiceps': 'Genus CHAR', 'Lithobates sylvaticus': '4, Rana* pumila', 'Nerodia cyclopion': 'GENRE. CORONELLE', 'Pantherophis obsoletus': 'Rocky Mountains. 141', 'Thamnophis proximus': '188 Expedition to the', 'Scincella lateralis': 'Dr. James and Lieut. Swift', 'Sistrurus tergeminus': 'On the 5th July',
  'Anaxyrus cognatus': 'Arrapaho war-party', 'Phrynosoma modestum': 'TiXERE were', 'Phrynosoma mcallii': 'Descriptions of New Species of Reptiles from Oregon', 'Scaphiopus holbrookii': 'Engystoma Carolinensis', 'Sceloporus woodi': 'New Snapping Turtle and', 'Tantilla coronata': 'Vertical plate subhexagonal, much shorter than in T. coronata', 'Tantilla nigriceps': 'DIADOPHIS Baird', 'Trimorphodon vilkinsonii': 'I. Scales in 21 rows',
  'Xantusia henshawi': 'Proceedings National Museum, Vol', 'Dicamptodon ensatus': 'HYNOBIID', 'Necturus maculosus': 'JVblttr', 'Ambystoma californiense': 'ANAIDES LUGUB', 'Masticophis taeniatus': 'BUFO WOODHOUSII', 'Pantherophis emoryi': 'OPHIBOLUS EVANSII', 'Carphophis vermis': 'Cetuta Heten', 'Lithobates capito': 'TELMATOBIUS', 'Nerodia rhombifer': 'Tropidonotus transversus', 'Xantusia vigilis': 'Family LACERTID', 'Actinemys marmorata': 'riptidns of neio', 'Trimorphodon lambda': 'III. Scales in 23', 'Plethodon vandykei': 'reprint is issued'}
SECOND = re.compile(r'\b(?:Sp|Spec|Gen|Specific) ?[.c] ?[Cc][hu]\w*\.|\bGenus [A-Z]')
HEAD = re.compile(r'BULLETIN 34|NATIONAL MU\.?SEUM|PROCEEDINGS OF THE|BATRACHIA OF NORTH')
SHORT = re.compile(r'(?:^|[\s("])(?:[A-Z]\w{0,2}|[Nn]os?|Drs|Calif|pp?|vol|var|fig|[a-z])\.$')
def cut(c, k, n=''):
    """Stops at the next species' heading and at a full sentence."""
    holb = k.startswith('Holb')
    if n in STOP and STOP[n] in c: i = c.index(STOP[n]); c = c[:max(c.rfind('\n', 0, i), c.rfind('. ', 0, i) + 1, 0)]
    if not holb:
        m = list(SECOND.finditer(c)); m = [x for x in m if x.start() > 200][:1]
        if m and (len(SECOND.findall(c[:200])) or 'Genus' in m[0].group(0) or m[0].group(0).startswith('Gen')): i = m[0].start(); c = c[:max(c.rfind('\n', 0, i), c.rfind('. ', 0, i) + 1)]
    L, z = [x.strip() for x in c.split('\n')], 0
    for i, x in enumerate(L):
        if z > 160 and not holb and k != 'LYC3' and (NEXT.search(x) or k in ('BG53', 'PANSP7', 'PANSP10', 'PRR10', 'Coop') and re.match(r'\W{0,2}\d{1,3}[.*,] ?[A-Z£][^\d]{12}', x)): L = L[:i]; break
        z += len(x)
    c = '\n'.join(x for x in L if len(re.findall('[A-Za-z]', x)) > len(x) * .55 and not HEAD.search(x))[:2600].strip()
    if len(c) > 2580 or c[-1:] not in '.”"': c = c[:max(c.rfind('. '), c.rfind('.\n'), -1) + 1] or c
    while SHORT.search(c[-12:]) and max(c.rfind('. ', 0, -2), c.rfind('.\n', 0, -2)) > 180: c = c[:max(c.rfind('. ', 0, -2), c.rfind('.\n', 0, -2)) + 1]
    return c

if __name__ == '__main__':
    P = json.load(open(sys.argv[1])) if len(sys.argv) > 1 else {}; keep = {}
    for n, (g, b) in P.items():
        if n not in WRONG: keep[n] = ['o' if g == 'orig' else 'e', b[1], b[2], b[4]]
    for n, sp in PLATES.items():
        x = holbrook(sp)
        if x: keep[n] = list(x)
        else: print('plate not found', n, sp)
    for n, (k, at, how) in SPOTS.items(): keep[n] = [how, k, at, O.clean(O.vol(k)[at:at + 3200])]
    out = {}
    for n in sorted(keep):
        how, k, at, c = keep[n]; c = cut(c, k, n)
        if n not in S or len(c) < 200: print('dropped', n, len(c)); continue
        m = json.load(open(ROOT/f'data/raw/ia/{k}.json')); lat = len(re.findall(r'(?i)\b(?:corpore|cauda|supra|subtus|testa|capite|dorso|abdomine|maculis|lineis|nigro|pedibus|fusc[oa]|albo|flavis|atra)\b', c[:900]))
        out[n] = {'how': how, 'vol': k, 'at': at, 'ia': m['id'], 'q': round(O.quality(c), 2), **({'lang': 'French'} if k == 'DB9' else {'lang': 'Latin'} if lat >= 4 else {}), 'text': c}
    json.dump(out, open(OUT, 'w'), ensure_ascii=False, indent=0, sort_keys=True)
    print(len(out), 'originals', sum(v['how'] == 'o' for v in out.values()), 'low quality', [n for n, v in out.items() if v['q'] < .72])
