"""The same counts as 30_season.py, from iNaturalist's own monthly histogram, for species GBIF has not answered for. 1 request a second.
States are the 8 with the most record cells, the 3 farthest south and the 2 farthest north; life stages are read for the 5 busiest. -> data/raw/season.json"""
import json, sys, time, urllib.request, urllib.error, urllib.parse, collections
from packs import *
API = 'https://api.inaturalist.org/v1/'; P = ROOT/'data/raw/season.json'; UA = {'User-Agent': 'species-guide-builder/1.0 (automated)'}
def save(O): T = P.with_suffix('.tmp'); T.write_text(json.dumps(O, separators=(',', ':'))); T.replace(P)
def ask(u):
    for i in range(8):
        time.sleep(1)
        try:
            with urllib.request.urlopen(urllib.request.Request(API + u, headers=UA), timeout=60) as r: return json.load(r)
        except (OSError, ValueError): time.sleep(5 * 2 ** i)
    raise LookupError(u)
def year(t, place, q=''):
    m = ask(f'observations/histogram?taxon_id={t}&place_id={place}&quality_grade=research&interval=month_of_year&date_field=observed{q}')['results']['month_of_year']; return [m.get(str(i), 0) for i in range(1, 13)]
LAT = dict(ME=45, VT=44, NH=43.7, WA=47.4, MT=47, ND=47.5, MN=46, MI=44.3, WI=44.5, OR=44, ID=44.4, SD=44.4, WY=43, NY=43, MA=42.3, CT=41.6, RI=41.6, IA=42, NE=41.5, PA=41, OH=40.3, IN=40, IL=40, NJ=40, UT=39.3, NV=39.3, CO=39, KS=38.5, MO=38.4, WV=38.6, MD=39, DE=39, DC=38.9, VA=37.5, KY=37.5, CA=37, TN=35.8, NC=35.5, OK=35.5, AR=34.8, NM=34.4, AZ=34.3, SC=33.9, GA=32.7, AL=32.8, MS=32.7, LA=31, TX=31.5, FL=28.5)
STAGE = {'larva': '&term_id=1&term_value_id=6', 'egg': '&term_id=1&term_value_id=7', 'sound': '&sounds=true'}
ab = {'Alabama': 'AL', 'Arizona': 'AZ', 'Arkansas': 'AR', 'California': 'CA', 'Colorado': 'CO', 'Connecticut': 'CT', 'Delaware': 'DE', 'District of Columbia': 'DC', 'Florida': 'FL', 'Georgia': 'GA', 'Idaho': 'ID', 'Illinois': 'IL', 'Indiana': 'IN', 'Iowa': 'IA', 'Kansas': 'KS', 'Kentucky': 'KY', 'Louisiana': 'LA', 'Maine': 'ME', 'Maryland': 'MD', 'Massachusetts': 'MA', 'Michigan': 'MI', 'Minnesota': 'MN', 'Mississippi': 'MS', 'Missouri': 'MO', 'Montana': 'MT', 'Nebraska': 'NE', 'Nevada': 'NV', 'New Hampshire': 'NH', 'New Jersey': 'NJ', 'New Mexico': 'NM', 'New York': 'NY', 'North Carolina': 'NC', 'North Dakota': 'ND', 'Ohio': 'OH', 'Oklahoma': 'OK', 'Oregon': 'OR', 'Pennsylvania': 'PA', 'Rhode Island': 'RI', 'South Carolina': 'SC', 'South Dakota': 'SD', 'Tennessee': 'TN', 'Texas': 'TX', 'Utah': 'UT', 'Vermont': 'VT', 'Virginia': 'VA', 'Washington': 'WA', 'West Virginia': 'WV', 'Wisconsin': 'WI', 'Wyoming': 'WY'}
def places():
    PL = {ab[x['name']]: x['id'] for k in (range(2, 27), range(27, 53)) for x in ask('places/' + ','.join(map(str, k)))['results'] if x['name'] in ab and x['admin_level'] == 10}; PL['US'] = 1; return PL
def states(n, G, U, NJ, NB):
    """Record cells in each state."""
    c = collections.Counter()
    if n in NJ['at']:
        f = reader(NB, NJ['at'][n]); q = 0
        for _ in range(f()):
            q += f(); f(); i, j = divmod(q, NX); u = G[min(i*5+2, G.shape[0]-1), min(j*5+2, G.shape[1]-1)]
            if u: c[U[u-1][2]] += 1
    else:
        for q, *_ in NJ['co'].get(n, []): c[U[q-1][2]] += 1
    return c
def main():
    O = json.load(open(P)); S = json.load(open(A/'species.json'))['sp']; G, U = counties(); NJ = json.load(open(A/'near.json')); NB = (A/'near.bin').read_bytes()
    PL = places(); print(len(PL), flush=True); t0 = time.time()
    for s in sorted(S, key=lambda s: s['n'] != 'Lithobates sylvaticus'):
        n = s['n']
        if n in O['sp']: continue
        t = [x for x in ask('taxa?rank=species&per_page=10&q=' + urllib.parse.quote(n))['results'] if x['name'] == n and x['is_active']]
        if not t: print('no taxon', n, flush=True); O['sp'][n] = {}; continue
        t = t[0]['id']; O.setdefault('inat', {})[n] = t; c = states(n, G, U, NJ, NB)
        r = {}
        big = [k for k, v in c.most_common() if v >= 5]; far = sorted(big, key=LAT.get); pick = dict.fromkeys(big[:8] + far[:3] + far[-2:])
        for p in ['US', *pick]:
            y = year(t, PL[p])
            if sum(y) >= 30: r[p] = {'all': y}
        for p in sorted(r, key=lambda p: -sum(r[p]['all']))[:6]:
            for k, q in STAGE.items():
                if k == 'sound' and s['g'] != 'frog' or k == 'larva' and s['g'] not in ('frog', 'salamander'): continue
                if p != 'US' and k not in r.get('US', {}): continue
                y = year(t, PL[p], q)
                if sum(y) >= 15: r[p][k] = y
        O['sp'][n] = r; save(O); print(n, len(r), round(time.time()-t0), flush=True)
    print('done', len(O['sp']))
def fill():
    """Second pass: every other state with 5 or more record cells, all stages together."""
    O = json.load(open(P)); G, U = counties(); NJ = json.load(open(A/'near.json')); NB = (A/'near.bin').read_bytes(); t0 = time.time(); PL = places(); done = set(O.setdefault('filled', []))
    for n in sorted(O.get('inat', {}), key=lambda n: n != 'Lithobates sylvaticus'):
        if n in done or n not in NJ['at']: continue
        for p, v in states(n, G, U, NJ, NB).most_common():
            if v >= 5 and p not in O['sp'][n] and sum(y := year(O['inat'][n], PL[p])) >= 30: O['sp'][n][p] = {'all': y}
        O['filled'].append(n); save(O); print(n, len(O['sp'][n]), round(time.time()-t0), flush=True)
    print('filled')
if __name__ == '__main__': main() if len(sys.argv) < 2 else fill()
