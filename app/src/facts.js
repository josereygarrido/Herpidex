// Short facts for a species at a place: nearest public record, place in the range, habitat, and how much it is reported in a month.
import { DB, reader } from './data.js';
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const KX = 111.32, KY = 110.95, RAD = Math.PI / 180;
export async function load(get) {
  const [hab, near, nb, season, place, pb] = await Promise.all([get('habitat.json'), get('near.json'), get('near.bin', 'b'), get('season.json'), get('place.json'), get('place.bin', 'b')].map(p => p.catch(() => null)));
  DB.hab = hab || { types: [], sp: {} }; DB.near = near && nb ? { ...near, b: nb } : null; DB.season = season || { effort: {}, sp: {} }; DB.place = place && pb ? { at: place, b: pb } : null;
}
export const KIND = ['iNaturalist', 'other observation in GBIF', 'museum specimen in GBIF'];
function* cells(n) { const { at, b, now } = DB.near, f = reader(b, at[n]); let c = f(), q = 0; while (c--) { q += f(); const v = f(), y = Math.floor(v / 3); yield [q, y > 300 ? 0 : now - y, v % 3]; } }
/** Nearest public record, the nearest since 2000 when there is one within 25 miles: `km` to the middle of its 3-mile square, or a county where exact places are kept private. `mask` is a searched area. */
export function record(n, lat, lng, mask, unit = -1) {
  const N = DB.near; if (!N) return null;
  if (N.co[n]) { const r = N.co[n].find(x => x[0] === unit + 1); return r ? { co: unit, yr: r[1], kind: r[2] } : { co: -1 }; }
  if (N.at[n] == null) return null; const { w, n: top, d, nx } = DB.grid, kx = KX * Math.cos(lat * RAD); let best = null, D = 1e18, late = null, L = 1e18, here = null;
  for (const [q, yr, kind] of cells(n)) { const x = (w + (q % nx + .5) * d - lng) * kx, y = (top - (Math.floor(q / nx) + .5) * d - lat) * KY, e = x * x + y * y; if (yr ? !best?.yr || e < D : !best || !best.yr && e < D) { D = e; best = { yr, kind }; } if (yr >= 2000 && e < L) { L = e; late = { yr, kind }; } if (mask?.[q] && (!here || yr > here.yr)) here = { yr, kind, here: true, km: 0 }; }
  return here || (L < 1600 || L <= D ? { ...late, km: Math.sqrt(L) } : { ...best, km: Math.sqrt(D) });
}
/** 'core', 'edge', 'cut' (cut off from the main range), 'small' (whole range under 5,000 square km) or null. */
export function position(n, lat, lng) {
  const P = DB.place, o = P?.at[n]; if (o == null) return null; if (o < 0) return 'small';
  const { w, n: top, d, nx } = DB.grid, W = nx >> 1, r = Math.floor((top - lat) / d / 2), c = Math.floor((lng - w) / d / 2), at = r * W + c, f = reader(P.b, o); let k = f(), q = 0;
  while (k--) { const a = q + f(), l = f(), m = Math.floor(l / 8); if (at < a) return null; if (at < a + m) return [, 'core', 'cut', 'edge'][l % 8]; q = a + m; } return null;
}
/** Reports of a life stage for each month, divided by all iNaturalist activity in that place, as a share of the best month. Null under 15 reports (30 for all stages). */
export function year(n, st, stage = 'adult') {
  const s = DB.season.sp[n]?.[st], e = DB.season.effort[st]; if (!s || !e) return null;
  const c = stage === 'adult' ? s.all.map((v, i) => Math.max(0, v - (s.larva?.[i] || 0) - (s.egg?.[i] || 0))) : s[stage], n1 = c?.reduce((a, b) => a + b, 0) || 0; if (n1 < (stage === 'adult' ? 30 : 15)) return null;
  let r = c.map((v, i) => e[i] ? v / e[i] : 0); if (n1 < 200) r = r.map((v, i) => (r[(i + 11) % 12] + 2 * v + r[(i + 1) % 12]) / 4); const top = Math.max(...r);
  return { c, n: n1, r: r.map(v => v / top), even: n1 < 200 };
}
export const places = n => Object.keys(DB.season.sp[n] || {}).filter(k => k !== 'US' && year(n, k));
/** How much it is reported in a month (0 to 11) near a state: falls back to all states together. */
export function now(n, st, m) {
  const s = year(n, st) ? st : 'US', y = year(n, s); if (!y) return null; const v = y.r[m];
  return { st: s, n: y.n, v, word: v >= .6 ? 'high' : v >= .25 ? 'fair' : v >= .05 ? 'low' : 'near 0' };
}
