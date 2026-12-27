"""Finds each species' original description in public-domain scans (data/raw/ia) by its heading, and copies the passage.
Writes data/derived/originals_auto.json: name -> [score, source key, start, end, text]. Passages are then checked by eye (data/curated/originals.json)."""
import json, re, sys, unicodedata
from grid import ROOT
from names import ssar
IA = ROOT/'data/raw/ia'
P = {3:(1846,47),4:(1848,49),5:(1850,51),6:(1852,53),7:(1854,55),8:(1856,56),9:(1857,57),10:(1858,59),11:(1859,59),12:(1860,60),13:(1861,61),15:(1863,63),16:(1864,64),17:(1865,65),18:(1866,66),19:(1867,68),20:(1868,69),21:(1869,69),23:(1871,71),24:(1872,72),35:(1883,83),38:(1886,86),41:(1889,89),42:(1890,90),43:(1891,91),44:(1892,92),53:(1901,1),55:(1903,3),61:(1909,9)}
YR = {**{f'PANSP{v}': (a, a//100*100+b) for v, (a, b) in P.items()}, 'BG53':(1853,1853),**{f'Holb{i}':(1836,1842) for i in range(1,6)},'LYC1':(1824,1825),'LYC3':(1828,1836),'LYC5':(1850,1852),'JA1':(1817,1818),'JA2':(1821,1822),'JA3':(1823,1824),'JA4':(1824,1825),'JA5':(1825,1827),'JA6':(1827,1831),'JA8':(1839,1842),'Cope89':(1889,1889),'Stej93':(1893,1893),'Agas':(1857,1857),'Long1':(1822,1823),'Long2':(1822,1823),'Harl35':(1835,1835),'MexB':(1857,1859),'MexB3':(1857,1859),'PRR10':(1857,1859),'PRR12':(1859,1860),'Wied1':(1838,1839),'Wied2':(1838,1841),'Linn58':(1758,1758),'Linn66':(1766,1766),'Latr2':(1801,1802),'Latr3':(1801,1802),'Latr4':(1801,1802),'DB9':(1854,1854),'Shaw3':(1802,1802),'Shaw33':(1802,1802),'Sit':(1853,1854),'Marcy':(1852,1854),'Stans':(1852,1853),'Esch':(1829,1833),'Raf':(1817,1818),'RafAm':(1817,1818),
'PAPS17':(1877,1878),'PAPS18':(1878,1880),'PAPS20':(1881,1883),'PAPS22':(1884,1885),'PAPS23':(1885,1886),'B17':(1880,1880),'Wheel5':(1875,1875),'NAF3':(1890,1890),'Schoep':(1792,1801),'PCAS25':(1895,1896),'PCAS26':(1896,1897),'PCAS24':(1893,1895),'PCAS23':(1890,1892),'PCAS33':(1901,1905),'PCAS34':(1905,1906),'PCAS43':(1908,1913),'PCAS46':(1916,1916),'PCAS410':(1920,1922),'PCAS5':(1873,1875),'PCAS1':(1854,1857),'PCAS2':(1858,1862),'UC12':(1913,1916),'UC17':(1916,1918),**{f'BSW{v}':(1887+v,1887+v) for v in range(13,34)},'CSh2':(1855,1856),'CTort':(1844,1845),'Coop':(1859,1861),'KS':(1919,1921),'AJS7':(1849,1849),'AJS1':(1824,1825),'AJS11':(1826,1827),'OccM':(1918,1920),'OccM1':(1913,1916),'OccM3':(1917,1919),'OccM9':(1921,1922),'OccM12':(1923,1925),'Copeia1':(1913,1917),'Copeia2':(1917,1919),'DB8':(1841,1841),'DB71':(1854,1854),'DB72':(1854,1854),'DB5':(1839,1839),'JA21':(1847,1850),'JA22':(1850,1854),'JA23':(1855,1858),'JA26':(1866,1869),'JA28':(1874,1881),'Schn1':(1799,1799),'Schn2':(1801,1801),'Daud2':(1801,1802),'Daud3':(1802,1802),'Daud6':(1802,1803),'Daud7':(1803,1803),'BSNH1':(1841,1844),'BSNH3':(1848,1851),'JBNH':(1845,1847),
**{f'USNM{v}':(1877+v,1878+v) for v in range(1,49)}}
WORDS = set(w.strip().lower() for w in open('/usr/share/dict/words'))
ok = lambda w: w in WORDS or any(w.endswith(x) and (w[:-len(x)] in WORDS or w[:-len(x)]+'e' in WORDS or w[:-len(x)]+'y' in WORDS) for x in ('s', 'es', 'ed', 'ly', 'ing', 'd', 'ies', 'er', 'est'))
DESC = re.compile(r'\b(head|scales?|tail|body|colou?r|beneath|above|belly|abdomen|spots?|spotted|inches|plates?|legs?|throat|digits?|fingers|toes|skin|teeth|snout|back|dorsal|black|brown|white|yellow|stripe|length|lines|carapace|shell|sternum|shields|labials?|gular|plastron|eye|eyes|tympanum|limbs?|gastrosteges|type|cauda|corpus|supra|subtus|squamis|caput|abdomine|t[eê]te|queue|corps|ventre|dessus|dessous|écailles|kopf|schwanz|rücken|schuppen|farbe|flecken)\b', re.I)
NEW = re.compile(r'\b(n\.? ?s\.?|nov\.?|new species|sp\. ?n|nob(is|\.)|mihi|B\. *(&|and) *G|Baird|Girard|Cope|Holbrook|Hallowell|Kennicott|Stejneger|LeConte|Le Conte|Agassiz|Ag\.|Say|Green|Harlan|Daud|Gray|Camp|Dunn|Van Denburgh|Baur|Type)\b')
def load(k):
    f = IA/(k+'.txt')
    if not f.exists(): return None
    t = f.read_text(errors='replace'); t = re.sub(r'[ \t]+', ' ', t); return re.sub(r' ?\n ?', '\n', t)
CACHE = {}
def vol(k):
    if k not in CACHE: CACHE[k] = load(k)
    return CACHE[k]
JUNK = re.compile(r'^(\W*\d*\W*[A-Z][A-Z .,&’\'\-—]{5,}\W*\d*\W*|\W*\d{1,4}\W*|\W*1[78]\d\d\.?\]?\W*|\W*\[\w+\.?,?\W*|.{0,3})$')
def clean(p):
    L = [l for l in p.split('\n')]; keep = []
    for i, l in enumerate(L):
        if i and JUNK.match(l.strip()) and l.strip(): continue
        keep.append(l.strip())
    t = '\n'.join(keep); t = re.sub(r'(\w)[¬\-]\s*\n+\s*([a-zà-ü])', r'\1\2', t); t = re.sub(r'([^.:;!?\s\]])\s*\n\s*\n+\s*([a-z(])', r'\1 \2', t); t = re.sub(r'\n{2,}', '\x00', t); t = t.replace('\n', ' ').replace('\x00', '\n'); t = re.sub(r' +([,;:.])', r'\1', t)
    return re.sub(r' {2,}', ' ', t).strip()
def quality(t):
    w = re.findall(r"[a-z]{4,}", t); return sum(map(ok, w)) / max(1, len(w))
HEAD = re.compile(r'\n\s*\n\W{0,3}(?:\d{1,3}\W{1,3})?(?:(?:[A-Z][A-Za-zæœ]{3,}|[A-Z]\.) [a-zæœ]{4,}(?: ?[,.] ?(?:—|-|[A-Z]|n\.|sp\.|nov)| ?\(|\n\n)|[A-Z]{4,}[ .][A-Z]{4,}[ .,])')
import difflib
def near(w, e):
    w = w.lower().replace('æ', 'ae').replace('œ', 'oe').strip('.,')
    if w[:4] == e[:4] and abs(len(w)-len(e)) < 3 and w[:len(e)-2] == e[:-2]: return 1
    return len(w) > 3 and abs(len(w)-len(e)) < 3 and (w[:1] == e[:1] or w[-3:] == e[-3:]) and difflib.SequenceMatcher(None, w, e).ratio() >= .82
# genera these animals were first described in, by group, so that birds and shells with the same epithet are left out
OLDG = {'frog': 'Rana Bufo Hyla Hylodes Acris Chorophilus Pseudacris Litoria Scaphiopus Spea Engystoma Gastrophryne Hypopachus Helocaetes Lithodytes Syrrhophus Eleutherodactylus Leptodactylus Cystignathus Hylorina Ascaphus Microhyla Pternohyla Smilisca Calamita Rhinophrynus Rhinophryne Bombinator Epirhexis Incilius Hyliola Chaunus Lithobates Pelobates',
'salamander': 'Salamandra Triton Triturus Ambystoma Amblystoma Desmognathus Leurognathus Plethodon Spelerpes Pseudotriton Eurycea Gyrinophilus Manculus Batrachoseps Aneides Autodax Anaides Hydromantes Spelerpes Necturus Menobranchus Siren Sirena Pseudobranchus Amphiuma Murenopsis Muraenopsis Cryptobranchus Menopoma Notophthalmus Diemyctylus Hemidactylium Desmodactylus Typhlotriton Typhlomolge Ensatina Heredia Taredia Taricha Rhyacotriton Dicamptodon Stereochilus Ommatotriton Proteus Lacerta Rhyacosiredon Haldea Stereocheilus Chondrotus Xiphonura Triturus Tarentola Molge Hydromantes Bolitoglossa',
'snake': 'Coluber Crotalus Crotalophorus Sistrurus Caudisona Agkistrodon Ancistrodon Toxicophis Trigonocephalus Boa Elaps Micrurus Heterodon Ophibolus Lampropeltis Scotophis Elaphe Elaphis Pituophis Pityophis Masticophis Bascanion Bascanium Dryadophis Leptophis Salvadora Georgia Drymarchon Spilotes Eutainia Eutaenia Tropidonotus Nerodia Natrix Regina Storeria Tropidoclonium Tropidoclonion Virginia Haldea Celuta Carphophis Celestus Brachyorrhos Calamaria Diadophis Sonora Contia Homalosoma Rhinostoma Rhinocheilus Cemophora Tantilla Homalocranion Homalocranium Farancia Abastor Hydrops Helicops Hypsiglena Leptodeira Sibon Dipsas Trimorphodon Chilomeniscus Chionactis Gyalopion Ficimia Phyllorhynchus Phimothyra Rena Stenostoma Siagonodon Leptotyphlops Charina Wenona Lichanura Tortrix Coniophanes Taeniophis Rhadinaea Dromicus Seminatrix Tropidonote Arizona Osceola Cyclophis Chlorosoma Opheodrys Herpetodryas Psammophis Dendrophis Coronella Vipera Cenchris Scytalus Drymobius Oxybelis Thamnophis Procinura Lamprosoma Ophthalmidium Aipysurus Lycodon Anguis Microps Clonophis Ischnognathus Aploaspis Conophis Potamophis Adelophis Crotaphis Ogmius Stilosoma Zamenis Dryinus Tropidoclonium Entaenia Psammophis',
'lizard': 'Lacerta Anolis Anolius Sceloporus Tropidolepis Uta Phrynosoma Agama Tapaya Anota Holbrookia Cophosaurus Callisaurus Uma Crotaphytus Gambelia Dipsosaurus Dipso-saurus Sauromalus Euphryne Urosaurus Cnemidophorus Ameiva Eumeces Plestiodon Lamprosaurus Scincus Oligosoma Lygosoma Leiolopisma Mocoa Neoseps Elgaria Gerrhonotus Tropidolepis Tropidogerrhon Barisia Cordylus Ophisaurus Anniella Xantusia Zablepsis Coleonyx Sphaerodactylus Phyllodactylus Diplodactylus Stenodactylus Heloderma Rhineura Lepidosternon Lepidosternum Homalonotus Egernia Verticaria Streptosaurus Petrosaurus Cyclura Anguis Xerobates Batrachosoma Doliosaurus Chamaeleo Stellio Gecko',
'turtle': 'Testudo Emys Chrysemys Pseudemys Ptychemys Trachemys Graptemys Malacoclemmys Malaclemys Terrapene Cistudo Cistuda Clemmys Nanemys Calemys Glyptemys Actinemys Chelopus Deirochelys Trionyx Aspidonectes Platypeltis Amyda Apalone Gymnopus Cinosternum Kinosternon Kinosternum Thyrosternum Ozotheca Goniochelys Aromochelys Sternotherus Sternothaerus Cinosternon Chelydra Chelonura Macrochelys Gypochelys Emysaurus Xerobates Gopherus Chelonia Thalassochelys Lepidochelys Eretmochelys Sphargis Caretta Platythyra Tryonix Terrapene Onychotria Heteroclemmys',
'crocodilian': 'Crocodilus Crocodylus Alligator'}
OLDG = {k: {x.lower() for x in v.split()} for k, v in OLDG.items()}
GRP = {}
def genus_ok(w, g):
    w = w.lower().replace('æ', 'ae'); return len(w) < 3 or w in OLDG[g] or any(x[0] == w[0] and abs(len(x)-len(w)) < 3 and difflib.SequenceMatcher(None, w, x).ratio() >= .78 for x in OLDG[g])
STARTS = {}
def starts(k):
    if k not in STARTS:
        t = vol(k); STARTS[k] = []
        for m in re.finditer(r'(?:^|\n)(\W{0,4}(?:(?:\d{1,3}|[a-z]|[IVXLivxl]+)\W{1,3})?)([A-Z][^\n]{8,90})', t or ''):
            w = re.findall(r"[A-Za-zæœÆŒ]+", m[2])[:5]
            if len(w) > 1: STARTS[k].append((m.start(1), t[m.start(1)-2:m.start(1)] == '\n\n', w))
    return STARTS[k]
def tidy(c, k):
    if k.startswith('Holb'): c = re.sub(r'\n?Synony\w+[.,].*?(?=\n?(?:Description|DESCRIPTION)[.,])', '\n', c, flags=re.S)
    return c
def find(n, year, keys=None, limit=2600):
    e = n.split()[1].lower(); best = []
    for k, (a, b) in YR.items():
        if keys and k not in keys or not keys and not a <= year <= b + 1: continue
        t = vol(k)
        if not t: continue
        for i, para, w in starts(k):
            h = next((j for j, x in enumerate(w[1:4], 1) if near(x, e)), 0)
            if not h or h > 1 and not (w[1][0].isupper() or h == 2 and w[1][0].islower() and len(w[1]) > 3): continue
            if not genus_ok(w[0], GRP[n]): continue
            body = t[i:i+limit+2500]; stop = HEAD.search(body, 260)
            while stop and any(near(x, e) for x in re.findall(r'[A-Za-zæœ]+', stop[0])): stop = HEAD.search(body, stop.end())
            if stop: body = body[:stop.start()]
            c = tidy(clean(body), k)
            if len(c) > limit: c = c[:limit]; c = c[:max(c.rfind('. '), limit//2)+1]
            n_w = len(c.split())
            if n_w < 25: continue
            d = len(DESC.findall(c)); hd = c[:130]
            sc = min(d, 40) + 6 * bool(NEW.search(hd)) + 6 * para - 60 * (len(re.findall(r'\d+', c)) / n_w > .3) - 25 * (d / n_w < .04) + 6 * (h == 1)
            top = re.sub(r'\s+', ' ', body[:260]); after = top[top.lower().find(w[h].lower())+len(w[h]):][:60]
            sc += 12 * bool(re.search(r"^\W{0,6}(B\. ?(&|and)|n(ov|ob|\.? ?s)?\b\.?|sp\.|new |sub|Baird|Girard|Cope|Kenn|Hal|Say|Le ?C|Green|Harl|m\.|S\.|L\. ?C|Stej|Van D|Camp|Dunn|.{0,4}\W*H\W?o)", after))
            sc -= 14 * bool(re.search(r'\bp\.? ?\d|\bvol|\d{2,3}[.,;]', after)) + 14 * (not top.lstrip('*•. 0123456789')[:1].isupper())
            if k.startswith('Holb'): sc += 25 * bool(re.search(r'Characters?\.', top)) - 12 * (not re.search(r'Characters?\.|Description\.', top))
            best.append((round(sc, 1), k, i, i+len(body), c))
    return sorted(best, key=lambda x: -x[0])[:4]
GRP.update({r['sci']: r['group'] for r in ssar()})
def year(r):
    y = re.findall(r'\d{4}', r['auth'] or ''); return int(y[0]) if y else 0
if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    R = [r for r in ssar() if 0 < year(r) <= 1930]; R.sort(key=year)
    with ProcessPoolExecutor(4) as ex: B = list(ex.map(find, [r['sci'] for r in R], [year(r) for r in R], chunksize=30))
    out = {r['sci']: b for r, b in zip(R, B) if b and b[0][0] > 12}
    M = [r for r in R if r['sci'] not in out]; EARLY = ['Holb1', 'Holb2', 'Holb3', 'Holb4', 'Holb5', 'BG53', 'Cope89', 'Agas', 'PRR10', 'Stej93']
    with ProcessPoolExecutor(4) as ex: B = list(ex.map(find, [r['sci'] for r in M], [0]*len(M), [EARLY]*len(M), chunksize=20))
    early = {r['sci']: b for r, b in zip(M, B) if b and b[0][0] > 14}
    json.dump({'orig': out, 'early': early}, open(ROOT/'data/derived/originals_auto.json', 'w'), ensure_ascii=False, indent=0)
    print('found', len(out), 'early', len(early), 'of', len(R), 'missing', [r['sci'] + ' ' + str(year(r)) for r in M if r['sci'] not in early])
