import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises';
globalThis.fetch = async f => { try { const b = await readFile(new URL('../public/' + f, import.meta.url)); return { ok: true, json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; } catch { return { ok: false, status: 404 }; } };
const D = await import('../src/data.js'), K = await import('../src/key.js'), G = await import('../src/geo.js'); await D.load(); const { DB } = D;
const here = (la, ln, re) => D.speciesAt(la, ln).filter(s => s.st === 2 && re.test(s.n)).map(s => s.n.split(' ')[1]).sort();
test('Desmognathus by place', () => {
  assert.deepEqual(here(35.04, -83.19, /^Desmog/), ['aeneus', 'amphileucus', 'aureatus', 'conanti', 'monticola', 'ocoee', 'perlapsus', 'wrighti']);
  assert.deepEqual(here(36.1, -81.82, /^Desmog/), ['fuscus', 'lycos', 'marmoratus', 'mavrokoilius', 'monticola', 'orestes', 'organi']);
});
test('areas', () => {
  const i = D.unitAt(DB.county, 35.053, -83.197); assert.deepEqual(DB.county.u[i].slice(1), ['Macon County', 'NC']); assert.equal(DB.eco.u[D.unitAt(DB.eco, 35.053, -83.197)][2], '66');
  const nc = D.speciesInMask(D.scanArea(DB.county, u => DB.county.u[u][2] === 'NC').mask); assert.ok(nc.filter(s => s.st === 2).length > 150, String(nc.length));
  const h = DB.huc8.u.findIndex(u => u[1] === 'Upper Little Tennessee'), a = D.scanArea(DB.huc8, u => u === h); assert.ok(a.lat > 34.8 && a.lat < 35.6 && a.lng < -83 && a.lng > -84); assert.ok(D.speciesInMask(a.mask).some(s => s.n === 'Desmognathus ocoee'));
});
test('PARCAs', () => { const p = D.parcaAt(35.053, -83.197); assert.ok(p.inside.length || p.near.km < 300); assert.ok(DB.parcas.length === 302); });
test('nearest range', () => { const q = D.nearestRange('Desmognathus cheaha', 35.053, -83.197); assert.ok(q.km > 50 && D.compass(q.b).includes('south'), JSON.stringify(q)); assert.equal(D.nearestRange('Desmognathus ocoee', 35.053, -83.197).km, 0); });
test('tree', () => { assert.ok(Math.abs(D.mrca(['Anaxyrus americanus', 'Anaxyrus fowleri']).age - 4) < .5); const t = D.subtree(['Anaxyrus americanus', 'Anaxyrus fowleri', 'Crotalus horridus']); assert.equal(D.size(t), 3); assert.equal(D.tips(t).length, 3); assert.equal(DB.sp.filter(s => !DB.tip.has(s.n)).length, 0); });
test('key separates or admits it cannot', () => {
  for (const [la, ln] of [[35.053, -83.197], [30.1, -85], [31.9, -109.2], [44.9, -93.2]]) for (const g of ['salamander', 'frog', 'turtle', 'lizard', 'snake']) {
    const L = D.speciesAt(la, ln).map(s => DB.by.get(s.n)).filter(s => s.g === g); if (L.length < 2) continue; const k = K.wholeKey(DB.chars[g].chars, L), ends = new Set(); let worst = 0;
    for (const c of k) for (const o of c.opts) if (o.to.end) { o.to.end.forEach(s => ends.add(s.n)); worst = Math.max(worst, o.to.end.length); }
    assert.equal(ends.size, L.length, g); assert.ok(k.length < 200, `${g} ${k.length}`); console.log(la, g, 'species', L.length, 'couplets', k.length, 'largest unresolved', worst);
  }
});
test('projection round trip and range outlines', () => { const [a, b] = G.unproj(...G.proj(-83.2, 35.05)); assert.ok(Math.abs(a + 83.2) < 1e-6 && Math.abs(b - 35.05) < 1e-6); assert.ok(G.proj(-83, 40)[1] < G.proj(-83, 30)[1]); for (const n of ['Desmognathus ocoee', 'Coluber constrictor', 'Xantusia gracilis']) { const r = G.shapes(DB.ranges.get(n), DB.grid, s => s > 1); assert.ok(r.length, n); console.log(n, 'rings', r.length); } });
