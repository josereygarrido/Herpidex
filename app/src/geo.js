// Albers equal-area projection (contiguous US) and hand-inked range shapes.
const R = Math.PI / 180, p1 = 29.5 * R, p2 = 45.5 * R, p0 = 37.5 * R, l0 = -96 * R, n = (Math.sin(p1) + Math.sin(p2)) / 2, C = Math.cos(p1) ** 2 + 2 * n * Math.sin(p1), r0 = Math.sqrt(C - 2 * n * Math.sin(p0)) / n;
export const proj = (lng, lat) => { const r = Math.sqrt(C - 2 * n * Math.sin(lat * R)) / n, t = n * (lng * R - l0); return [r * Math.sin(t) * 1000, (r * Math.cos(t) - r0) * 1000]; };
export const unproj = (x, y) => { x /= 1000; y = r0 + y / 1000; const r = Math.hypot(x, y), t = Math.atan2(x, y); return [(t / n + l0) / R, Math.asin((C - r * r * n * n) / (2 * n)) / R]; };

/** Smooth outlines (marching squares on a softened grid), returned as projected rings. */
export function shapes(runs, grid, keep) {
  const { nx, ny, w, n: N, d } = grid; let r1 = 1e9, r2 = -1, c1 = 1e9, c2 = -1; for (let i = 0; i < runs.length; i += 3) if (keep(runs[i + 2])) { const r = Math.floor(runs[i] / nx), c = runs[i] % nx; r1 = Math.min(r1, r); r2 = Math.max(r2, r); c1 = Math.min(c1, c); c2 = Math.max(c2, c + runs[i + 1]); }
  if (r2 < 0) return []; r1 -= 3; c1 -= 3; const W = c2 - c1 + 4, H = r2 - r1 + 4; let f = new Float32Array(W * H);
  for (let i = 0; i < runs.length; i += 3) if (keep(runs[i + 2])) { const o = (Math.floor(runs[i] / nx) - r1) * W + runs[i] % nx - c1; f.fill(1, o, o + runs[i + 1]); }
  const g = new Float32Array(W * H); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const o = y * W + x; g[o] = (f[o] * 4 + (f[o - 1] + f[o + 1] + f[o - W] + f[o + W]) * 2 + f[o - W - 1] + f[o - W + 1] + f[o + W - 1] + f[o + W + 1]) / 16; }
  const T = .24, next = new Map(), pt = new Map(), key = (x, y, e) => (y * W + x) * 2 + e; // e0: edge to the right, e1: edge downward
  const at = (x, y, e) => { const k = key(x, y, e); if (!pt.has(k)) { const a = g[y * W + x], b = e ? g[(y + 1) * W + x] : g[y * W + x + 1], t = (T - a) / (b - a); pt.set(k, e ? [x, y + t] : [x + t, y]); } return k; };
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const o = y * W + x, m = (g[o] > T) | (g[o + 1] > T) << 1 | (g[o + W + 1] > T) << 2 | (g[o + W] > T) << 3; if (!m || m === 15) continue;
    const t = () => at(x, y, 0), r = () => at(x + 1, y, 1), b = () => at(x, y + 1, 0), l = () => at(x, y, 1), s = (a, q) => { if (next.has(a)) next.get(a).push(q); else next.set(a, [q]); };
    switch (m) { case 1: s(l(), t()); break; case 2: s(t(), r()); break; case 3: s(l(), r()); break; case 4: s(r(), b()); break; case 5: s(l(), t()); s(r(), b()); break; case 6: s(t(), b()); break; case 7: s(l(), b()); break; case 8: s(b(), l()); break; case 9: s(b(), t()); break; case 10: s(t(), r()); s(b(), l()); break; case 11: s(b(), r()); break; case 12: s(r(), l()); break; case 13: s(r(), t()); break; case 14: s(t(), l()); }
  }
  const rings = []; for (const k0 of [...next.keys()]) { let k = k0; const P = []; while (next.get(k)?.length) { P.push(pt.get(k)); k = next.get(k).pop(); } if (P.length > 2) rings.push(P); }
  return rings.map(P => { const Q = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; Q.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); } return Q.map(([x, y]) => proj(w + (x + c1 + .5) * d, N - (y + r1 + .5) * d)); });
}
export const path = rings => { const p = new Path2D(); for (const R of rings) { R.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); } return p; };
/** Centres of the cells with one status, projected: published records are drawn as spots, never joined into a range. */
export function spots(runs, { nx, w, n: N, d }, st) { const o = []; for (let i = 0; i < runs.length; i += 3) if (runs[i + 2] === st) for (let k = 0; k < runs[i + 1]; k++) { const a = runs[i] + k; o.push(proj(w + (a % nx + .5) * d, N - (Math.floor(a / nx) + .5) * d)); } return o; }
