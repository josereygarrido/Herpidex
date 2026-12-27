"""Diagnosis and description text from original descriptions that Europe PMC holds under a Creative Commons licence. Papers without one are skipped."""
import json, re, sys, xml.etree.ElementTree as ET
from polite import get, q
from grid import ROOT
from names import ssar
S = {r['sci']: r for r in ssar()}; E = json.load(open(ROOT/'data/raw/articles_epmc.json')); old = json.load(open(ROOT/'data/curated/originals.json'))
fold = lambda s: re.sub(r'[^a-z]', '', s.lower())
WANT = re.compile(r'^\W*(?:\d[\d.]*\W*)?(diagnos\w*|description|holotype|colou?r\w*|variation|comparisons?|etymology)\b', re.I); SKIP = re.compile(r'etymology|comparison', re.I)
def text(e): return ' '.join(''.join(e.itertext()).split())
def treat(root, ep):
    """Sections headed Diagnosis, Description or Coloration that belong to this species."""
    out = []; nested = set()
    def walk(sec, on):
        t = sec.find('title'); h = text(t) if t is not None else ''
        full = ' '.join(text(p) for p in sec.findall('p')); on = on or ep in h.lower()
        if WANT.match(h) and not SKIP.search(h) and (on or ep in full.lower()) and len(full) > 80: out.append((h.strip(' .:'), full))
        for p in sec.findall('p'):
            m = re.match(r'(Diagnosis|Description(?: of (?:the )?holotype)?|Colou?ration[^.:]{0,30}|Variation)\s*[.:—–-]+\s*(.{80,})', text(p), re.S)
            if m and on: out.append((m.group(1), m.group(2)))
        for x in sec.findall('sec') + sec.findall('.//{*}treatment-sec'): walk(x, on)
    for b in root.iter('body'):
        for x in b.findall('sec'): walk(x, False)
    seen = set(); return [(h, t) for h, t in out if not (t[:80] in seen or seen.add(t[:80]))]
if __name__ == '__main__':
    F = ROOT/'data/curated/open_originals.json'; res = json.load(open(F)) if F.exists() else {}; note = []  # names on the command line: only those, added to the file
    for n, s in S.items():
        if sys.argv[1:] and n not in sys.argv[1:]: continue
        y = re.search(r'(\d{4})', s['auth'] or ''); y = int(y.group(1)) if y else 0
        if y < 1995 or old.get(n, {}).get('how') == 'o': continue
        a1 = re.split(r'[ ,]', s['auth'].strip('('))[0]; ep = n.split(' ')[1]
        c = [(d, x) for d, x in (E.get(n) or {}).items() if x[4] and x[2] and abs(x[2] - y) < 2 and x[1] and fold(x[1][0]) in fold(s['auth'])]
        if not c:
            Q = f'"{ep}" AND "new species" AND AUTH:"{a1}" AND PUB_YEAR:[{y - 1} TO {y + 1}] AND IN_EPMC:Y'
            for h in (get(f'https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&pageSize=10&resultType=lite&query={q(Q)}', .5) or {}).get('resultList', {}).get('result', []):
                if h.get('pmcid'): c.append(((h.get('doi') or '').lower(), [re.sub('<[^>]+>', '', h['title']).rstrip('.'), [a.split(' ')[0] for a in h.get('authorString', '').rstrip('.').split(', ')][:8], int(h['pubYear']), h.get('journalTitle', ''), h['pmcid']]))
        if not c: note.append((n, 'not in Europe PMC')); continue
        for d, x in c:
            b = get(f'https://www.ebi.ac.uk/europepmc/webservices/rest/{x[4]}/fullTextXML', .6, raw=True)
            if not b: note.append((n, x[4], 'no full text')); continue
            r = ET.fromstring(b); lic = ' '.join(text(l) + ' ' + ' '.join(v for e in l.iter() for v in e.attrib.values()) for l in r.iter('license')); m = re.search(r'creativecommons\.org/(licenses/by(?:-nc)?(?:-sa)?/[\d.]+|publicdomain/zero/[\d.]+)', lic)
            m = m.group(1) if m else 'licenses/by' if re.search(r'Creative Commons Attribution License', lic) else None
            if not m: note.append((n, x[4], 'no open licence')); continue
            T = treat(r, n.split(' ')[1].lower())
            if not T: note.append((n, x[4], 'no diagnosis found', x[0][:80])); continue
            res[n] = {'t': x[0], 'by': x[1], 'y': x[2], 'j': x[3], 'doi': d, 'lic': m, 'parts': T}; break
    json.dump(res, open(F, 'w'), ensure_ascii=False, indent=1)
    for n, v in res.items(): print(n, v['lic'], v['j'], [(h[:30], len(t)) for h, t in v['parts']])
    print(*note, sep='\n')
