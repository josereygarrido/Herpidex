"""NatureServe Explorer records (CC BY 4.0) for every species: ranks, status, diagnosis, habitat, breeding, references. -> data/raw/natureserve/*.json
Asks by accepted name, then by the older names in range_rules.json, one request at a time."""
import json, time, requests, sys, pathlib
from grid import ROOT
API = 'https://explorer.natureserve.org/api/data/'; OUT = ROOT/'data/raw/natureserve'; OUT.mkdir(parents=True, exist_ok=True)
S = requests.Session(); S.headers['User-Agent'] = 'Herpidex-build/1.3'
syn = json.load(open(ROOT/'data/curated/range_rules.json'))['synonyms']; SP = json.load(open(ROOT/'app/public/data/species.json'))['sp']
# the same animal under another name, or as a subspecies, checked by eye
EQ = {'Virginia striatula': 101293, 'Seminatrix pygaea': 103894, 'Aspidoscelis arizonae': 962003, 'Kinosternon hippocrepis': 106182, 'Salvadora deserticola': 101286,
      'Rena segrega': 103468, 'Opheodrys carinatus': 1070646, 'Phelsuma grandis': 680079}
def call(fn, *a, **k):
    for t in range(5):
        try:
            r = fn(*a, timeout=60, **k)
            if r.ok: return r.json()
        except requests.RequestException: pass
        time.sleep(4*(t+1))
    return None
def find(n):
    q = call(S.post, API+'speciesSearch', json={'criteriaType': 'species', 'textCriteria': [{'paramType': 'textSearch', 'searchToken': n, 'matchAgainst': 'scientificName', 'operator': 'equals'}], 'pagingOptions': {'page': 0, 'recordsPerPage': 20}})
    for x in (q or {}).get('results', []):
        names = [x['scientificName'], *[y.replace('<i>', '').replace('</i>', '') for y in (x.get('speciesGlobal') or {}).get('synonyms') or []]]
        if x['scientificName'] == n: return x, 'name'
        if n in names and len(x['scientificName'].split()) == 2: return x, 'synonym'
    return None, None
if __name__ == '__main__':
    miss = []
    for i, s in enumerate(SP):
        f = OUT/(s['n'].replace(' ', '_')+'.json')
        if f.exists(): continue
        x = {'uniqueId': f"ELEMENT_GLOBAL.2.{EQ[s['n']]}"} if s['n'] in EQ else None; n, how = s['n'], 'other name'
        for n in [] if x else [s['n'], *syn.get(s['n'], [])]:
            x, how = find(n); time.sleep(.25)
            if x: break
        if not x: miss.append(s['n']); continue
        d = call(S.get, API+'taxon/'+x['uniqueId']); time.sleep(.25)
        if d: d['_asked'] = s['n']; d['_matched'] = n; d['_how'] = how; json.dump(d, open(f, 'w'))
        if i % 50 == 0: print(i, len(miss), flush=True)
    print('no record', miss)
