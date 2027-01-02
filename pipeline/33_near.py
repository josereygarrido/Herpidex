"""The public records behind "nearest record" and the yearly graphs. -> app/public/data/near.bin, near.json, season.json
Records are research-grade iNaturalist, other shared observations and museum specimens, all through GBIF. Each becomes a 0.05-degree cell
with its latest year, so the app holds no exact place. Left out: records placed worse than 5 km, records whose place is withheld, lone
observations more than 15 km from the range (likely escapes or errors), and for map-service data cells with 1 observation only.
Species that are federally listed, or whose places iNaturalist mostly hides, are packed by county."""
import json, sys, collections
from packs import *
from scipy.ndimage import distance_transform_edt as edt
RAW = ROOT/'data/raw'; INAT = '50c9509d-22c7-4a22-a47d-8c48425ef4a7'; NOW = 2027; LIVE = {'HUMAN_OBSERVATION', 'MACHINE_OBSERVATION', 'OBSERVATION'}
def grid_of(b, at):
    f = reader(b, at); g = np.zeros(NX*NY, np.uint8); q = 0
    for _ in range(f()): a = q + f(); l = f(); g[a:a+(l >> 3)] = l & 7; q = a + (l >> 3)
    return g.reshape(NY, NX)
def main():
    S = json.load(open(A/'species.json'))['sp']; R = json.load(open(A/'ranges.json')); B = (A/'ranges.bin').read_bytes(); ST = json.load(open(A/'status.json'))['sp']
    G, U = counties(); out, J, cnt = bytearray(), {'now': NOW, 'at': {}, 'co': {}, 'key': {}}, collections.Counter()
    for s in S:
        n = s['n']; k = n.replace(' ', '_'); rec = []; hid = tot = 0
        if (p := RAW/f'dated/{k}.json').exists():
            for x in json.loads(p.read_text())['rows']:
                la, lo, un, yr, basis, ds = x[0], x[1], x[2], x[3], x[7], x[8]; live = basis in LIVE
                if ds == INAT: tot += 1; hid += bool(x[15] if len(x) > 15 else 0)
                if (un or 0) > 5000 or basis == 'FOSSIL_SPECIMEN' or (len(x) > 15 and x[15]): continue
                rec.append((la, lo, yr or 0, 0 if ds == INAT else 1 if live else 2, 1))
        elif (p := RAW/f'tiles/{k}.json').exists():
            H = HID.get(n, 0); tot, hid = 1, H
            for la, lo, t, c, yr in json.loads(p.read_text()):
                if t == 'spec' or c >= 2: rec.append((la, lo, yr, 1 if t == 'obs' else 2, c))
        if not rec: cnt['none'] += 1; continue
        unread = not (RAW/f'dated/{k}.json').exists() and n not in HID  # not checked yet, so keep it to counties
        g = grid_of(B, R['at'][n]) if n in R['at'] else None; far = edt(g == 0) * 5 if g is not None and g.any() else None
        secret = any(f[0] in ('Endangered', 'Threatened') for f in ST.get(n, {}).get('f') or []) or unread or HID.get(n, 0) > .5 or hid / max(tot, 1) > .5; best = {}
        for la, lo, yr, kind, c in rec:
            i, j = int((N-la)/D), int((lo-W)/D)
            if not (0 <= i < NY and 0 <= j < NX) or far is not None and far[i, j] > 15: cnt['far'] += 1; continue
            if secret:
                a, b = spot(la, lo); q = int(G[a, b]) if a < G.shape[0] and b < G.shape[1] else 0
                if not q: continue
            else: q = i*NX + j
            if q not in best or yr > best[q][0]: best[q] = (yr, kind)
        if not best: cnt['none'] += 1; continue
        cnt['secret' if secret else 'open'] += 1; cnt['cells'] += len(best)
        if secret: J['co'][n] = [[q, y, k] for q, (y, k) in sorted(best.items())]; continue
        J['at'][n] = len(out); varint(out, len(best)); last = 0
        for q, (y, kind) in sorted(best.items()): varint(out, q-last); last = q; varint(out, (min(NOW-y, 300) if y else 301) * 3 + kind)
    K = json.load(open(RAW/'dated/_keys.json')); J['key'] = {n: int(next(iter(K[n]['keys']))) for n in [*J['at'], *J['co']] if K.get(n, {}).get('keys')}
    (A/'near.bin').write_bytes(out); json.dump(J, open(A/'near.json', 'w'), separators=(',', ':')); print(dict(cnt), len(out))
    O = json.load(open(RAW/'season.json')); P = {'effort': O['effort'], 'sp': {n: v for n, v in sorted(O['sp'].items()) if v}}
    json.dump(P, open(A/'season.json', 'w'), separators=(',', ':')); print('season', len(P['sp']), (A/'season.json').stat().st_size)
HID = json.load(open(RAW/'hidden.json')) if (RAW/'hidden.json').exists() else {}
if __name__ == '__main__': main()
