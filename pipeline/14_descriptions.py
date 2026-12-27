"""Where each species was first described, and any published treatment text, from GBIF."""
import json
from polite import get, q, each
from grid import ROOT
N = [r['sci'] for r in json.load(open(ROOT/'data/derived/ssar_names.json')) if not r['alien']]
B = 'https://api.gbif.org/v1/species'
def one(n):
    m = get(f'{B}/match?kingdom=Animalia&strict=true&name={q(n)}') or {}
    if not m.get('usageKey') or m.get('rank') != 'SPECIES': return {}
    out = {'key': m['usageKey'], 'match': m.get('scientificName'), 'status': m.get('status')}
    for k in {m['usageKey'], m.get('acceptedUsageKey') or m['usageKey']}:
        s = get(f'{B}/{k}') or {}; out.setdefault('pub', []).append([s.get('scientificName'), s.get('publishedIn')])
        d = (get(f'{B}/{k}/descriptions?limit=100') or {}).get('results', [])
        out.setdefault('text', []).extend([x.get('type'), x.get('source'), x.get('sourceTaxonKey'), x.get('language'), x['description']] for x in d if len(x.get('description', '')) > 120)
    return out
each(N, ROOT/'data/raw/gbif_text.json', one)
