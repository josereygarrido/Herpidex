"""The catalogue of features that separate members of one genus. data/curated/marks/*.txt -> app/public/data/marks.json
Each feature is written in our words from the species' account in a field guide, and keeps the printed page."""
import json, re, sys, collections
from grid import ROOT
SP = json.load(open(ROOT/'app/public/data/species.json')); N = {s['n']: s for s in SP['sp']}; PG = json.load(open(ROOT/'data/curated/account_pages.json')); NUM = re.compile(r'\b(one|two|three|four|five|six|seven|eight|nine|ten)\b', re.I)
out, notes, bad = [], [], []
for f in sorted((ROOT/'data/curated/marks').glob('*.txt')):
    g, cur = f.stem.split('.')[0], None
    for i, l in enumerate(open(f), 1):
        l = l.rstrip()
        if not l or l[0] == '#': continue
        if NUM.search(l): bad.append(f'{f.name}:{i} number word: {l}')
        at = re.search(r' @([ew]\d+|[A-Z]{4}\d+)$', l); page = at and at[1]; l = l[:at.start()] if at else l
        m = re.match(r'\[(\w+)\] (\w+) (\d) (.+\?.*)$', l)
        if m: cur = {'id': f'{m[1]}.{m[2]}', 'g': g, 'genus': m[1], 'q': m[4], 'w': int(m[3]), 'states': {}, 'sp': {}, 'src': {}}; out.append(cur); gen = m[1]; continue
        k, v = l.rsplit(':', 1) if l[0] != '!' else l[1:].split(':', 1); note = l[0] == '!'
        names = [f'{gen} {x}' for x in (k if note else v).split()]
        for n in names:
            if n not in N or N[n]['g'] != g: bad.append(f'{f.name}:{i} no such species {n}')
            elif not note and not page and n not in PG: bad.append(f'{f.name}:{i} no page for {n}')
        if note: notes.append({'sp': names, 't': v.strip(), 'p': page}); continue
        st = next((a for a, t in cur['states'].items() if t == k.strip()), str(len(cur['states']))); cur['states'][st] = k.strip()
        for n in names: cur['sp'].setdefault(n, []).append(st); cur['src'].setdefault(n, {})[st] = page or PG.get(n)
subs, cur = {}, None
for i, l in enumerate(open(ROOT/'data/curated/subspecies.txt'), 1):
    l = l.strip()
    if not l or l[0] == '#': continue
    if NUM.search(l): bad.append(f'subspecies.txt:{i} number word: {l}')
    if m := re.match(r'\[(\w+ \w+)\] ([ew]\d+)$', l): cur, pg = m[1], m[2]; subs[cur] = {'t': {}}; have = {x[0] for x in N.get(cur, {}).get('sub', [])}; continue
    if l[0] == '!': subs[cur]['n'] = [l[1:].strip(), pg]; continue
    m = re.match(r'(\w+)(?: @([ew]\d+))?: (.+)$', l)
    if not m or m[1] not in have: bad.append(f'subspecies.txt:{i} {cur}: {l[:40]}'); continue
    subs[cur]['t'][m[1]] = [m[3], m[2] or pg]
dup = [x for x, c in collections.Counter(m['id'] for m in out).items() if c > 1]
if bad or dup: print(*bad, *dup, sep='\n'); sys.exit(1)
W = json.load(open(ROOT/'data/curated/guides.json'))['works'] | json.load(open(ROOT/'data/curated/marks/papers.json'))
json.dump({'works': W, 'marks': out, 'notes': notes, 'subs': subs}, open(ROOT/'app/public/data/marks.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print(len(out), 'features,', sum(len(m['sp']) for m in out), 'species entries,', len({n for m in out for n in m['sp']}), 'species,', len(notes), 'notes,', sum(len(x['t']) for x in subs.values()), 'subspecies described')
