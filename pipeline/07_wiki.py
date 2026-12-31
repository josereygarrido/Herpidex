"""Wikipedia article sections (CC BY-SA 4.0) for species-page background text, fetched in slow batches. -> data/raw/wiki.json"""
import requests, json, re, time, mwparserfromhell as mw
from grid import ROOT
ssar = json.load(open(ROOT/'data/derived/ssar_names.json')); meta = json.load(open(ROOT/'data/derived/range_meta.json')); syn = json.load(open(ROOT/'data/curated/range_rules.json'))['synonyms']
from names import kept; keep = [r['sci'] for r in kept()]
S = requests.Session(); S.headers['User-Agent'] = 'species-guide-builder/1.0 (automated)'
def ask(ts):
    for k in range(8):
        r = S.get('https://en.wikipedia.org/w/api.php', params=dict(action='query', prop='revisions|info', rvprop='content|ids', rvslots='main', redirects=1, titles='|'.join(ts), format='json', formatversion=2, inprop='url', maxlag=5), timeout=60)
        if r.ok and 'query' in r.json(): q = r.json()['query']; break
        time.sleep(int(r.headers.get('retry-after') or 10)+5*k)
    else: return {}
    go = {x['from']: x['to'] for x in q.get('normalized', [])+q.get('redirects', [])}; pg = {p['title']: p for p in q['pages'] if p.get('revisions')}; out = {}
    for t in ts:
        u = t
        for _ in range(3): u = go.get(u, u)
        if u in pg: out[t] = pg[u]
    return out
def plain(w):
    w = re.sub(r'<ref[^>/]*/>|<ref.*?</ref>|<!--.*?-->|<gallery.*?</gallery>|<table.*?</table>', '', w, flags=re.S|re.I); w = re.sub(r'\{\|.*?\|\}', '', w, flags=re.S); c = mw.parse(w)
    for l in c.filter_wikilinks(recursive=True):
        if re.match(r'\s*(file|image|category):', str(l.title), re.I):
            try: c.remove(l)
            except ValueError: pass
    for t in c.filter_templates(recursive=False):
        n = str(t.name).strip().lower(); v = ''
        if n in ('convert', 'cvt') and len(t.params) > 1:
            p = [str(x.value).strip() for x in t.params if not x.showkey]; v = ' '.join(p[:4] if len(p) > 3 and p[1] in ('-', '–', 'to', 'by', 'and') else p[:2])
        try: c.replace(t, v)
        except ValueError: pass
    s = c.strip_code(normalize=True, collapse=True); s = re.sub(r'\(\s*[,;]?\s*\)|\[\d+\]', '', s); return re.sub(r' +([.,;])', r'\1', re.sub(r'\s+', ' ', s)).strip()
def sections(w):
    q = re.split(r'\n==+ *([^=\n]+?) *==+ *\n', '\n'+w); d = {'lead': plain(q[0])}
    for h, b in zip(q[1::2], q[2::2]):
        t = plain(b)
        if len(t) > 40: d[plain(h).lower()] = t
    return d
F = ROOT/'data/raw/wiki.json'; D = json.load(open(F)) if F.exists() else {}; todo = [(n, n) for n in keep if n not in D]
for rnd in range(3):
    for i in range(0, len(todo), 40):
        b = todo[i:i+40]; R = ask([t for _, t in b]); time.sleep(4)
        for n, t in b:
            p = R.get(t)
            if not p: continue
            x = p['revisions'][0]['slots']['main']['content']
            if not any(e[:5] in x for e in (n.split()[1], t.split()[-1])) or 'may refer to' in x[:400]: continue
            s = sections(x)
            if len(s['lead']) > 40: D[n] = {'title': p['title'], 'url': p['fullurl'], 'rev': p['revisions'][0]['revid'], 'sec': s}
        print(rnd, i, len(D), flush=True)
    todo = [(n, syn[n][rnd]) for n in keep if n not in D and len(syn.get(n, [])) > rnd]
    if not todo: break
json.dump(D, open(ROOT/'data/raw/wiki.json', 'w')); print('have', len(D), 'none', [n for n in keep if n not in D])
