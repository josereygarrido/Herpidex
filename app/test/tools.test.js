// Life list files, citations, status and areas.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises';
globalThis.fetch = async f => { try { const b = await readFile(new URL('../public/' + f, import.meta.url)); return { ok: true, json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; } catch { return { ok: false, status: 404 }; } };
const mem = new Map(); globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
const D = await import('../src/data.js'), L = await import('../src/life.js'); await D.load(); const { DB } = D;
test('the life list survives CSV with quotes, commas and line breaks', () => {
  L.add({ n: 'Crotalus horridus', w: 'Highlands, NC', lat: 35.053, lng: -83.19, d: '2026-05-01', who: 'A "B" C', note: 'Two lines\nand, a comma' }); const back = L.parse('x.csv', L.csv(L.all())); const e = (back.list || back)[0];
  assert.equal(e.n, 'Crotalus horridus'); assert.equal(e.w, 'Highlands, NC'); assert.equal(e.who, 'A "B" C'); assert.equal(e.note, 'Two lines\nand, a comma'); assert.equal(+e.lat, 35.053); assert.equal(+e.lng, -83.19);
});
test('a spreadsheet does not run a note as a formula', () => { L.add({ n: 'Anaxyrus americanus', w: '=1+1', d: '2026-05-02', who: '', note: '' }); assert.ok(!/(^|,)"?=1/m.test(L.csv(L.all()))); });
test('typed coordinates are read', () => { const c = L.coords('35.05, -83.19'); assert.equal(+c.lat, 35.05); assert.equal(+c.lng, -83.19); assert.equal(L.coords('Highlands').lat, undefined); });
test('every citation names a character the species has, and links to its source', () => {
  for (const [n, E] of Object.entries(DB.cite.sp)) for (const [ch, R] of Object.entries(E)) for (const [st, i, x, k] of R) {
    assert.ok(DB.by.get(n).t[ch].includes(st), `${n} ${ch} ${st}`); const [, t, j, u] = DB.cite.src[i];
    if (u) assert.ok(u.startsWith('https://'), n); if (!x || !u) assert.ok(/, page \d+$|^Slide deck/.test(j) && !x && k !== 1, `${n} ${t}`);   // a printed book: its page, in none of its words
  }
});
test('sources of a genus or family say so, and hand-placed species name their paper', () => {
  for (const [n, E] of Object.entries(DB.cite.sp)) for (const R of Object.values(E)) for (const [, , , k, of] of R) assert.ok(k !== 2 || of, n);
  for (const [n, r] of Object.entries(DB.cite.rel)) { assert.ok(DB.by.has(n), n); assert.ok(!r || (DB.cite.src[r[0]][3].startsWith('https://') && r[1]), n); }
});
test('status is present and names known species', () => {
  assert.ok(Object.keys(DB.status.sp).length > 700); for (const n of Object.keys(DB.status.sp)) assert.ok(DB.by.has(n), n); assert.equal(DB.status.sp['Glyptemys muhlenbergii'].g[0], 'G');
  for (const [q, l] of Object.entries(DB.status.law)) for (const n of [...Object.keys(l.sp), ...Object.keys(l.t || {})]) assert.ok(DB.by.has(n), `${q} ${n}`);
});
test('no Wikipedia text or links', async () => { for (const f of ['background.json', 'status.json', 'evidence.json', 'species.json']) assert.ok(!/wikipedia/i.test(await readFile(new URL('../public/data/' + f, import.meta.url), 'utf8')), f); });
test('a drawn area lists what a circle of the same size lists', () => { const a = D.polyArea([D.ringAround(35.053, -83.19, 16.09)]), A = new Set(D.speciesInMask(a.mask).map(s => s.n)); assert.ok(Math.abs(a.km2 / (Math.PI * 16.09 ** 2) - 1) < .1); assert.ok(A.has('Desmognathus ocoee') && A.size > 60); });
test('federal listings under old names reach the species', () => { for (const [n, k] of [['Anaxyrus houstonensis', 'Endangered'], ['Gambelia sila', 'Endangered'], ['Lithobates chiricahuensis', 'Threatened'], ['Lithobates sevosus', 'Endangered'], ['Plestiodon reynoldsi', 'Threatened'], ['Gopherus agassizii', 'Threatened'], ['Dermochelys coriacea', 'Endangered']]) assert.ok(DB.status.sp[n].f?.some(f => f[0] === k), n); });

test('every lower 48 state has a dated legal source, and its species are in the guide', () => {
  const { law } = DB.status;
  assert.equal(Object.keys(law).length, 48);
  for (const [q, L] of Object.entries(law)) { assert.ok(L.by && L.y && /^https:/.test(L.u), q); for (const [n, v] of Object.entries(L.sp)) assert.ok(DB.by.has(n) && v, `${q} ${n}`); }
});

test('name disagreements belong to species in the guide and link to the list', () => {
  const { names } = DB.status; assert.ok(Object.keys(names).length > 50);
  for (const [n, L] of Object.entries(names)) { assert.ok(DB.by.has(n), n); for (const [w, t, u] of L) assert.ok(w && t && u.startsWith('https://'), n); }
});
