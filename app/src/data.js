// Loads the packed data and answers "what is here?" without a network connection.
const RES = 0.01, TOP = 49.5, LEFT = -124.9; // area rasters
import HANDS from './hands.json' with { type: 'json' };
import { load as facts } from './facts.js';
export const DB = {};
const get = async (f, t = 'json') => { const r = await fetch(`data/${f}`); if (!r.ok) throw new Error(`${f}: ${r.status}`); return t === 'json' ? r.json() : new Uint8Array(await r.arrayBuffer()); };
export const lazy = {};
export const need = f => lazy[f] ??= get(f);

export function reader(b, p = 0) { return () => { let v = 0, s = 0, x; do { x = b[p++]; v += (x & 127) * 2 ** s; s += 7; } while (x > 127); return v; }; }

export function unpackRanges(meta, bytes) {
  const out = new Map();
  for (const [name, at] of Object.entries(meta.at)) {
    const next = reader(bytes, at), n = next(), a = new Int32Array(n * 3); let p = 0;
    for (let i = 0; i < n; i++) { const start = p + next(), ls = next(); a[i * 3] = start; a[i * 3 + 1] = ls >> 3; a[i * 3 + 2] = ls & 7; p = start + (ls >> 3); }
    out.set(name, a);
  }
  return out;
}

export async function load() {
  const [sp, tree, rj, rb, ej, eb, cj, cb, hj, hb, places, parcas] = await Promise.all([get('species.json'), get('tree.json'), get('ranges.json'), get('ranges.bin', 'b'), get('eco.json'), get('eco.bin', 'b'), get('county.json'), get('county.bin', 'b'), get('huc12.json'), get('huc12.bin', 'b'), get('places.json'), get('parcas.json')]);
  DB.chars = sp.chars; DB.sp = sp.sp; DB.by = new Map(sp.sp.map(s => [s.n, s])); DB.tree = tree; DB.grid = rj; DB.ranges = unpackRanges(rj, rb);
  DB.eco = { ...ej, b: eb }; DB.county = { ...cj, b: cb }; DB.huc = { ...hj, b: hb, delta: true }; DB.places = places; DB.parcas = parcas; DB.tip = new Map(); tree.forEach((n, i) => n[3] && DB.tip.set(n[3], i));
  DB.photos = await get('photos.json').catch(() => ({ c: [], p: {} })); DB.features = await get('features.json').catch(() => ({})); DB.under = await get('under.json').catch(() => ({})); DB.shows = await get('shows.json').catch(() => ({})); DB.calls = await get('calls.json').catch(() => ({})); DB.status = await get('status.json').catch(() => null); DB.cite = await get('evidence.json').catch(() => ({ src: [], sp: {} })); addMarks(DB, await get('marks.json').catch(() => null)); for (const k of HANDS) { const [g, c] = k.includes(':') ? k.split(':') : [null, k]; for (const x of g ? [DB.chars[g]] : Object.values(DB.chars)) if (x.chars[c]) x.chars[c].hand = 1; } await facts(get);
}

/** "e255" or "BLAK16": a work and its printed page, as a reference. */
export const pageRef = (W, p) => { const [, k, n] = p.match(/^(\D+)(\d+)$/), w = W[k]; return [w[0], w[1], w[2] + (+n ? `, ${k === 'LARV' ? 'slide' : 'page'} ${n}` : ''), w[3] ? `https://doi.org/${w[3]}` : '']; };
/** Features that only separate members of one genus join the key as characters of that genus, each with its page. */
export function addMarks(db, M) {
  db.notes = M?.notes || []; db.subs = M?.subs || {}; db.works = M?.works || {}; for (const s of db.sp) if (s.sub) s.sub = s.sub.filter((x, i, a) => a.findIndex(y => y[1] === x[1]) === i); if (!M) return; const at = new Map(), page = p => { if (!at.has(p)) at.set(p, db.cite.src.push(pageRef(M.works, p)) - 1); return at.get(p); };
  for (const m of M.marks) {
    db.chars[m.g].chars[m.id] = { q: m.q, w: m.w, states: m.states, genus: m.genus };
    for (const [n, v] of Object.entries(m.sp)) { const s = db.by.get(n); if (!s) continue; s.t[m.id] = v; (db.cite.sp[n] ??= {})[m.id] = v.map(x => [x, page(m.src[n][x]), '', 0]); }
  }
}

/* ---- area rasters ---- */
/** Reads one row's runs. The watershed file stores each id as the difference from the run before it. */
function runs(L, r) { const next = reader(L.b, L.off[r]), n = next(); let id = 0; return { n, len: next, id: L.delta ? () => { const v = next(); return id += v % 2 ? -(v + 1) / 2 : v / 2; } : next }; }
export function unitAt(L, lat, lng) {
  const r = Math.floor((TOP - lat) / RES), c = Math.floor((lng - LEFT) / RES); if (r < 0 || r >= L.off.length || c < 0) return -1;
  const q = runs(L, r); let n = q.n, x = 0; while (n--) { x += q.len(); const id = q.id(); if (c < x) return id - 1; } return -1;
}
/** Name of a watershed from its 6-, 8-, 10- or 12-digit code. */
export function hucName(code) { if (code.length < 12) return DB.huc.n[code.length]?.[code] || ''; const U = DB.huc.u; let lo = 0, hi = U.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (U[m][0] === code) return U[m][1]; if (U[m][0] < code) lo = m + 1; else hi = m - 1; } return ''; }
export function unitNear(L, lat, lng) { for (let k = 0; k < 8; k++) for (const [a, b] of [[0, 0], [k, 0], [-k, 0], [0, k], [0, -k], [k, k], [-k, -k], [k, -k], [-k, k]]) { const u = unitAt(L, lat + a * RES, lng + b * RES); if (u >= 0) return u; } return -1; }

/** An area as rows of 0.01-degree runs: `segs[r]` is a flat list of [start, length, …]. Gives the range cells it touches, its middle, box, ecoregions and size. */
function measure(segs) {
  const { nx, ny, d } = DB.grid, k = Math.round(d / RES), mask = new Uint8Array(nx * ny), eco = new Map(), row = new Int32Array(6000); let sx = 0, sy = 0, n = 0, box = [999, 999, -999, -999];
  segs.forEach((q, r) => {
    const near3 = r % 3 === 1 || segs.length && Object.keys(segs).length < 9; if (near3) { row.fill(0); const e = reader(DB.eco.b, DB.eco.off[r]); let w = e(), z = 0; while (w--) { const l = e(), i = e(); if (i) row.fill(i, z, z + l); z += l; } }
    const gr = Math.floor(r / k), la = TOP - (r + .5) * RES;
    for (let i = 0; i < q.length; i += 2) {
      const x = q[i], len = q[i + 1]; for (let c = Math.floor(x / k); c <= Math.floor((x + len - 1) / k); c++) if (gr < ny && c < nx) mask[gr * nx + c] = 1;
      if (near3) for (let c = x; c < x + len; c += 3) if (row[c]) eco.set(row[c] - 1, (eco.get(row[c] - 1) || 0) + 1);
      sx += (LEFT + (x + len / 2) * RES) * len; sy += la * len; n += len; box = [Math.min(box[0], LEFT + x * RES), Math.min(box[1], la), Math.max(box[2], LEFT + (x + len) * RES), Math.max(box[3], la)];
    }
  });
  return { mask, segs, lat: sy / n, lng: sx / n, box, eco: [...eco].sort((a, b) => b[1] - a[1]).map(e => e[0]), km2: n * 1.236 * Math.cos(sy / n * Math.PI / 180) };
}
/** A mapped area: every unit of the raster `L` that passes `hit`. */
export function scanArea(L, hit) {
  const segs = []; for (let r = 0; r < L.off.length; r++) { const q = runs(L, r), o = []; let m = q.n, x = 0; while (m--) { const len = q.len(), id = q.id(); if (id && hit(id - 1)) o.push(x, len); x += len; } if (o.length) segs[r] = o; }
  return measure(segs);
}
/** A drawn or searched outline: rings of [lng, lat], filled even-odd, kept to the lower 48. */
export function polyArea(rings) {
  const segs = [], rows = DB.county.off.length, wide = Math.round((-66.9 - LEFT) / RES);
  for (const R of rings) for (const [x, y] of R) { const r = Math.floor((TOP - y) / RES), c = Math.floor((x - LEFT) / RES); if (r >= 0 && r < rows && c >= 0 && c < wide) (segs[r] ??= []).push(c, 1); } // keeps slivers thinner than one step
  const cross = new Map(); for (const R of rings) for (let i = 0, j = R.length - 1; i < R.length; j = i++) {
    const [x1, y1] = R[j], [x2, y2] = R[i]; if (y1 === y2) continue; const hi = Math.max(y1, y2), lo = Math.min(y1, y2);
    for (let r = Math.max(0, Math.ceil((TOP - hi) / RES - .5)); r < rows; r++) { const y = TOP - (r + .5) * RES; if (y <= lo) break; if (!cross.has(r)) cross.set(r, []); cross.get(r).push(x1 + (y - y1) * (x2 - x1) / (y2 - y1)); }
  }
  for (const [r, X] of cross) { X.sort((a, b) => a - b); for (let i = 0; i + 1 < X.length; i += 2) { const a = Math.max(0, Math.round((X[i] - LEFT) / RES)), b = Math.min(wide, Math.round((X[i + 1] - LEFT) / RES)); if (b > a) (segs[r] ??= []).push(a, b - a); } }
  segs.forEach((q, r) => { const P = []; for (let i = 0; i < q.length; i += 2) P.push([q[i], q[i] + q[i + 1]]); P.sort((a, b) => a[0] - b[0]); const o = []; for (const [a, b] of P) if (o.length && a <= o.at(-1)[1]) o.at(-1)[1] = Math.max(o.at(-1)[1], b); else o.push([a, b]); segs[r] = o.flatMap(([a, b]) => [a, b - a]); });
  return Object.keys(segs).length ? measure(segs) : null;
}
/** The outline of a circle, for drawing and clipping. */
export const ringAround = (lat, lng, km) => Array.from({ length: 73 }, (_, i) => { const t = i / 36 * Math.PI; return [lng + km * Math.sin(t) / (111.32 * Math.cos(lat * RAD)), lat + km * Math.cos(t) / 110.95]; });
/** Unit numbers (0 = none) of a raster on a coarse window: rows r0.. and columns c0.. taken every `step`. */
export function windowOf(L, r0, c0, h, w, step) {
  const o = new Int32Array(h * w); for (let y = 0; y < h; y++) { const r = r0 + y * step; if (r < 0 || r >= L.off.length) continue; const q = runs(L, r); let n = q.n, x = 0; while (n--) { const len = q.len(), id = q.id(); if (id) { const a = Math.max(0, Math.ceil((x - c0) / step)), b = Math.min(w, Math.ceil((x + len - c0) / step)); if (b > a) o.fill(id, y * w + a, y * w + b); } x += len; } }
  return o;
}
export const GEO = { RES, TOP, LEFT };
/** Species recorded or mapped in one range cell, out of `names`. */
export function speciesInCell(names, i) { return names.filter(n => { const a = DB.ranges.get(n); if (!a) return false; const s = statusAt(a, i); return s && s !== 5; }); }
/** Do 2 ranges share at least 3 mapped cells? */
export function meet(a, b) { let i = 0, j = 0, n = 0; while (i < a.length && j < b.length) { const lo = Math.max(a[i], b[j]), ea = a[i] + a[i + 1], eb = b[j] + b[j + 1], hi = Math.min(ea, eb); if (hi > lo && a[i + 2] !== 5 && b[j + 2] !== 5 && (n += hi - lo) >= 3) return true; if (ea < eb) i += 3; else j += 3; } return false; }
/** Every range cell that a circle around a point touches. */
export function circle(lat, lng, km) {
  const { nx, ny, d, w, n } = DB.grid, mask = new Uint8Array(nx * ny), ky = 110.95, kx = 111.32 * Math.cos(lat * RAD), dr = Math.ceil(km / ky / d) + 1, dc = Math.ceil(km / kx / d) + 1, r0 = Math.floor((n - lat) / d), c0 = Math.floor((lng - w) / d);
  for (let r = Math.max(0, r0 - dr); r <= Math.min(ny - 1, r0 + dr); r++) for (let c = Math.max(0, c0 - dc); c <= Math.min(nx - 1, c0 + dc); c++) {
    const x = Math.max(0, w + c * d - lng, lng - w - (c + 1) * d) * kx, y = Math.max(0, n - (r + 1) * d - lat, lat - n + r * d) * ky; if (x * x + y * y <= km * km) mask[r * nx + c] = 1;
  }
  return mask;
}
// Grid values: 2 mapped, 3 introduced, 4 near a published record, 1 on a map older than the species' split, 5 same but not recorded from that state (drawn, never listed), 6 both 4 and an older map.
const ORDER = [2, 3, 4, 1], better = (a, b) => !a || ORDER.indexOf(b) < ORDER.indexOf(a) ? b : a;
export function speciesInMask(mask, slivers = false) {
  const P = new Int32Array(mask.length + 1); for (let i = 0; i < mask.length; i++) P[i + 1] = P[i] + mask[i]; const total = P[mask.length], out = [];
  for (const [n, a] of DB.ranges) { const c = [0, 0, 0, 0, 0, 0, 0]; for (let i = 0; i < a.length; i += 3) { const k = P[a[i] + a[i + 1]] - P[a[i]]; if (k) c[a[i + 2] === 6 ? 4 : a[i + 2]] += k; } if (!(c[1] + c[2] + c[3] + c[4]) || !DB.by.has(n)) continue;
    // Cells are about 5 km wide, so a big area's border touches ranges that lie outside it. Drop those slivers unless the area holds a fair part of the species' own range.
    const top = ORDER.find(s => c[s]), k = c[top]; if (total > 60 && !slivers) { let own = 0; for (let i = 0; i < a.length; i += 3) if ((a[i + 2] === 6 ? 4 : a[i + 2]) === top) own += a[i + 1]; if (k / own < .1 && (top === 1 ? k / total < .03 : k <= 3)) continue; }
    out.push({ n, st: top, share: k / total }); }
  return out;
}
export function statusAt(a, i) { let lo = 0, hi = a.length / 3 - 1; while (lo <= hi) { const m = (lo + hi) >> 1, s = a[m * 3]; if (i < s) hi = m - 1; else if (i >= s + a[m * 3 + 1]) lo = m + 1; else return a[m * 3 + 2]; } return 0; }
export function speciesAt(lat, lng) {
  const { w, n, d, nx, ny } = DB.grid, r0 = Math.floor((n - lat) / d), c0 = Math.floor((lng - w) / d);
  for (let k = 0; k <= 3; k++) { // step off open water to the nearest mapped cell
    const best = new Map(); for (let r = r0 - k; r <= r0 + k; r++) for (let c = c0 - k; c <= c0 + k; c++) { if (r < 0 || c < 0 || r >= ny || c >= nx || Math.max(Math.abs(r - r0), Math.abs(c - c0)) !== k) continue; for (const [nm, a] of DB.ranges) { let s = statusAt(a, r * nx + c); if (s === 6) s = 4; if (s && s < 5 && DB.by.has(nm)) best.set(nm, better(best.get(nm), s)); } }
    if (best.size) return [...best].map(([n, st]) => ({ n, st, share: 1 }));
  }
  return [];
}

/* ---- distances ---- */
const RAD = Math.PI / 180; export const DIRS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
export const bearing = (dx, dy) => (Math.atan2(dx, dy) / RAD + 360) % 360; export const compass = b => DIRS[Math.round(b / 45) % 8];
export function nearestRange(name, lat, lng) {
  const a = DB.ranges.get(name); if (!a) return null; const { w, n, d, nx } = DB.grid, kx = 111.32 * Math.cos(lat * RAD), fc = (lng - w) / d - .5; let best = 1e18, bx = 0, by = 0, only = 0; for (let i = 2; i < a.length; i += 3) if (a[i] === 2 || a[i] === 3) { only = 1; break; }
  for (let i = 0; i < a.length; i += 3) { const s = a[i + 2]; if (s > 3 || only && s === 1) continue; const r = Math.floor(a[i] / nx), c = a[i] % nx, q = Math.min(c + a[i + 1] - 1, Math.max(c, fc)), dx = (w + (q + .5) * d - lng) * kx, dy = (n - (r + .5) * d - lat) * 110.95, D = dx * dx + dy * dy; if (D < best) { best = D; bx = dx; by = dy; } }
  const km = Math.sqrt(best); return best > 1e17 ? null : { km: km < 5 ? 0 : km, b: bearing(bx, by), old: !only };
}
const inRing = (x, y, R) => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) if ((R[i][1] > y) !== (R[j][1] > y) && x < (R[j][0] - R[i][0]) * (y - R[i][1]) / (R[j][1] - R[i][1]) + R[i][0]) c = !c; return c; };
export function parcaAt(lat, lng) {
  const kx = 111.32 * Math.cos(lat * RAD), ky = 110.95, inside = []; let best = { km: 1e9 };
  for (const p of DB.parcas) for (const poly of p.g) {
    if (inRing(lng, lat, poly[0]) && !poly.slice(1).some(h => inRing(lng, lat, h))) { if (!inside.includes(p)) inside.push(p); continue; }
    for (const R of poly) for (let i = 1; i < R.length; i++) { const ax = (R[i - 1][0] - lng) * kx, ay = (R[i - 1][1] - lat) * ky, dx = (R[i][0] - lng) * kx - ax, dy = (R[i][1] - lat) * ky - ay, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0, x = ax + t * dx, y = ay + t * dy, km = Math.hypot(x, y); if (km < best.km) best = { p, km, b: bearing(x, y) }; }
  }
  return { inside, near: best };
}

let LANDS;
/** Public and protected land near a point: for each kind of owner the places within `km`, nearest first, or the single nearest one within 100 miles. Each place is stored as the 0.01-degree cells it touches, so a distance is good to about half a mile. */
export async function landsNear(lat, lng, km = 48.3) {
  LANDS ??= Promise.all([get('lands.json'), get('lands.bin', 'b')]).catch(e => { LANDS = null; throw e; }); const [J, B] = await LANDS, NC = J.nc, kx = 111.32 * Math.cos(lat * RAD), fc = (lng - LEFT) / RES - .5, G = J.g.map(() => []); let p = 0;
  const v = () => { let r = 0, s = 0, x; do { x = B[p++]; r += (x & 127) * 2 ** s; s += 7; } while (x > 127); return r; };
  for (const [name, g, access] of J.u) {
    let n = v(), q = 0, best = 161 * 161, bx = 0, by = 0, hit = false;
    while (n--) { q += v(); const len = v(), r = Math.floor(q / NC), dy = (TOP - (r + .5) * RES - lat) * 110.95; if (dy * dy >= best) continue; const c = q - r * NC, dx = (LEFT + (Math.min(c + len - 1, Math.max(c, fc)) + .5) * RES - lng) * kx, d = dx * dx + dy * dy; if (d < best) { best = d; bx = dx; by = dy; hit = true; } }
    if (hit) G[g].push({ name, access, km: Math.sqrt(best), b: bearing(bx, by) });
  }
  return G.map((L, i) => { L.sort((a, b) => a.km - b.km); const near = L.filter(x => x.km <= km); return { kind: J.g[i], list: near.length ? near : L.slice(0, 1) }; }).filter(x => x.list.length);
}

/* ---- tree ---- */
export function mrca(names) { const T = DB.tree; let path = null; for (const n of names) { let i = DB.tip.get(n); if (i == null) continue; const s = []; while (i >= 0) { s.push(i); i = T[i][0]; } if (!path) path = s; else { const set = new Set(s); path = path.filter(k => set.has(k)); } } if (!path) return null; const i = path[0]; return { i, age: T[i][1], flag: T[i][2], lo: T[i][4], hi: T[i][5] }; }
export function datedAbove(i) { const T = DB.tree; while (i >= 0 && T[i][2]) i = T[i][0]; return i >= 0 ? T[i][1] : null; }
export function subtree(names) {
  const T = DB.tree, kids = new Map(), seen = new Set(); let root = -1;
  for (const n of names) { let i = DB.tip.get(n); while (i != null && i >= 0 && !seen.has(i)) { seen.add(i); const p = T[i][0]; if (p >= 0) { if (!kids.has(p)) kids.set(p, []); kids.get(p).push(i); } else root = i; i = p; } }
  const build = i => { let k = kids.get(i) || []; while (k.length === 1) { i = k[0]; k = kids.get(i) || []; } return k.length ? { i, age: T[i][1], flag: T[i][2], lo: T[i][4], hi: T[i][5], kids: k.map(build).sort((a, b) => size(a) - size(b)) } : { i, age: 0, flag: T[i][2], name: T[i][3], kids: [] }; };
  return root < 0 ? null : build(root);
}
export const size = t => t.kids.length ? t.kids.reduce((s, k) => s + size(k), 0) : 1;
export const tips = t => t.kids.length ? t.kids.flatMap(tips) : [t.name];
const fmt = a => a >= 100 ? Math.round(a) : a >= 10 ? a.toFixed(0) : a >= 1 ? a.toFixed(1) : a.toFixed(2);
export function ageText(m) { if (!m) return 'split not known'; if (m.flag === 1) { const a = datedAbove(m.i); return a ? `not dated, less than ${fmt(a)} million years` : 'not dated'; } if (m.flag === 2) return 'hybrid origin, no single split date'; return `about ${fmt(m.age)} million years ago${m.hi ? ` (${fmt(m.lo)} to ${fmt(m.hi)})` : ''}`; }

/* ---- photos ---- */
const EXT = ['jpg', 'jpeg', 'png', 'gif', 'JPG']; export const LIC = { 'cc-by': 'CC BY', 'cc-by-nc': 'CC BY-NC', 'cc0': 'CC0', 'cc-by-sa': 'CC BY-SA', 'cc-by-nc-sa': 'CC BY-NC-SA' }; const LK = Object.keys(LIC);
export const photo = a => ({ id: a[0], ext: EXT[a[1]], lic: LIC[LK[a[2]]], by: DB.photos.c[a[3]], obs: a[4], url: s => `https://inaturalist-open-data.s3.amazonaws.com/photos/${a[0]}/${s}.${EXT[a[1]]}` });
export const photosOf = (n, k = 'a') => (DB.photos.p[n]?.[k] || []).map(photo);
