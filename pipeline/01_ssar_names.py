"""Parse the SSAR/CNAH 9th-edition names pages into data/derived/ssar_names.json.

Pages: https://cnah.org/SSARnames.aspx?taxon={30,31,35,37,98,99}&alien=0 and ?taxon=0&alien=1
Only names, authorities and the literature SSAR cites are kept; the committee's
prose comments stay on cnah.org and are linked, not copied.
"""
import json, re, html, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[1]
GROUPS = {'30': 'frog', '31': 'salamander', '35': 'turtle', '37': 'crocodilian', '98': 'snake', '99': 'lizard'}
clean = lambda x: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', x))).strip()
pat = re.compile(r'<span id="ctl00_BodyContent_gdvClass_[^"]*?_(lbl\w+)"[^>]*>(.*?)</span>'
                 r'|<div class=\'alert alert-custom[^>]*>(.*?)</div>', re.S)
CITE = re.compile(r"((?:[A-Z][\w'’\-]+(?:,? (?:and|&) |, )?){1,3}(?: et al\.)?) \((\d{4}[a-z]?)(?:, ([^()]{3,140}(?:\([^()]*\))?[^()]{0,60}))?\)")

def parse(path, group):
    s = path.read_text(encoding='utf8', errors='ignore')
    fam = gen = order = None; out = []; level = None; sp = None
    for m in pat.finditer(s):
        lab, val, note = m.groups()
        if note is not None:
            if level == 'species' and sp is not None:
                n = clean(note)
                sp['refs'] += [f"{a} {y}" + (f", {j.strip()}" if j else '') for a, y, j in CITE.findall(n)]
            continue
        val = clean(val)
        if lab == 'lblOrderName': order = val
        elif lab == 'lblFamilyName': fam = val; level = 'family'
        elif lab == 'lblFamilyNameEnglish' : fam_en = val
        elif lab == 'lblGenusScientificName': gen = val; level = 'genus'
        elif lab == 'lblSpeciesScientificName':
            epi = val.split()[-1]
            sp = dict(sci=f'{gen} {epi}', family=fam, order=order, group=group, common='', auth='', refs=[], subspecies=[])
            out.append(sp); level = 'species'
        elif lab == 'lblSpeciesNameAuthority': sp['auth'] = val.rstrip(' —').strip()
        elif lab == 'lblSpeciesNameEnglish': sp['common'] = val
        elif lab == 'lblSubSpeciesScientificName': level = 'sub'; sp['subspecies'].append([val.split()[-1], ''])
        elif lab == 'lblSubSpeciesNameEnglish': sp['subspecies'][-1][1] = val
    return out

rows = []
for t, g in GROUPS.items(): rows += parse(ROOT/f'data/raw/ssar/cnah_{t}.html', g)
for r in rows: r['alien'] = False
OG = lambda o: {'Anura': 'frog', 'Caudata': 'salamander', 'Testudines': 'turtle', 'Crocodylia': 'crocodilian', 'Gymnophiona': 'caecilian'}.get(o, 'snake' if 'snakes' in o else 'lizard')
al = parse(ROOT/'data/raw/ssar/cnah_alien.html', None)
have = {r['sci'] for r in rows}
for r in al:
    r['group'] = OG(r['order']); r['alien'] = True
    if r['sci'] not in have: rows.append(r)
rows += json.load(open(ROOT/'data/curated/extra_aliens.json'))          # established introductions the list does not have yet
for r in rows: r['refs'] = list(dict.fromkeys(r['refs']))[:6]
(ROOT/'data/derived/ssar_names.json').write_text(json.dumps(rows, ensure_ascii=False))
import collections
print(len(rows), collections.Counter((r['group'], r['alien']) for r in rows))
print([r['sci'].split()[1] for r in rows if r['sci'].startswith('Desmog')])
for r in rows[110:113] + [r for r in rows if r['sci'] in ('Pantherophis alleghaniensis','Desmognathus tilleyi')]: print(r)
