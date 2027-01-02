// Builds an identification key from the character matrix for whichever species are on the table.
export const states = (def, s, ch) => s.t[ch] || (def.none ? ['_'] : null);
export const label = (def, st) => st === '_' ? def.none : def.states[st];
export function split(def, list, ch) { const m = new Map(); for (const s of list) { const v = states(def, s, ch); if (v) for (const x of v) m.set(x, m.get(x) || []); } if (m.size < 2) return m; for (const s of list) for (const x of states(def, s, ch) || m.keys()) m.get(x).push(s); return m; }
const gain = (m, n) => { let t = 0, e = 0; for (const b of m.values()) t += b.length; for (const b of m.values()) e += b.length / t * Math.log2(b.length); return Math.log2(n) - e; };
/** A feature of one genus is asked only when every species in play is of that genus and at least half of them are known for it. */
export const fits = (def, list, ch) => !def.genus || list.every(s => s.n.startsWith(def.genus + ' ')) && list.filter(s => s.t[ch]).length * 2 >= list.length;
/** Best question first. Whatever can be seen without picking the animal up comes before bellies, scale counts and the like, as long as it narrows the list. */
export function rank(chars, list, used = new Set()) {
  const out = []; if (list.length < 2) return out;
  for (const [ch, def] of Object.entries(chars)) { if (!def.w || used.has(ch) || !fits(def, list, ch)) continue; const m = split(def, list, ch); if (m.size < 2) continue; const g = gain(m, list.length); if (g > .02) out.push({ ch, def, m, score: g * def.w * (m.size > 6 ? .75 : 1), look: !def.hand && g > .2 }); }
  return out.sort((a, b) => b.look - a.look || b.score - a.score);
}
/** Whole printed key: numbered couplets; a set of species met twice reuses its couplet. */
export function wholeKey(chars, list) {
  const out = [], memo = new Map();
  const go = (L, used) => {
    const sig = L.map(s => s.n).sort().join('|') + '#' + [...used].filter(ch => split(chars[ch], L, ch).size > 1).sort(); if (memo.has(sig)) return memo.get(sig); if (L.length === 1) return { end: L };
    const best = rank(chars, L, used).find(r => !r.def.soft && [...r.m.values()].every(b => b.length < L.length)) || rank(chars, L, used).find(r => !r.def.soft && Math.min(...[...r.m.values()].map(b => b.length)) < L.length); if (!best || out.length > 400) return { end: L };
    const c = { n: out.length + 1, q: best.def.q, ch: best.ch, all: L, opts: [] }; out.push(c); memo.set(sig, c); const u = new Set(used).add(best.ch);
    for (const [st, b] of best.m) c.opts.push({ st, label: label(best.def, st), to: go(b, u) }); return c;
  };
  go(list, new Set()); return out;
}
