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
const asked = s => Object.entries(DB.chars[s.g].chars).filter(([ch, d]) => d.w && !d.soft && !d.free && s.t[ch]);
/** Every species and feature with no photo, by feature. Rows with a photo added on this phone stay, so it can be changed. */
export function needs(L) {
  const m = new Map(); for (const s of L) for (const [ch, d] of asked(s)) for (const st of s.t[ch]) { const k = `${s.g} ${ch}`, own = MINE.has(id(s.n, ch, st)); if (!own && photo(s, ch, st)) continue; if (!m.has(k)) m.set(k, { k, g: s.g, ch, def: d, rows: [], left: 0 }); const q = m.get(k); q.rows.push({ s, st, own }); q.left += !own; }
  return [...m.values()];
}

/* ---- photos on this device ---- */
let db; const open = () => db ??= new Promise((ok, no) => { const r = indexedDB.open('herpidex-pics', 1); r.onupgradeneeded = () => r.result.createObjectStore('p', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (mode, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('p', mode, { durability: 'strict' }), q = f(t.objectStore('p')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); };
export const load = async () => { for (const m of await run('readonly', s => s.getAll()).catch(() => [])) MINE.set(m.id, m); };
/** True when a JPEG carries a GPS block. */
export function hasPlace(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), end = b.length; if (end < 12 || v.getUint16(0) !== 0xffd8) return false;
  for (let p = 2; p + 4 < end && b[p] === 0xff && b[p + 1] !== 0xda; p += 2 + v.getUint16(p + 2)) {
    if (b[p + 1] !== 0xe1 || p + 18 > end || v.getUint32(p + 4) !== 0x45786966) continue; const t = p + 10, le = v.getUint16(t) === 0x4949, d = t + v.getUint32(t + 4, le); if (d + 2 > end) return false;
    for (let i = 0, n = v.getUint16(d, le); i < n && d + 14 + i * 12 <= end; i++) if (v.getUint16(d + 2 + i * 12, le) === 0x8825) return true;
  }
  return false;
}
/** Redraws the picture, which leaves out everything the camera wrote into the file, its location included. */
async function clean(file) {
  const im = new Image(), u = URL.createObjectURL(file); im.src = u; try { await im.decode(); } catch { throw new Error('unreadable'); } finally { URL.revokeObjectURL(u); } // an image element turns the picture upright on every web view
  const W = im.naturalWidth, H = im.naturalHeight, k = Math.min(1, 2400 / Math.max(W, H)), c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k);
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('unreadable')), 'image/jpeg', .9));
}
const forgetUrl = k => { if (URLS.has(k)) { URL.revokeObjectURL(URLS.get(k)); URLS.delete(k); } };
export async function add(k, file, by) {
  const pic = await clean(file), raw = hasPlace(new Uint8Array(await file.slice(0, 262144).arrayBuffer())) ? new Blob([await file.arrayBuffer()], { type: 'image/jpeg' }) : null, m = { id: k, pic, raw, by: by || '', at: Date.now() };
  await take(m); changed(); return m;
}
/** Puts a photo on this device, or takes one off. */
export async function take(m, k = m.id) { await run('readwrite', s => m ? s.put(m) : s.delete(k)); forgetUrl(k); if (m) MINE.set(k, m); else MINE.delete(k); }
export async function remove(k) { bury(`pic:${k}`); await take(null, k); changed(); }
export const located = () => added().some(m => m.raw);

/* ---- export ---- */
const word = (g, ch, st) => { const d = DB.chars[g].chars[ch]; return [d.q, st === '_' ? d.none : d.states[st]]; };
const cell = x => { x = String(x ?? ''); if (/^[=+\-@\t]/.test(x)) x = `'${x}`; return /[",\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
const fileOf = m => `photos/${m.id.replace(/\|/g, '-').replace(/[^\w.+-]/g, '_')}.jpg`;
/** Files for the notes package: the photos, and one table of photos added and still needed. Locations stay out unless asked for. */
export function files(place = false) {
  const rows = needs(DB.sp).flatMap(q => q.rows.map(({ s, st, own }) => { const m = own && MINE.get(id(s.n, q.ch, st)); return [s.c, s.n, ...word(s.g, q.ch, st), m ? 'added' : 'needed', m ? fileOf(m) : '', m ? m.by : '']; }));
  return [['pics-needed.csv', '\ufeff' + [['Common name', 'Latin name', 'Feature', 'Form', 'Photo', 'File', 'Photographer'], ...rows].map(r => r.map(cell).join(',')).join('\r\n')], ...added().map(m => [fileOf(m), place && m.raw || m.pic])];
}
export const html = () => added().map(m => { const [n, ch, st] = m.id.split('|'), s = DB.by.get(n); return s ? `<section><h2>${esc(s.c)} (<i>${esc(n)}</i>)</h2><p>${word(s.g, ch, st).map(esc).join(' ')}${m.by ? `. Photo ${esc(m.by)}` : ''}</p><p><img src="${fileOf(m)}"></p></section>` : ''; }).join('');

/* ---- the table ---- */
/** Draws the expandable table into `el`. Each feature opens to its species, and each row takes a photo. */
export function table(el, L, { icon, say, group = '', head = true }) {
  const Q = needs(L), left = Q.reduce((t, q) => t + q.left, 0), gs = new Set(Q.map(q => q.g)).size > 1;
  el.innerHTML = `${head ? `<p class="soft"><b data-left>${left.toLocaleString('en-US')}</b> photos needed for ${L.length} species. Added photos export with the editor notes.</p>` : ''}<label class="to">Photographer<input data-by value="${esc(localStorage.getItem('hx.picby') || '')}" placeholder="Name for the photo credit" autocomplete="name"></label>${Q.map((q, i) => `<details data-q="${i}" data-key="${q.k}"><summary><span>${gs ? `${esc(group && group[q.g] || q.g)}: ` : ''}${esc(q.def.q)} <small>${q.left}</small></span></summary><div></div></details>`).join('') || '<p>Every feature has a photo.</p>'}`;
  const row = (q, r, j) => { const k = id(r.s.n, q.ch, r.st), m = MINE.get(k); return `<tr data-r="${j}"><td>${esc(r.s.c)} (<i>${esc(r.s.n)}</i>)</td><td>${esc(q.def.states[r.st])}</td><td>${m ? `<img src="${url(m)}" alt="Your photo"><button class="btn sm" data-off>Remove</button>` : `<label class="btn sm">${icon('plus')}Photo<input class="vh" type="file" accept="image/*" aria-label="Add a photo: ${esc(r.s.c)}, ${esc(q.def.states[r.st])}"></label>`}</td></tr>`; };
  el.querySelector('[data-by]').onchange = e => localStorage.setItem('hx.picby', e.target.value.trim());
  el.querySelectorAll('details[data-q]').forEach(d => { d.ontoggle = () => { if (!d.open || d.lastElementChild.innerHTML) return; const q = Q[d.dataset.q]; d.lastElementChild.innerHTML = `<table class="need"><thead><tr><th>Species</th><th>Shows</th><th>Photo</th></tr></thead><tbody>${q.rows.map((r, j) => row(q, r, j)).join('')}</tbody></table>`; }; });
  const redo = (tr, was) => { const d = tr.closest('details'), q = Q[d.dataset.q], r = q.rows[tr.dataset.r]; r.own = MINE.has(id(r.s.n, q.ch, r.st)); q.left += !r.own - was; const n = document.createElement('tbody'); n.innerHTML = row(q, r, tr.dataset.r); tr.replaceWith(n.firstElementChild); d.querySelector('summary small').textContent = q.left; const t = el.querySelector('[data-left]'); if (t) t.textContent = Q.reduce((a, x) => a + x.left, 0).toLocaleString('en-US'); };
  el.onchange = async e => {
    if (e.target.type !== 'file' || !e.target.files[0]) return; const tr = e.target.closest('tr'), q = Q[tr.closest('details').dataset.q], r = q.rows[tr.dataset.r]; e.target.parentNode.style.opacity = .5;
    try { await add(id(r.s.n, q.ch, r.st), e.target.files[0], el.querySelector('[data-by]').value.trim()); redo(tr, 1); say('Photo saved on this device'); }
    catch (x) { redo(tr, 1); say(`Photo not saved: ${x.message}`); const c = el.querySelector(`details[data-q="${Q.indexOf(q)}"] tr[data-r="${q.rows.indexOf(r)}"] td:last-child`); c?.insertAdjacentHTML('beforeend', '<small>Not saved. Try a JPEG, or free some space.</small>'); }
  };
  el.onclick = async e => { const b = e.target.closest('[data-off]'); if (!b) return; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Really?'; return; } const tr = b.closest('tr'), q = Q[tr.closest('details').dataset.q], r = q.rows[tr.dataset.r]; await remove(id(r.s.n, q.ch, r.st)); redo(tr, 0); say('Photo removed'); };
}
