"""Find published species accounts (Plazi treatments archived on Zenodo, CC0) for every species. -> data/raw/treat/*.json (raw, not published)"""
import json, re, time, urllib.parse, urllib.request, urllib.error, html
from grid import ROOT
OUT = ROOT/'data/raw/treat'; OUT.mkdir(exist_ok=True)
rules = json.load(open(ROOT/'data/curated/range_rules.json')); SYN = rules['synonyms']
names = [r['sci'] for r in json.load(open(ROOT/'data/derived/ssar_names.json'))]
Q = {}
for n in names:
    Q[n] = n
    for s in SYN.get(n, []): Q.setdefault(s, n)
keys = sorted(Q); B = [keys[i:i+8] for i in range(0, len(keys), 8)]
def get(url):
    for k in range(6):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'species-account-reader/1.0'}), timeout=60))
        except urllib.error.HTTPError as e:
            if e.code == 429: time.sleep(20*(k+1)); continue
            if e.code >= 500: time.sleep(5*(k+1)); continue
            raise
        except OSError: time.sleep(5*(k+1))
    return None
for i, b in enumerate(B):
    f = OUT/f'b{i:03d}.json'
    if f.exists(): continue
    q = 'title:(' + ' OR '.join(f'"{n}"' for n in b) + ')'; recs, page = [], 1
    while page < 5:
        d = get('https://zenodo.org/api/records?' + urllib.parse.urlencode({'q': q, 'communities': 'biosyslit', 'size': 25, 'page': page, 'type': 'publication'}))
        if d is None: print('gave up', i, flush=True); break
        H = d['hits']['hits']
        for h in H:
            m = h['metadata']; t = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', m.get('description') or '')))
            recs.append({'id': h['id'], 'doi': h.get('doi'), 'title': m['title'], 'date': m.get('publication_date'), 'lic': (m.get('license') or {}).get('id'), 'j': m.get('journal'), 'rel': [x.get('identifier') for x in m.get('related_identifiers', []) if x.get('relation') == 'isPartOf'], 'text': t})
        if len(H) < 25: break
        page += 1; time.sleep(1.2)
    json.dump({'q': b, 'recs': recs}, open(f, 'w')); print(i, len(B), len(recs), flush=True); time.sleep(1.2)
