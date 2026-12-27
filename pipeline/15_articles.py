"""Research articles about each species: Crossref (all publishers) or Europe PMC (says which are free to read). Only bibliographic facts are kept."""
import json, re, sys
from polite import get, q, each
from grid import ROOT
from names import forms, ssar
S = {r['sci']: r for r in ssar()}; tag = re.compile('<[^>]+>')
def ok(n, t):
    c = S[n]['common']; return bool(forms(n)[1].search(t)) or (len(re.split(r'[\s-]', c)) > 2 and c.lower() in t.lower())
def crossref(n):
    out = {}
    for f in [' '.join([*forms(n)[0][:3], S[n]['common']])]:
        d = get(f'https://api.crossref.org/works?rows=150&filter=type:journal-article&select=DOI,title,author,issued,container-title&query.bibliographic={q(f)}', 1.2)
        if d is None: raise LookupError(n)  # no answer is not the same as no articles
        for x in d.get('message', {}).get('items', []):
            t = ' '.join(tag.sub('', ' '.join(x.get('title') or [])).split())
            if ok(n, t): out[x['DOI'].lower()] = [t, [a.get('family') or a.get('name') or '' for a in x.get('author', [])][:8], (x.get('issued', {}).get('date-parts') or [[None]])[0][0], tag.sub('', ' '.join(x.get('container-title') or [])[:120])]
    return out
def epmc(n):
    out = {}; Q = ' OR '.join(f'TITLE:"{f}"' for f in [*forms(n)[0], S[n]['common']])
    d = get(f'https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&pageSize=100&resultType=lite&query={q("(" + Q + ")")}', .5) or {}
    for x in d.get('resultList', {}).get('result', []):
        t = tag.sub('', x.get('title', '')).rstrip('.')
        if ok(n, t): out[(x.get('doi') or f"{x['source']}:{x['id']}").lower()] = [t, [a.split(' ')[0] for a in x.get('authorString', '').rstrip('.').split(', ')][:8], int(x.get('pubYear') or 0) or None, x.get('journalTitle', ''), x.get('pmcid') if x.get('isOpenAccess') == 'Y' or x.get('inEPMC') == 'Y' else None]
    return out
w = sys.argv[1]; E = ROOT/'data/raw/articles_epmc.json'; have = json.load(open(E)) if w == 'crossref' and E.exists() else {}
each(sorted(S, key=lambda n: len(have.get(n) or {})), ROOT/f'data/raw/articles_{w}.json', {'crossref': crossref, 'epmc': epmc}[w])
