// Basemap tiles warped into the app's own projection, and boundary lines read straight from the packed area rasters.
import { DB, GEO, windowOf } from './data.js';
import { proj, unproj } from './geo.js';
export const BASEMAPS = {
  none: { t: 'Herpidex' },
  sat: { t: 'Satellite', max: 16, url: (z, x, y) => `https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/${z}/${y}/${x}`, by: 'Imagery: <a href="https://www.usgs.gov/programs/national-geospatial-program/national-map" target="_blank" rel="noopener">USGS The National Map</a>' },
  topo: { t: 'Topographic', max: 16, url: (z, x, y) => `https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/${z}/${y}/${x}`, by: 'Map: <a href="https://www.usgs.gov/programs/national-geospatial-program/national-map" target="_blank" rel="noopener">USGS The National Map</a>' },
  osm: { t: 'OpenStreetMap', max: 19, url: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`, by: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>' },
};
const R = Math.PI / 180, KM = 6.371; // one map unit is 6.371 km
const tx = (lng, z) => (lng + 180) / 360 * 2 ** z, ty = (lat, z) => (1 - Math.asinh(Math.tan(lat * R)) / Math.PI) / 2 * 2 ** z, lngOf = (x, z) => x / 2 ** z * 360 - 180, latOf = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** z))) / R;
/** Longitude and latitude box of a view. */
export function viewBox(v, w, h) { const b = [180, 90, -180, -90]; for (let i = 0; i <= 8; i++) for (const [x, y] of [[w * i / 8, 0], [w * i / 8, h], [0, h * i / 8], [w, h * i / 8], [w * i / 8, h / 2]]) { const [a, c] = unproj((x - v.x) / v.k, (y - v.y) / v.k); if (!Number.isFinite(a + c)) continue; b[0] = Math.min(b[0], a); b[1] = Math.min(b[1], c); b[2] = Math.max(b[2], a); b[3] = Math.max(b[3], c); } return b; }
const TILES = new Map(); let failed = 0;
export const tilesFailed = () => failed;
function tile(kind, z, x, y, done) {
  const k = `${kind}/${z}/${x}/${y}`; let t = TILES.get(k); if (t) { TILES.delete(k); TILES.set(k, t); return t; }
  t = { im: new Image(), ok: false }; t.im.crossOrigin = 'anonymous'; if (window.Capacitor?.isNativePlatform?.()) t.im.referrerPolicy = 'no-referrer'; t.im.onload = () => { t.ok = true; failed = 0; done(); }; t.im.onerror = () => { failed++; done(); setTimeout(() => TILES.delete(k), 15000); }; t.im.src = BASEMAPS[kind].url(z, x, y); TILES.set(k, t); if (TILES.size > 260) TILES.delete(TILES.keys().next().value); return t;
}
/** Draws the basemap under a view. `r` is the device pixel ratio. */
export function drawTiles(c, kind, v, w, h, r, done) {
  const b = viewBox(v, w, h), lat = Math.max(-80, Math.min(80, (b[1] + b[3]) / 2)), mpp = KM * 1000 / v.k; let z = Math.max(3, Math.min(BASEMAPS[kind].max, Math.round(Math.log2(156543 * Math.cos(lat * R) / mpp) + (r > 1.5 ? .4 : 0))));
  const range = () => [Math.floor(tx(b[0], z)), Math.floor(ty(Math.min(84, b[3]), z)), Math.floor(tx(b[2], z)), Math.floor(ty(Math.max(-84, b[1]), z))]; let q = range(); while (z > 3 && (q[2] - q[0] + 1) * (q[3] - q[1] + 1) > 70) { z--; q = range(); }
  const n = z < 6 ? 8 : z < 8 ? 4 : z < 11 ? 2 : 1, N = 2 ** z; c.save(); c.imageSmoothingEnabled = true;
  for (let y = Math.max(0, q[1]); y <= Math.min(N - 1, q[3]); y++) for (let x = q[0]; x <= q[2]; x++) {
    const t = tile(kind, z, x, y, done); if (!t.ok) continue; const s = t.im.naturalWidth / n, P = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const [a, d] = proj(lngOf(x + i / n, z), latOf(y + j / n, z)); P.push([(a * v.k + v.x) * r, (d * v.k + v.y) * r]); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = P[j * (n + 1) + i], e = P[j * (n + 1) + i + 1], f = P[(j + 1) * (n + 1) + i], a1 = (e[0] - o[0]) / s, b1 = (e[1] - o[1]) / s, c1 = (f[0] - o[0]) / s, d1 = (f[1] - o[1]) / s, g = .6 / Math.max(.05, Math.hypot(a1, b1)); c.setTransform(a1, b1, c1, d1, o[0], o[1]); c.drawImage(t.im, i * s, j * s, s, s, 0, 0, s + g, s + g); }
  }
  c.restore();
}
/* ---- boundaries ---- */
const huc = k => ({ src: 'huc', key: () => { const m = new Map(); return DB.huc.u.map(u => { const c = u[0].slice(0, k); if (!m.has(c)) m.set(c, m.size + 1); return m.get(c); }); }, code: u => DB.huc.u[u][0].slice(0, k), loc: (u, name) => ({ layer: 'huc', f: 'pre', v: DB.huc.u[u][0].slice(0, k), label: `${name || 'HUC ' + DB.huc.u[u][0].slice(0, k)} watershed` }) });
const eco = f => ({ src: 'eco', key: () => { const m = new Map(); return DB.eco.u.map(u => { if (!m.has(u[f])) m.set(u[f], m.size + 1); return m.get(u[f]); }); }, code: u => DB.eco.u[u][f], loc: (u, name) => ({ layer: 'eco', f, v: DB.eco.u[u][f], label: name }) });
export const LAYERS = {
  h6: { t: 'HUC6', g: 'Watersheds', c: '#0a5bd3', w: 2, ...huc(6) }, h8: { t: 'HUC8', g: 'Watersheds', c: '#1583d6', w: 1.6, min: 1.6, ...huc(8) }, h10: { t: 'HUC10', g: 'Watersheds', c: '#28a0c9', w: 1.2, min: 6, ...huc(10) }, h12: { t: 'HUC12', g: 'Watersheds', c: '#45b5b0', w: 1, min: 14, ...huc(12) },
  e1: { t: 'Level I', g: 'Ecoregions', c: '#7a2d00', w: 2.4, ...eco(6) }, e2: { t: 'Level II', g: 'Ecoregions', c: '#9c4a00', w: 2, ...eco(4) }, e3: { t: 'Level III', g: 'Ecoregions', c: '#b8690a', w: 1.5, ...eco(2) }, e4: { t: 'Level IV', g: 'Ecoregions', c: '#cf8d2e', w: 1, min: 2, ...eco(0) },
  co: { t: 'Counties', g: 'Places', c: '#5a5a5a', w: 1, src: 'county', key: () => DB.county.u.map((_, i) => i + 1), min: 1.2, code: u => DB.county.u[u][1], loc: (u, name) => ({ layer: 'county', f: 'i', v: u, label: name }) },
  pa: { t: 'Public PARCAs', g: 'Places', c: '#c2186b', w: 2.2 },
};
const KEYS = new Map(), keyOf = k => { if (!KEYS.has(k)) KEYS.set(k, Int32Array.from([0, ...LAYERS[k].key()])); return KEYS.get(k); };
const WIN = new Map();
function windowFor(src, b) {
  const { RES, TOP, LEFT } = GEO, r0 = Math.max(0, Math.floor((TOP - b[3]) / RES) - 4), c0 = Math.max(0, Math.floor((b[0] - LEFT) / RES) - 4), r1 = Math.min(DB[src].off.length, Math.ceil((TOP - b[1]) / RES) + 4), c1 = Math.min(5800, Math.ceil((b[2] - LEFT) / RES) + 4); if (r1 <= r0 || c1 <= c0) return null;
  const step = Math.max(1, Math.ceil(Math.max((r1 - r0) / 900, (c1 - c0) / 1400))), id = [r0, c0, r1, c1, step].join(), old = WIN.get(src); if (old?.id === id) return old; const h = Math.ceil((r1 - r0) / step), w = Math.ceil((c1 - c0) / step), o = { id, r0, c0, step, h, w, a: windowOf(DB[src], r0, c0, h, w, step) }; WIN.set(src, o); return o;
}
/** An overlay the size of the view: layer boundaries, the shaded richness of a chosen area, and a veil outside that area.
 * `area` is rows of runs (see data.js), `cells` a function from range cell to ink (0 = none). */
export function overlay(v, w, h, on, { segs, cells, veil } = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), im = g.createImageData(w, h), px = new Uint32Array(im.data.buffer), { RES, TOP, LEFT } = GEO, { nx, ny, w: gw, n: gn, d } = DB.grid, b = viewBox(v, w, h), rgb = (s, a = 255) => (a << 24 | parseInt(s.slice(5, 7), 16) << 16 | parseInt(s.slice(3, 5), 16) << 8 | parseInt(s.slice(1, 3), 16)) >>> 0;
  const row = new Int32Array(w * h), col = new Int32Array(w * h); for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o++) { const [a, c] = unproj((x + .5 - v.x) / v.k, (y + .5 - v.y) / v.k); row[o] = Math.floor((TOP - c) / RES); col[o] = Math.floor((a - LEFT) / RES); }
  if (segs) { // which pixels are inside the chosen area
    const inside = new Uint8Array(w * h), k = Math.round(d / RES), line = new Map(), rowBits = r => { if (!line.has(r)) { const q = segs[r], u = new Uint8Array(5800); if (q) for (let i = 0; i < q.length; i += 2) u.fill(1, q[i], q[i] + q[i + 1]); line.set(r, q ? u : null); } return line.get(r); };
    for (let o = 0; o < px.length; o++) { const u = row[o] >= 0 ? rowBits(row[o]) : null; if (u && col[o] >= 0 && u[col[o]]) { inside[o] = 1; if (cells) { const gr = Math.floor(row[o] / k), gc = Math.floor(col[o] / k); if (gr < ny && gc < nx) px[o] = cells(gr * nx + gc); } } else if (veil) px[o] = veil; }
    const e = rgb('#d63f1d'); for (let y = 1, o = w + 1; y < h - 1; y++, o += 2) for (let x = 1; x < w - 1; x++, o++) if (inside[o] && !(inside[o - 1] && inside[o + 1] && inside[o - w] && inside[o + w])) { px[o] = e; px[o - 1] = e; px[o - w] = e; }
  }
  for (const k of Object.keys(LAYERS)) { const L = LAYERS[k]; if (!on.has(k) || !L.src || v.k < (L.min || 0)) continue; const W = windowFor(L.src, b); if (!W) continue; const K = keyOf(k), ink = rgb(L.c), at = o => { const y = Math.floor((row[o] - W.r0) / W.step), x = Math.floor((col[o] - W.c0) / W.step); return y < 0 || x < 0 || y >= W.h || x >= W.w ? 0 : K[W.a[y * W.w + x]]; };
    let up = new Int32Array(w), cur = new Int32Array(w); for (let x = 0; x < w; x++) up[x] = at(x); for (let y = 1; y < h; y++) { const s = y * w; for (let x = 0; x < w; x++) cur[x] = at(s + x); for (let x = 1; x < w; x++) if (cur[x] !== cur[x - 1] || cur[x] !== up[x]) { px[s + x] = ink; if (L.w > 1.4) { px[s + x - 1] = ink; if (L.w > 1.9) px[s + x - w] = ink; } } [up, cur] = [cur, up]; }
  }
  g.putImageData(im, 0, 0); return cv;
}
