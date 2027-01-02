import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises';
globalThis.fetch = async f => { try { const b = await readFile(new URL('../public/' + f, import.meta.url)); return { ok: true, json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; } catch { return { ok: false, status: 404 }; } };
const D = await import('../src/data.js'), K = await import('../src/key.js'), G = await import('../src/geo.js'), Pics = await import('../src/pics.js'); await D.load(); const F = await import('../src/facts.js'); const { DB } = D;
const here = (la, ln, re) => D.speciesAt(la, ln).filter(s => s.st === 2 && re.test(s.n)).map(s => s.n.split(' ')[1]).sort();
test('Desmognathus by place', () => {
  const m = new Map(D.speciesAt(36.1, -81.82).map(q => [q.n, q.st])); assert.equal(m.get('Desmognathus lycos'), 4); assert.ok(m.has('Desmognathus orestes')); // published specimen nearby; mapped only before a split
  assert.deepEqual(here(35.04, -83.19, /^Desmognathus aeneus/), ['aeneus']); assert.ok(!D.speciesAt(35.04, -83.19).some(q => q.n === 'Desmognathus auriculatus'));
});
test('areas', () => {
  const i = D.unitAt(DB.county, 35.053, -83.197); assert.deepEqual(DB.county.u[i].slice(1), ['Macon County', 'NC']); assert.equal(DB.eco.u[D.unitAt(DB.eco, 35.053, -83.197)][2], '66');
  const nc = D.speciesInMask(D.scanArea(DB.county, u => DB.county.u[u][2] === 'NC').mask); assert.ok(nc.length > 160 && nc.filter(s => s.st === 2).length > 100, JSON.stringify([nc.length, nc.filter(s => s.st === 2).length]));
  assert.equal(D.hucName('06010202'), 'Upper Little Tennessee'); const a = D.scanArea(DB.huc, u => DB.huc.u[u][0].startsWith('06010202')); assert.ok(a.lat > 34.8 && a.lat < 35.6 && a.lng < -83 && a.lng > -84); assert.ok(D.speciesInMask(a.mask).some(s => s.n === 'Desmognathus ocoee'));
});
test('PARCAs', () => { const p = D.parcaAt(35.053, -83.197); assert.ok(p.inside.length || p.near.km < 300); assert.ok(DB.parcas.length === 302); });
test('nearest range', () => {
  const q = D.nearestRange('Desmognathus folkertsi', 35.6, -82.3); assert.ok(q.km > 50 && D.compass(q.b).includes('west') && !q.old, JSON.stringify(q)); assert.equal(D.nearestRange('Desmognathus aeneus', 35.053, -83.197).km, 0);
  assert.equal(D.nearestRange('Desmognathus cheaha', 35.053, -83.197), null); // no published map
});
test('tree', () => { const q = D.mrca(['Anaxyrus americanus', 'Anaxyrus fowleri']); assert.ok(q.age > 1 && q.age < 4 && q.lo < q.age && q.age < q.hi, JSON.stringify(q)); const t = D.subtree(['Anaxyrus americanus', 'Anaxyrus fowleri', 'Crotalus horridus']); assert.equal(D.size(t), 3); assert.equal(D.tips(t).length, 3); assert.equal(DB.sp.filter(s => !DB.tip.has(s.n)).length, 0); });
test('key separates or admits it cannot', () => {
  for (const [la, ln] of [[35.053, -83.197], [30.1, -85], [31.9, -109.2], [44.9, -93.2]]) for (const g of ['salamander', 'frog', 'turtle', 'lizard', 'snake']) {
    const L = D.speciesAt(la, ln).map(s => DB.by.get(s.n)).filter(s => s.g === g); if (L.length < 2) continue; const k = K.wholeKey(DB.chars[g].chars, L), ends = new Set(); let worst = 0;
    for (const c of k) for (const o of c.opts) if (o.to.end) { o.to.end.forEach(s => ends.add(s.n)); worst = Math.max(worst, o.to.end.length); }
    assert.equal(ends.size, L.length, g); assert.ok(k.length < 200, `${g} ${k.length}`); console.log(la, g, 'species', L.length, 'couplets', k.length, 'largest unresolved', worst);
  }
});
test('projection round trip and range outlines', () => { const [a, b] = G.unproj(...G.proj(-83.2, 35.05)); assert.ok(Math.abs(a + 83.2) < 1e-6 && Math.abs(b - 35.05) < 1e-6); assert.ok(G.proj(-83, 40)[1] < G.proj(-83, 30)[1]); for (const n of ['Desmognathus ocoee', 'Coluber constrictor', 'Xantusia gracilis']) { const r = G.shapes(DB.ranges.get(n), DB.grid, s => s > 1); assert.ok(r.length, n); console.log(n, 'rings', r.length); } });
test('the tree holds the SSAR species and nothing else', async () => {
  const ssar = new Map(JSON.parse(await readFile(new URL('../../data/derived/ssar_names.json', import.meta.url))).map(r => [r.sci, r])), tips = [...DB.tip.keys()];
  assert.deepEqual(tips.filter(n => !ssar.has(n)), []); assert.deepEqual([...ssar.values()].filter(r => !r.alien && !DB.tip.has(r.sci)).map(r => r.sci), []); assert.equal(tips.length, new Set(tips).size);
  for (const n of DB.tree) if (n[0] >= 0 && !n[2]) { let p = n[0]; while (p > 0 && DB.tree[p][2]) p = DB.tree[p][0]; assert.ok(DB.tree[p][1] >= n[1] - 1e-6, JSON.stringify(n)); }
});
test('published records draw as spots', () => { const q = G.spots(DB.ranges.get('Desmognathus lycos'), DB.grid, 2); assert.ok(q.length >= 5 && q.length <= 13, String(q.length)); const [lo, la] = G.unproj(...q[0]); assert.ok(lo > -83.5 && lo < -76.5 && la > 33 && la < 37.5, JSON.stringify([lo, la])); });
test('belly photos', async () => {
  const names = Object.keys(DB.under); assert.ok(names.length > 230, String(names.length));
  for (const n of names) { const u = DB.under[n]; assert.ok(DB.by.has(n), n); assert.ok(u.by && u.lic && u.url && (u.obs || u.id), n); assert.ok((await readFile(new URL('../public/' + u.f, import.meta.url))).length > 2000, n); }
  const L = DB.sp.filter(s => s.g === 'snake'), q = L.filter(s => Pics.photo(s, 'belly', 'check')); assert.ok(q.length && q.every(s => s.t.belly.includes('check')));
  assert.equal(Pics.photo(DB.by.get('Phrynosoma blainvillii'), 'belly', 'plain'), null); // that photo shows a spotted belly
});
test('a feature photo is of that species, or says which genus it stands for', () => {
  for (const s of DB.sp) for (const [ch, v] of Object.entries(s.t)) for (const st of v) { const p = Pics.photo(s, ch, st); if (p) assert.equal(p.n, s.n); }
  const L = DB.sp.filter(s => s.n.startsWith('Plethodon ')), r = Pics.relative(L, 'gill', 'n'); assert.equal(r.genus, 'Plethodon'); assert.equal(Pics.relative(L, 'vent', 'mott'), null); assert.equal(Pics.relative(DB.sp.filter(s => s.n.startsWith('Rana ')), 'pads', 'none')?.genus ?? 'Rana', 'Rana');
});
test('the table of missing photos lists each species and form once, and exports as a spreadsheet', () => {
  const L = DB.sp.filter(s => s.n.startsWith('Desmognathus ')), Q = Pics.needs(L), k = Q.flatMap(q => q.rows.map(r => Pics.id(r.s.n, q.ch, r.st))); assert.ok(k.length > 50); assert.equal(new Set(k).size, k.length); assert.ok(Q.every(q => q.ch !== 'hab'));
  const [[name, csv]] = Pics.files(); assert.equal(name, 'pics-needed.csv'); assert.equal(csv.split('\r\n').length - 1, Pics.needs(DB.sp).reduce((t, q) => t + q.rows.length, 0));
});
test('a photo keeps its place only through withPlace', () => {
  const bare = Uint8Array.from([255, 216, 255, 219, 0, 4, 0, 0, 255, 218, 0, 0]); assert.equal(Pics.placeIn(bare), null);
  for (const q of [{ lat: 35.0532, lng: -83.1971 }, { lat: -0.5, lng: 120.25 }]) { const r = Pics.placeIn(Pics.withPlace(bare, q)); assert.ok(Math.abs(r.lat - q.lat) < 1e-5 && Math.abs(r.lng - q.lng) < 1e-5, JSON.stringify(r)); }
});
test('a missing photo is named by species and part', () => { const s = DB.by.get('Ambystoma cingulatum'); assert.equal(Pics.wanted(s, 'vent', 'salt'), 'Frosted Flatwoods Salamander Belly'); for (const x of DB.sp) for (const [ch, d] of Object.entries(DB.chars[x.g].chars)) if (d.w && !d.soft) assert.ok(!/\?/.test(Pics.part(x.g, ch))); });

test('every checked photo belongs to its species, shows an answer that species has, and is on the phone', async () => {
  const { access } = await import('node:fs/promises'); let n = 0;
  for (const [name, F] of Object.entries(DB.shows)) {
    const s = DB.by.get(name); assert.ok(s, name); const ids = new Set(D.photosOf(name).map(p => p.id));
    for (const [ch, M] of Object.entries(F)) for (const [st, id] of Object.entries(M)) { assert.ok(s.t[ch]?.includes(st), `${name} ${ch} ${st}`); assert.ok(ids.has(id), `${name} ${id}`); const p = Pics.photo(s, ch, st); assert.ok(p?.by && p.lic && p.n === name, name); await access(new URL(`../public/${p.src}`, import.meta.url)); n++; }
  }
  assert.ok(n > 2500, String(n));
});
test('features inside a genus', () => {
  const C = DB.chars.lizard.chars, O = DB.sp.filter(s => s.n.startsWith('Ophisaurus ')), ids = Object.keys(C).filter(c => C[c].genus === 'Ophisaurus');
  for (const a of O) for (const b of O) if (a !== b) assert.ok(ids.filter(c => a.t[c] && b.t[c] && !a.t[c].some(x => b.t[c].includes(x))).length >= 2, `${a.n} ${b.n}`);
  assert.ok(K.fits(C['Ophisaurus.mid'], O, 'Ophisaurus.mid')); assert.ok(!K.fits(C['Ophisaurus.mid'], [...O, DB.by.get('Anolis sagrei')], 'Ophisaurus.mid'));
  for (const s of DB.sp) for (const c of Object.keys(s.t)) if (DB.chars[s.g].chars[c]?.genus) { assert.equal(DB.chars[s.g].chars[c].genus, s.n.split(' ')[0]); const e = DB.cite.sp[s.n][c]; assert.ok(e.length && e.every(x => /(page|slide) \d+/.test(DB.cite.src[x[1]][2])), s.n + c); }
});
test('subspecies', () => {
  let n = 0; for (const [sp, x] of Object.entries(DB.subs)) { const s = DB.by.get(sp); for (const [e, [t, p]] of Object.entries(x.t)) { assert.ok(s.sub.some(y => y[0] === e), sp + e); assert.ok(t.length > 10 && /^[ew]\d+$/.test(p)); n++; } } assert.ok(n > 200, String(n));
  for (const s of DB.sp) if (s.sub) assert.equal(new Set(s.sub.map(x => x[1])).size, s.sub.length, s.n);
});

test('short facts at a place', () => {
  const r = F.record('Coluber constrictor', 31.8469, -81.5959); assert.ok(r.km < 41 && r.yr >= 2000, JSON.stringify(r));
  const p = F.record('Glyptemys muhlenbergii', 35.4, -82.5, null, D.unitNear(DB.county, 35.4, -82.5)); assert.ok('co' in p && p.km == null, 'hidden species are packed by county only');
  assert.equal(F.position('Coluber constrictor', 33, -84), 'core'); assert.equal(F.position('Coluber constrictor', 10, -84), null);
  const a = F.now('Lithobates sylvaticus', 'VT', 3); assert.equal(a.word, 'high'); assert.equal(F.now('Lithobates sylvaticus', 'VT', 0).word, 'near 0');
});
test('every habitat note is short and has a source', () => { for (const [n, h] of Object.entries(DB.hab.sp)) if (h.a) { assert.ok(h.u || h.s, n); assert.ok(h.a[0].length <= 72, n); } });
test('the key starts with what can be seen without handling', () => {
  for (const [g, ch] of [['snake', 'belly'], ['frog', 'vent'], ['turtle', 'plas'], ['salamander', 'vent']]) assert.equal(DB.chars[g].chars[ch].hand, 1);
  let seen = 0; for (const [la, ln] of [[35.05, -83.2], [31.85, -81.6], [32.22, -110.97], [44.9, -68.7]]) for (const g of ['salamander', 'frog', 'snake', 'lizard', 'turtle']) { const L = D.speciesAt(la, ln).map(x => DB.by.get(x.n)).filter(s => s.g === g); if (L.length < 4) continue; const Q = K.rank(DB.chars[g].chars, L); if (!Q.some(q => q.look)) continue; seen++; assert.ok(!Q[0].def.hand, `${g} at ${la}: ${Q[0].def.q}`); }
  assert.ok(seen > 10);
});
test('ranges that meet', () => { const r = n => DB.ranges.get(n); assert.ok(D.meet(r('Ambystoma opacum'), r('Ambystoma maculatum'))); assert.ok(!D.meet(r('Ambystoma opacum'), r('Taricha torosa'))); });
