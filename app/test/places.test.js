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
for (const [p, [la, lo, yes, no]] of Object.entries(C)) test(p, () => { const m = at(la, lo); assert.deepEqual({ miss: yes.filter(n => !m.has(n)), wrong: no.filter(n => m.has(n)) }, { miss: [], wrong: [] }); });
test('areas leave out border slivers', () => { const L = (l, f, v) => D.speciesInMask(D.scanArea(DB[l], i => DB[l].u[i][f] === v).mask).map(s => s.n), mj = L('eco', 2, '14'), fl = L('county', 2, 'FL'); assert.ok(mj.includes('Gopherus agassizii') && mj.includes('Crotalus scutulatus')); for (const n of ['Regina septemvittata', 'Eurycea wallacei', 'Lampropeltis extenuata']) assert.ok(fl.includes(n), n); });
test('species with their own published map are listed as mapped', () => { for (const [la, lo, L] of [[35.054, -83.198, ['Ambystoma maculatum', 'Lithobates clamitans', 'Crotalus horridus', 'Desmognathus aeneus', 'Thamnophis sirtalis', 'Notophthalmus viridescens']], [42.44, -76.5, ['Anaxyrus americanus', 'Thamnophis sirtalis', 'Chrysemys picta']], [32.22, -110.97, ['Crotalus atrox', 'Heloderma suspectum']]]) { const m = at(la, lo); assert.deepEqual(L.filter(n => m.get(n) !== 2), []); } });
test('every range is published, named, and not from iNaturalist', () => {
  const OK = /^(U\.S\. Geological Survey, Gap|Global Assessment of Reptile Distributions|Pyron and Beamer|type specimens)|and others \d{4}$|Jockusch 2021$|^Lazell 1998$/, bad = [];
  for (const s of DB.sp) { const r = s.r; if (/inat/i.test(JSON.stringify(r))) bad.push([s.n, 'iNaturalist']); if ((r.k === 'none') === DB.ranges.has(s.n)) bad.push([s.n, 'map and label disagree']); if (r.k !== 'none' && !r.s) bad.push([s.n, 'no source']); if (r.k === 'map' && !OK.test(r.s)) bad.push([s.n, r.s]); }
  assert.deepEqual(bad, []);
});
test('a map older than a split never counts as the species’ own', () => { for (const s of DB.sp) if (s.r.k === 'old') { const a = DB.ranges.get(s.n); for (let i = 2; i < a.length; i += 3) assert.ok(a[i] === 1 || a[i] === 5, s.n); assert.ok(s.r.o, s.n); } });
