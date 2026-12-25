// Species every herpetologist would expect at a place, and ones that must not appear there.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises';
globalThis.fetch = async f => { try { const b = await readFile(new URL('../public/' + f, import.meta.url)); return { ok: true, json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; } catch { return { ok: false, status: 404 }; } };
const D = await import('../src/data.js'); await D.load(); const { DB } = D;
const C = {
  'Tucson, AZ': [32.22, -110.97, ['Crotalus atrox', 'Heloderma suspectum', 'Incilius alvarius', 'Gopherus morafkai'], ['Gopherus agassizii', 'Crotalus adamanteus', 'Terrapene carolina']],
  'Everglades, FL': [25.75, -80.77, ['Alligator mississippiensis', 'Python bivittatus', 'Agkistrodon conanti', 'Siren lacertina'], ['Agkistrodon piscivorus', 'Desmognathus fuscus']],
  'Olympic Peninsula, WA': [47.86, -123.93, ['Ascaphus truei', 'Rhyacotriton olympicus', 'Dicamptodon copei', 'Taricha granulosa'], ['Ascaphus montanus', 'Rhyacotriton cascadae', 'Crotalus oreganus']],
  'Fredericksburg, TX (west of the copperhead contact zone)': [30.27, -98.87, ['Agkistrodon laticinctus', 'Crotalus atrox'], ['Agkistrodon contortrix', 'Eurycea sosorum']],
  'Austin, TX (in the contact zone, so both copperheads)': [30.265, -97.77, ['Eurycea sosorum', 'Agkistrodon laticinctus', 'Agkistrodon contortrix', 'Incilius nebulifer'], ['Eurycea neotenes']],
  'Ithaca, NY': [42.44, -76.5, ['Plethodon cinereus', 'Desmognathus fuscus', 'Lithobates sylvaticus'], ['Desmognathus conanti', 'Lithobates kauffeldi']],
  'Apalachicola, FL': [30.1, -85.05, ['Amphiuma means', 'Crotalus adamanteus', 'Dryophytes gratiosus'], ['Crotalus atrox']],
  'Ozarks, MO': [36.98, -91.02, ['Cryptobranchus alleganiensis', 'Eurycea longicauda', 'Terrapene triunguis'], ['Terrapene carolina', 'Desmognathus fuscus']],
};
for (const [p, [la, lo, yes, no]] of Object.entries(C)) test(p, () => { const m = new Map(D.speciesAt(la, lo).map(s => [s.n, s.st])); const miss = yes.filter(n => !m.has(n)), wrong = no.filter(n => m.has(n)); assert.deepEqual({ miss, wrong }, { miss: [], wrong: [] }); });
test('areas leave out border slivers', () => { const L = (l, f, v) => D.speciesInMask(D.scanArea(DB[l], i => DB[l].u[i][f] === v).mask).map(s => s.n); const mj = L('eco', 2, '14'); console.log('Mojave', mj.filter(n => ['salamander', 'frog'].includes(DB.by.get(n).g)).join(', ')); assert.ok(mj.includes('Gopherus agassizii') && mj.includes('Crotalus scutulatus')); const fl = L('county', 2, 'FL'); for (const n of ['Regina septemvittata', 'Eurycea wallacei', 'Lampropeltis extenuata']) assert.ok(fl.includes(n), n); });
test('common species are expected, not just possible', () => { for (const [la, lo, L] of [[35.054, -83.198, ['Ambystoma maculatum', 'Lithobates clamitans', 'Crotalus horridus', 'Desmognathus aeneus', 'Thamnophis sirtalis', 'Notophthalmus viridescens']], [42.44, -76.5, ['Anaxyrus americanus', 'Thamnophis sirtalis', 'Chrysemys picta']], [32.22, -110.97, ['Crotalus atrox', 'Heloderma suspectum']]]) { const m = new Map(D.speciesAt(la, lo).map(s => [s.n, s.st])); assert.deepEqual(L.filter(n => m.get(n) !== 2), []); } });
