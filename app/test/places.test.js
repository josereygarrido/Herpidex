// Species every herpetologist would expect at a place, ones that must not appear there, and where each map comes from.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises';
globalThis.fetch = async f => { try { const b = await readFile(new URL('../public/' + f, import.meta.url)); return { ok: true, json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; } catch { return { ok: false, status: 404 }; } };
const D = await import('../src/data.js'); await D.load(); const { DB } = D, at = (la, lo) => new Map(D.speciesAt(la, lo).map(s => [s.n, s.st]));
const C = {
  'Tucson, AZ': [32.22, -110.97, ['Crotalus atrox', 'Heloderma suspectum', 'Incilius alvarius', 'Gopherus morafkai'], ['Crotalus adamanteus', 'Terrapene carolina']],
  'Everglades, FL': [25.75, -80.77, ['Alligator mississippiensis', 'Agkistrodon conanti', 'Siren lacertina'], ['Desmognathus fuscus', 'Crotalus atrox']],
  'Olympic Peninsula, WA': [47.86, -123.93, ['Ascaphus truei', 'Rhyacotriton olympicus', 'Dicamptodon copei', 'Taricha granulosa'], ['Ascaphus montanus', 'Rhyacotriton cascadae', 'Crotalus oreganus']],
  'Austin, TX': [30.265, -97.77, ['Eurycea sosorum', 'Agkistrodon laticinctus', 'Agkistrodon contortrix', 'Incilius nebulifer'], ['Eurycea neotenes', 'Agkistrodon conanti']],
  'Ithaca, NY': [42.44, -76.5, ['Plethodon cinereus', 'Desmognathus fuscus', 'Lithobates sylvaticus'], ['Desmognathus conanti', 'Lampropeltis annulata']],
  'Apalachicola, FL': [30.1, -85.05, ['Amphiuma means', 'Crotalus adamanteus', 'Dryophytes gratiosus'], ['Crotalus atrox']],
  'Ozarks, MO': [36.98, -91.02, ['Cryptobranchus alleganiensis', 'Eurycea longicauda'], ['Desmognathus fuscus']],
};
const near = (la, lo, miles = 10) => new Map(D.speciesInMask(D.circle(la, lo, miles * 1.609), true).map(s => [s.n, s.st]));
test('sea turtles and terrapins only on the coast', () => {
  const sea = ['Caretta caretta', 'Chelonia mydas', 'Lepidochelys kempii', 'Dermochelys coriacea', 'Malaclemys terrapin'];
  for (const [la, lo] of [[31.8469, -81.5959], [26.013, -80.3137]]) { const m = near(la, lo); assert.deepEqual(sea.filter(n => m.has(n)), [], `${la}`); }
  for (const [la, lo] of [[31.99, -80.85], [26.01, -80.12]]) { const m = near(la, lo); assert.deepEqual(sea.filter(n => !m.has(n)), [], `${la}`); }
});
test('Pembroke Pines, FL: every turtle with a population within 10 miles', () => {
  const m = near(26.013, -80.3137), native = ['Pseudemys nelsoni', 'Pseudemys peninsularis', 'Pseudemys floridana', 'Apalone ferox', 'Gopherus polyphemus', 'Terrapene carolina', 'Chelydra serpentina', 'Deirochelys reticularia', 'Kinosternon baurii', 'Kinosternon steindachneri', 'Sternotherus odoratus'], brought = ['Trachemys scripta', 'Trachemys venusta', 'Apalone spinifera', 'Chrysemys picta', 'Graptemys pseudogeographica'];
  assert.deepEqual(native.filter(n => !m.has(n) || m.get(n) === 3), []); assert.deepEqual(brought.filter(n => m.get(n) !== 3), []);
  for (const n of ['Iguana iguana', 'Python bivittatus', 'Osteopilus septentrionalis', 'Rhinella marina', 'Anolis sagrei', 'Agama picticauda']) assert.equal(m.get(n), 3, n);
  for (const n of ['Rhinella horribilis', 'Phrynosoma cornutum', 'Lampropeltis californiae']) assert.ok(!m.has(n), n);
});
test('introduced species only where they have a population', () => {
  for (const [la, lo, L] of [[40.71, -74.0, ['Podarcis siculus', 'Trachemys scripta']], [29.95, -90.07, ['Anolis sagrei', 'Osteopilus septentrionalis', 'Hemidactylus turcicus']], [39.12, -84.5, ['Podarcis muralis']], [32.72, -117.16, ['Trachemys scripta', 'Lithobates catesbeianus']]]) { const m = near(la, lo); assert.deepEqual(L.filter(n => m.get(n) !== 3), [], `${la}`); }
  for (const [la, lo, L] of [[41.88, -87.63, ['Anolis sagrei', 'Osteopilus septentrionalis']], [44.98, -93.27, ['Anolis sagrei']], [40.71, -74.0, ['Osteopilus septentrionalis', 'Pelodiscus sinensis', 'Iguana iguana']]]) { const m = near(la, lo); assert.deepEqual(L.filter(n => m.has(n)), [], `${la}`); }
});
test('gaps in old maps are filled from records', () => { for (const [la, lo, n] of [[39.85, -74.53, 'Dryophytes andersonii'], [39.85, -74.53, 'Lithobates virgatipes'], [42.4, -71.5, 'Emydoidea blandingii'], [26.2, -98.2, 'Plestiodon tetragrammus']]) assert.ok(near(la, lo).has(n), n); });
test('a wider circle never loses species, and watersheds nest', () => {
  const a = near(35.053, -83.197, 5), b = near(35.053, -83.197, 40); assert.deepEqual([...a.keys()].filter(n => !b.has(n)), []); assert.ok(b.size > a.size);
  const code = DB.huc.u[D.unitNear(DB.huc, 35.053, -83.197)][0], cells = [12, 10, 8, 6].map(k => D.scanArea(DB.huc, u => DB.huc.u[u][0].startsWith(code.slice(0, k))).mask.reduce((t, x) => t + x, 0)); for (const k of [6, 8, 10, 12]) assert.ok(D.hucName(code.slice(0, k)), String(k)); assert.ok(cells[0] <= cells[1] && cells[1] < cells[2] && cells[2] < cells[3], cells.join());
});
for (const [p, [la, lo, yes, no]] of Object.entries(C)) test(p, () => { const m = at(la, lo); assert.deepEqual({ miss: yes.filter(n => !m.has(n)), wrong: no.filter(n => m.has(n)) }, { miss: [], wrong: [] }); });
test('areas leave out border slivers', () => { const L = (l, f, v) => D.speciesInMask(D.scanArea(DB[l], i => DB[l].u[i][f] === v).mask).map(s => s.n), mj = L('eco', 2, '14'), fl = L('county', 2, 'FL'); assert.ok(mj.includes('Gopherus agassizii') && mj.includes('Crotalus scutulatus')); for (const n of ['Regina septemvittata', 'Eurycea wallacei', 'Lampropeltis extenuata']) assert.ok(fl.includes(n), n); });
test('species with their own published map are listed as mapped', () => { for (const [la, lo, L] of [[35.054, -83.198, ['Ambystoma maculatum', 'Lithobates clamitans', 'Crotalus horridus', 'Desmognathus aeneus', 'Thamnophis sirtalis', 'Notophthalmus viridescens']], [42.44, -76.5, ['Anaxyrus americanus', 'Thamnophis sirtalis', 'Chrysemys picta']], [32.22, -110.97, ['Crotalus atrox', 'Heloderma suspectum']]]) { const m = at(la, lo); assert.deepEqual(L.filter(n => m.get(n) !== 2), []); } });
test('every range is published, named, and not from iNaturalist', () => {
  const OK = /^(U\.S\. Geological Survey, Gap|Global Assessment of Reptile Distributions|Pyron and Beamer|type specimens)|and others \d{4}$|Jockusch 2021$|^Lazell 1998$/, EST = /USGS Nonindigenous Aquatic Species database|Gap Analysis Project/, bad = [];
  for (const s of DB.sp) { const r = s.r; if (/inat/i.test(JSON.stringify(r))) bad.push([s.n, 'iNaturalist']); if ((r.k === 'none') === DB.ranges.has(s.n)) bad.push([s.n, 'map and label disagree']); if (r.k !== 'none' && !r.s) bad.push([s.n, 'no source']); if (r.k === 'map' && !OK.test(r.s)) bad.push([s.n, r.s]); if (s.al && r.k !== 'none' && (r.k !== 'est' || !EST.test(r.s))) bad.push([s.n, r.k, r.s]); }
  assert.deepEqual(bad, []);
});
test('a map older than a split never counts as the species’ own', () => { for (const s of DB.sp) if (s.r.k === 'old') { const a = DB.ranges.get(s.n); for (let i = 2; i < a.length; i += 3) assert.ok(a[i] !== 2, s.n); assert.ok(s.r.o, s.n); } });
test('public land near a point', async () => {
  const at = async (la, ln) => new Map((await D.landsNear(la, ln)).map(x => [x.kind, x.list])), has = (L, re, mi) => L?.some(x => re.test(x.name) && x.km * .6214 <= mi);
  const h = await at(35.05, -83.2); assert.ok(has(h.get('National forests, by ranger district'), /^Nantahala Ranger District/, 2)); assert.ok(has(h.get('National parks'), /Blue Ridge Parkway/, 24)); assert.ok(has(h.get('State wildlife areas'), /Warwoman/, 10));
  const g = await at(31.8469, -81.5959); assert.ok(has(g.get('Military land, permission needed'), /^Fort Stewart/, 2)); assert.ok(has(g.get('State wildlife areas'), /Richmond Hill/, 18));
  const t = await at(32.22, -110.97); assert.equal(D.compass(t.get('National parks').find(x => /Saguaro/.test(x.name)).b), 'west');
});
