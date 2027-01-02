// Which photo shows which feature of which species, the photos still missing, and the ones a person adds from their phone.
import { DB, photosOf } from './data.js';
import { bury, changed } from './keep.js';
export const UNDER = new Set(['vent', 'belly', 'plas']);
// Whole-animal features that an ordinary portrait shows. Every other feature needs a photo picked for it.
const LOOK = new Set(['build', 'dors', 'dcol', 'patt', 'coll', 'shell', 'dome']);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), slug = n => n.replace(' ', '_');
export const id = (n, ch, st) => `${n}|${ch}|${st}`;
const MINE = new Map(), URLS = new Map();
export const mine = k => MINE.get(k), added = () => [...MINE.values()].sort((a, b) => a.id < b.id ? -1 : 1);
const url = m => { if (!URLS.has(m.id)) URLS.set(m.id, URL.createObjectURL(m.pic)); return URLS.get(m.id); };
/** The photo that shows this feature on this very species, or null. A species that varies counts only when the photo is known to show this form. */
export function photo(s, ch, st) {
  const m = MINE.get(id(s.n, ch, st)); if (m) return { src: url(m), big: url(m), n: s.n, by: m.by || 'you', lic: 'on this device', own: true };
  const v = s.t[ch]; if (st !== '_' && !v?.includes(st)) return null;
  const f = DB.features[s.g]?.[ch]?.[st]; if (f?.n === s.n) return { ...f, src: f.f, big: f.url };
  const u = UNDER.has(ch) && DB.under[s.n]; if (u && (u.st ? u.st === st : v.length === 1)) return { ...u, src: u.f, big: u.url, n: s.n };
  const w = DB.shows[s.n]?.[ch]?.[st], A = w && photosOf(s.n), p = A?.find(p => p.id === w); if (p) return { src: LOOK.has(ch) && A[0] === p ? `thumb/${slug(s.n)}.webp` : `show/${w}.webp`, big: p.url('large'), n: s.n, by: p.by, lic: p.lic };
  if (st === '_' || (LOOK.has(ch) || ch === 'limb' && s.g === 'lizard') && v.length === 1) { const p = DB.photos.p[s.n]?.a && photosOf(s.n)[0]; if (p) return { src: `thumb/${slug(s.n)}.webp`, big: p.url('large'), n: s.n, by: p.by, lic: p.lic }; }
  return null;
}
/** A picked example from the same genus, for body parts. Colors and bellies differ within a genus, so they never use one. */
export function relative(L, ch, st) {
  if (UNDER.has(ch) || LOOK.has(ch) || !L.length) return null; const f = DB.features[L[0].g]?.[ch]?.[st], g = f?.n.split(' ')[0];
  return f && L.some(s => s.n.startsWith(g + ' ')) ? { ...f, src: f.f, big: f.url, genus: g } : null;
}
/** What a photo has to show, by group and character. */
const PART = { salamander: { gill: 'Gills', feet: 'Feet', groove: 'Nostril', jaw: 'Jaw', tail: 'Tail', build: 'Whole body', dors: 'Back', dcol: 'Back color', vent: 'Belly' }, frog: { pupil: 'Eye', skin: 'Skin', par: 'Parotoid glands', crest: 'Top of head', pads: 'Toe tips', fold: 'Back folds', eyemask: 'Side of head', spade: 'Hind foot', dors: 'Back', dcol: 'Back color', vent: 'Belly', build: 'Whole body' }, turtle: { shell: 'Shell', limb: 'Feet', hinge: 'Plastron hinges', keel: 'Shell ridges', head: 'Head', dors: 'Top of shell', plas: 'Plastron', dome: 'Shell from the side', dcol: 'Shell color' }, crocodilian: { snout: 'Snout', dcol: 'Whole body' }, lizard: { limb: 'Legs', lid: 'Eye', pads: 'Toes', scal: 'Back scales', fold: 'Side fold', coll: 'Neck', belly: 'Belly', patt: 'Back', dcol: 'Whole body' }, snake: { rattle: 'Tail tip', pit: 'Side of head', head: 'Top of head', pupil: 'Eye', scale: 'Back scales', anal: 'Anal scale', snout: 'Snout', patt: 'Back', belly: 'Belly', dcol: 'Whole body' } };
export const part = (g, ch) => PART[g]?.[ch] || DB.chars[g].chars[ch].q.replace(/\?.*/, '');
/** "Frosted Flatwoods Salamander Belly". The form is added when one species has several. */
export const wanted = (s, ch, st) => `${s.c} ${part(s.g, ch)}${st && st !== '_' && s.t[ch]?.length > 1 ? `, ${DB.chars[s.g].chars[ch].states[st].toLowerCase()}` : ''}`;
const asked = s => Object.entries(DB.chars[s.g].chars).filter(([ch, d]) => d.w && !d.soft && !d.free && !d.genus && s.t[ch]);
/** Every species and feature with no photo, by feature. Rows with a photo added on this phone stay, so it can be changed. */
export function needs(L) {
  const m = new Map(); for (const s of L) for (const [ch, d] of asked(s)) for (const st of s.t[ch]) { const k = `${s.g} ${ch}`, own = MINE.has(id(s.n, ch, st)); if (!own && photo(s, ch, st)) continue; if (!m.has(k)) m.set(k, { k, g: s.g, ch, def: d, rows: [], left: 0 }); const q = m.get(k); q.rows.push({ s, st, own }); q.left += !own; }
  return [...m.values()];
}

/* ---- photos on this device ---- */
let db; const open = () => db ??= new Promise((ok, no) => { const r = indexedDB.open('herpidex-pics', 1); r.onupgradeneeded = () => r.result.createObjectStore('p', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (mode, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('p', mode, { durability: 'strict' }), q = f(t.objectStore('p')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); };
/** Version 1.4.0 kept the camera's file beside a photo that held a place. Those copies are dropped. */
export const load = async () => { for (const m of await run('readonly', s => s.getAll()).catch(() => [])) { if (m.raw) { m.raw = null; run('readwrite', s => s.put(m)).catch(() => { }); } MINE.set(m.id, m); } };
/** The place a camera wrote into a JPEG, or null. */
export function placeIn(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), end = b.length; if (end < 12 || v.getUint16(0) !== 0xffd8) return null;
  for (let p = 2; p + 4 < end && b[p] === 0xff && b[p + 1] !== 0xda; p += 2 + v.getUint16(p + 2)) {
    if (b[p + 1] !== 0xe1 || p + 18 > end || v.getUint32(p + 4) !== 0x45786966) continue;
    try {
      const t = p + 10, le = v.getUint16(t) === 0x4949, u16 = o => v.getUint16(o, le), u32 = o => v.getUint32(o, le), dir = d => Object.fromEntries(Array.from({ length: u16(d) }, (_, i) => [u16(d + 2 + i * 12), d + 2 + i * 12]));
      const g = dir(t + u32(t + 4))[0x8825]; if (!g) return null; const G = dir(t + u32(g + 8)); if (!G[2] || !G[4]) return null;
      const deg = (tag, ref) => { const o = t + u32(G[tag] + 8), q = i => u32(o + i * 8) / (u32(o + i * 8 + 4) || 1); return (q(0) + q(1) / 60 + q(2) / 3600) * (/[SW]/.test(String.fromCharCode(G[ref] ? v.getUint8(G[ref] + 8) : 78)) ? -1 : 1); };
      const lat = deg(2, 1), lng = deg(4, 3); return Number.isFinite(lat) && Number.isFinite(lng) && (lat || lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
    } catch { return null; }
  }
  return null;
}
/** Writes one thing into a cleaned JPEG: the place. */
export function withPlace(b, { lat, lng }) {
  const e = new Uint8Array(138), v = new DataView(e.buffer), T = 10; v.setUint16(0, 0xffe1); v.setUint16(2, 136); v.setUint32(4, 0x45786966); v.setUint16(T, 0x4d4d); v.setUint16(T + 2, 42); v.setUint32(T + 4, 8);
  const put = (o, tag, type, n, val) => { v.setUint16(o, tag); v.setUint16(o + 2, type); v.setUint32(o + 4, n); if (type === 2) v.setUint8(o + 8, val); else v.setUint32(o + 8, val); };
  v.setUint16(T + 8, 1); put(T + 10, 0x8825, 4, 1, 26); v.setUint16(T + 26, 4); put(T + 28, 1, 2, 2, lat < 0 ? 83 : 78); put(T + 40, 2, 5, 3, 80); put(T + 52, 3, 2, 2, lng < 0 ? 87 : 69); put(T + 64, 4, 5, 3, 104);
  const dms = (o, x) => { x = Math.round(Math.abs(x) * 3600 * 1000); [[Math.floor(x / 3600000), 1], [Math.floor(x / 60000) % 60, 1], [x % 60000, 1000]].forEach(([a, c], i) => { v.setUint32(o + i * 8, a); v.setUint32(o + i * 8 + 4, c); }); };
  dms(T + 80, lat); dms(T + 104, lng); const o = new Uint8Array(b.length + e.length); o.set(b.subarray(0, 2)); o.set(e, 2); o.set(b.subarray(2), 2 + e.length); return o;
}
/** Redraws the picture, which leaves out everything the camera wrote into the file, its location included. */
async function clean(file) {
  const im = new Image(), u = URL.createObjectURL(file); im.src = u; try { await im.decode(); } catch { throw new Error('unreadable'); } finally { URL.revokeObjectURL(u); } // an image element turns the picture upright on every web view
  const W = im.naturalWidth, H = im.naturalHeight, k = Math.min(1, 2400 / Math.max(W, H)), c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k);
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('unreadable')), 'image/jpeg', .9));
}
const forgetUrl = k => { if (URLS.has(k)) { URL.revokeObjectURL(URLS.get(k)); URLS.delete(k); } };
/** Keeps a photo without the camera's data (EXIF). The place goes back in only when the person asked for it. */
export async function add(k, file, by, keepPlace = false) {
  let pic = await clean(file); const at = keepPlace ? placeIn(new Uint8Array(await file.slice(0, 262144).arrayBuffer())) : null; if (at) pic = new Blob([withPlace(new Uint8Array(await pic.arrayBuffer()), at)], { type: 'image/jpeg' });
  const m = { id: k, pic, raw: null, by: by || '', at: Date.now() }; await take(m); changed(); return { ...m, place: !!at };
}
/** Puts a photo on this device, or takes one off. */
export async function take(m, k = m.id) { if (m?.raw) m = { ...m, raw: null }; await run('readwrite', s => m ? s.put(m) : s.delete(k)); forgetUrl(k); if (m) MINE.set(k, m); else MINE.delete(k); }
export async function remove(k) { bury(`pic:${k}`); await take(null, k); changed(); }

/* ---- export ---- */
const word = (g, ch, st) => { const d = DB.chars[g].chars[ch]; return [d.q, st === '_' ? d.none : d.states[st]]; };
const cell = x => { x = String(x ?? ''); if (/^[=+\-@\t]/.test(x)) x = `'${x}`; return /[",\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
const fileOf = m => `photos/${m.id.replace(/\|/g, '-').replace(/[^\w.+-]/g, '_')}.jpg`;
/** Files for the notes package: the photos, and one table of photos added and still needed. */
export function files() {
  const rows = needs(DB.sp).flatMap(q => q.rows.map(({ s, st, own }) => { const m = own && MINE.get(id(s.n, q.ch, st)); return [wanted(s, q.ch, st), s.c, s.n, ...word(s.g, q.ch, st), m ? 'added' : 'needed', m ? fileOf(m) : '', m ? m.by : '']; }));
  return [['pics-needed.csv', '\ufeff' + [['Photo needed', 'Common name', 'Latin name', 'Feature', 'Form', 'Status', 'File', 'Photographer'], ...rows].map(r => r.map(cell).join(',')).join('\r\n')], ...added().map(m => [fileOf(m), m.pic])];
}
export const html = () => added().map(m => { const [n, ch, st] = m.id.split('|'), s = DB.by.get(n); return s ? `<section><h2>${esc(s.c)} (<i>${esc(n)}</i>)</h2><p>${esc(part(s.g, ch))}${m.by ? `. Photo ${esc(m.by)}` : ''}</p><p><img src="${fileOf(m)}"></p></section>` : ''; }).join('');

/* ---- the table ---- */
/** Draws the expandable table into `el`. Each feature opens to its species, and each row takes a photo. */
export function table(el, L, { icon, say, group = '', head = true }) {
  const Q = needs(L), left = Q.reduce((t, q) => t + q.left, 0), gs = new Set(Q.map(q => q.g)).size > 1;
  el.innerHTML = `${head ? `<p class="soft"><b data-left>${left.toLocaleString('en-US')}</b> photos needed for ${L.length} species. Added photos export with the editor notes.</p>` : ''}<label class="to">Photographer<input data-by value="${esc(localStorage.getItem('hx.picby') || '')}" placeholder="Name for the photo credit" autocomplete="name"></label><label class="keep"><input type="checkbox" data-loc> Save the photo’s location</label><p class="soft small">Camera data (EXIF) is removed from every photo you add.</p>${Q.map((q, i) => `<details data-q="${i}" data-key="${q.k}"><summary><span>${gs ? `${esc(group && group[q.g] || q.g)}: ` : ''}${esc(part(q.g, q.ch))} <small>${q.left}</small></span></summary><div></div></details>`).join('') || '<p>Every feature has a photo.</p>'}`;
  const row = (q, r, j) => { const k = id(r.s.n, q.ch, r.st), m = MINE.get(k); return `<tr data-r="${j}"><td>${esc(wanted(r.s, q.ch, r.st))}<small>(<i>${esc(r.s.n)}</i>)</small></td><td>${m ? `<img src="${url(m)}" alt="Your photo"><button class="btn sm" data-off>Remove</button>` : `<label class="btn sm">${icon('plus')}Photo<input class="vh" type="file" accept="image/*" aria-label="Add a photo: ${esc(wanted(r.s, q.ch, r.st))}"></label>`}</td></tr>`; };
  el.querySelector('[data-by]').onchange = e => localStorage.setItem('hx.picby', e.target.value.trim());
  el.querySelectorAll('details[data-q]').forEach(d => { d.ontoggle = () => { if (!d.open || d.lastElementChild.innerHTML) return; const q = Q[d.dataset.q]; d.lastElementChild.innerHTML = `<table class="need"><tbody>${q.rows.map((r, j) => row(q, r, j)).join('')}</tbody></table>`; }; });
  const redo = (tr, was) => { const d = tr.closest('details'), q = Q[d.dataset.q], r = q.rows[tr.dataset.r]; r.own = MINE.has(id(r.s.n, q.ch, r.st)); q.left += !r.own - was; const n = document.createElement('tbody'); n.innerHTML = row(q, r, tr.dataset.r); tr.replaceWith(n.firstElementChild); d.querySelector('summary small').textContent = q.left; const t = el.querySelector('[data-left]'); if (t) t.textContent = Q.reduce((a, x) => a + x.left, 0).toLocaleString('en-US'); };
  el.onchange = async e => {
    if (e.target.type !== 'file' || !e.target.files[0]) return; const tr = e.target.closest('tr'), q = Q[tr.closest('details').dataset.q], r = q.rows[tr.dataset.r]; e.target.parentNode.style.opacity = .5;
    const loc = el.querySelector('[data-loc]').checked; try { const m = await add(id(r.s.n, q.ch, r.st), e.target.files[0], el.querySelector('[data-by]').value.trim(), loc), t = m.place ? 'Saved with its location. Other camera data removed.' : loc ? 'Saved. This photo came without a location.' : 'Saved. Camera data removed.'; redo(tr, 1); say(t); el.querySelector(`details[data-q="${Q.indexOf(q)}"] tr[data-r="${q.rows.indexOf(r)}"] td:last-child`)?.insertAdjacentHTML('beforeend', `<small>${t}</small>`); }
    catch (x) { redo(tr, 1); say(`Photo not saved: ${x.message}`); const c = el.querySelector(`details[data-q="${Q.indexOf(q)}"] tr[data-r="${q.rows.indexOf(r)}"] td:last-child`); c?.insertAdjacentHTML('beforeend', '<small>Not saved. Try a JPEG, or free some space.</small>'); }
  };
  el.onclick = async e => { const b = e.target.closest('[data-off]'); if (!b) return; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Really?'; return; } const tr = b.closest('tr'), q = Q[tr.closest('details').dataset.q], r = q.rows[tr.dataset.r]; await remove(id(r.s.n, q.ch, r.st)); redo(tr, 0); say('Photo removed'); };
}
