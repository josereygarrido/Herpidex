// The life list: what was seen, where, when and with whom. It stays on the device until the person exports it.
import { keep, kept, forget, bury, changed } from './keep.js';
import { DB } from './data.js';
import { give } from './device.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), KEY = 'hx.life';
export const all = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const put = L => { const t = Date.now(); localStorage.setItem(KEY, JSON.stringify(L)); localStorage.setItem(KEY + '.t', t); return keep('life', { t, L }); };
export const set = put;
/** Take the copy on disk when it is newer than what the web view still had. */
export async function restore() { const k = await kept('life'); if (k?.L && k.t > +(localStorage.getItem(KEY + '.t') || 0)) { localStorage.setItem(KEY, JSON.stringify(k.L)); localStorage.setItem(KEY + '.t', k.t); } }
/** Keep a half-written entry, and put it back on that species' page. */
let hold; export const draft = f => { clearTimeout(hold); hold = setTimeout(() => keep('entry', { n: f.dataset.life, q: Object.fromEntries(new FormData(f)) }), 250); };
export const done = () => { clearTimeout(hold); return forget('entry'); };
export async function resume(el, n) { const k = await kept('entry'), f = el?.querySelector('.lifeform'); if (k?.n !== n || !f) return; for (const [a, v] of Object.entries(k.q)) if (f.elements[a]) f.elements[a].value = v; f.closest('details').open = true; }
export const of = n => all().filter(x => x.n === n);
export function add(x) { const L = all(); L.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ...x }); put(L); changed(); }
export const remove = id => { bury(`life:${id}`); put(all().filter(x => x.id !== id)); changed(); };
const at = x => Number.isFinite(x.lat) && Number.isFinite(x.lng), nameOf = x => { const s = DB.by.get(x.n); return s ? `${s.c} (${s.n})` : x.n || x.t || 'Unnamed place'; };
export const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
/** Reads "35.05, -83.19" out of a typed place. */
export function coords(t) { const m = String(t).match(/(-?\d{1,2}\.\d+)\s*[, ]\s*(-?\d{2,3}\.\d+)/); return m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180 ? { lat: +m[1], lng: +m[2] } : {}; }
/* ---- files ---- */
const COLS = ['Common name', 'Latin name', 'Where', 'Latitude', 'Longitude', 'When', 'With whom', 'Notes'], cell = v => { let s = String(v ?? ''); if (typeof v !== 'number' && /^[=+\-@\t]/.test(s)) s = `'${s}`; /* a spreadsheet must not run it */ return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
export const csv = L => '\ufeff' + [COLS, ...L.map(x => [DB.by.get(x.n)?.c || x.t || '', x.n, x.w, x.lat, x.lng, x.d, x.who, x.note])].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
export const kml = L => `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Herpidex life list</name>\n${L.filter(at).map(x => `<Placemark><name>${esc(nameOf(x))}</name><description>${esc([x.w, x.d, x.who && 'With ' + x.who, x.note].filter(Boolean).join('\n'))}</description><ExtendedData>${[['latin', x.n], ['where', x.w], ['when', x.d], ['who', x.who], ['notes', x.note]].filter(q => q[1]).map(([k, v]) => `<Data name="${k}"><value>${esc(v)}</value></Data>`).join('')}</ExtendedData><Point><coordinates>${x.lng},${x.lat}</coordinates></Point></Placemark>`).join('\n')}\n</Document></kml>\n`;
export function readCsv(t) { const R = [[]]; let q = false, c = ''; t = t.replace(/^\ufeff/, ''); for (let i = 0; i < t.length; i++) { const ch = t[i]; if (q) { if (ch === '"' && t[i + 1] === '"') { c += '"'; i++; } else if (ch === '"') q = false; else c += ch; } else if (ch === '"') q = true; else if (ch === ',') { R.at(-1).push(c); c = ''; } else if (ch === '\n') { R.at(-1).push(c); c = ''; R.push([]); } else if (ch !== '\r') c += ch; } R.at(-1).push(c); return R.filter(r => r.some(x => x.trim())); }
/** The species a line of text names, by Latin name first and then by common name. */
export function species(t) { const s = String(t || ''); for (const m of s.matchAll(/\b([A-Z][a-z]+ [a-z]{3,})\b/g)) if (DB.by.has(m[1])) return m[1]; const l = s.toLowerCase(); return DB.sp.filter(x => l.includes(x.c.toLowerCase())).sort((a, b) => b.c.length - a.c.length)[0]?.n || ''; }
const num = v => v === '' || v == null || !Number.isFinite(+v) ? undefined : +v;
export function parse(name, text) {
  if (/\.csv$/i.test(name)) {
    const [h, ...R] = readCsv(text), f = (...k) => h.findIndex(x => k.some(y => x.trim().toLowerCase() === y)), ix = { c: f('common name', 'name', 'title'), n: f('latin name', 'scientific name', 'species'), w: f('where', 'place', 'location'), lat: f('latitude', 'lat', 'y'), lng: f('longitude', 'lng', 'lon', 'long', 'x'), d: f('when', 'date'), who: f('with whom', 'who'), note: f('notes', 'note', 'comment', 'description') }, g = (r, k) => ix[k] < 0 ? '' : (r[ix[k]] || '').trim().replace(/^'(?=[=+\-@])/, '');
    return R.map(r => ({ n: species(g(r, 'n')) || species(g(r, 'c')), t: g(r, 'c'), w: g(r, 'w'), lat: num(g(r, 'lat')), lng: num(g(r, 'lng')), d: g(r, 'd'), who: g(r, 'who'), note: g(r, 'note') }));
  }
  if (/\.(geo)?json$/i.test(name)) return (JSON.parse(text).features || []).filter(x => x.geometry?.type === 'Point').map(({ geometry: g, properties: p = {} }) => { const t = p.name || p.Title || p.location?.name || ''; return { n: species(t), t, w: p.location?.address || t, lat: g.coordinates[1], lng: g.coordinates[0], d: (p.date || p.Published || '').slice(0, 10), who: '', note: p.Comment || p.description || '' }; });
  const X = new DOMParser().parseFromString(text, 'text/xml'); if (X.querySelector('parsererror')) throw new Error('This file is damaged.');
  return [...X.getElementsByTagName('Placemark')].map(p => { const g = k => p.getElementsByTagName(k)[0]?.textContent.trim() || '', e = Object.fromEntries([...p.getElementsByTagName('Data')].map(q => [q.getAttribute('name'), q.textContent.trim()])), pt = p.getElementsByTagName('Point')[0], [lng, lat] = (pt?.textContent || '').trim().split(',').map(Number), t = g('name'), text = g('description').replace(/<[^>]+>/g, ' '); return { n: species(e.latin) || species(t) || species(text), t, w: e.where || t, lat: pt ? lat : undefined, lng: pt ? lng : undefined, d: e.when || '', who: e.who || '', note: e.notes || (e.latin ? '' : text.trim()) }; }).filter(at);
}
export function merge(R) { const L = all(), k = x => [x.n || x.t, x.w, x.d, x.lat, x.lng].join('|'), have = new Set(L.map(k)), fresh = R.filter(x => !have.has(k(x)) && have.add(k(x))); fresh.forEach((x, i) => { x.id = Date.now().toString(36) + 'i' + i; }); put([...L, ...fresh]); changed(); return fresh.length; }
/* ---- the form on a species page, and the list ---- */
export function form(n, loc, icon) {
  const L = of(n), here = loc && loc.lat != null ? `${loc.label ? loc.label + ' · ' : ''}${loc.lat.toFixed(5)}, ${loc.lng.toFixed(5)}` : '';
  return `<details class="lifebox"${L.length ? '' : ''}><summary>${L.length ? `On your life list (${L.length})` : 'Add to life list'}</summary>${L.length ? `<ul class="seen">${L.map(x => `<li><span>${esc([x.d, x.w].filter(Boolean).join(', '))}${x.who ? `<small>With ${esc(x.who)}</small>` : ''}</span><button data-unlife="${esc(x.id)}" aria-label="Delete this entry">${icon('x')}</button></li>`).join('')}</ul>` : ''}
<form class="lifeform" data-life="${esc(n)}"><label>Where<input name="w" value="${esc(here)}" placeholder="Place, or coordinates" autocomplete="off" required></label><label>When<input name="d" type="date" value="${today()}" max="${today()}" required></label><label>With whom<input name="who" autocomplete="off"></label><label>Notes<input name="note" autocomplete="off"></label><div class="chips"><button class="btn full">Save</button><a class="btn" href="#life">Open life list</a></div></form></details>`;
}
let msg = '', warn = '';
export function page(el, { icon, back, link, say, backup = '', kept: where = 'Saved on this device.' }) {
  const L = all().sort((a, b) => (b.d || '').localeCompare(a.d || '')), kinds = new Set(L.map(x => x.n).filter(Boolean)).size, on = L.filter(at).length;
  const li = x => { const s = DB.by.get(x.n); return `<li><span>${s ? `<a href="${link(x.n)}"><b>${esc(s.c)}</b> (<i>${esc(s.n)}</i>)</a>` : `<b>${esc(x.t || 'Unnamed place')}</b>`}<small>${esc([x.d, x.w].filter(Boolean).join(', '))}${x.who ? `. With ${esc(x.who)}` : ''}${x.note ? `. ${esc(x.note)}` : ''}</small>${at(x) ? `<a class="small" href="https://www.google.com/maps/search/?api=1&query=${x.lat},${x.lng}" target="_blank" rel="noopener">Open in Google Maps</a>` : ''}</span><button data-unlife="${esc(x.id)}" aria-label="Delete this entry">${icon('x')}</button></li>`; };
  el.innerHTML = `<div class="bar">${back}</div><div class="body pad"><div class="sec"><h1>Life list</h1><p>${kinds} species, ${L.length} ${L.length === 1 ? 'entry' : 'entries'}. ${where}</p></div>
<div class="chips"><button class="btn" data-exp="csv" ${L.length ? '' : 'disabled'}>${icon('save')} CSV</button><button class="btn" data-exp="kml" ${on ? '' : 'disabled'}>${icon('save')} Google Maps (KML)</button><label class="btn">Import<input class="vh" type="file" id="lifein" accept=".csv,.kml,.json,.geojson"></label></div>
${warn ? `<div class="flag" role="alert"><p><b>Exact spots can expose rare species to collectors.</b> The file holds the coordinates of ${on} ${on === 1 ? 'entry' : 'entries'}.</p><div class="chips" style="margin-top:10px"><button class="btn full" data-expgo="${warn}">Export with coordinates</button>${warn === 'csv' ? '<button class="btn" data-expgo="csv0">Export without them</button>' : ''}<button class="btn" data-expgo="">Cancel</button></div></div>` : ''}<p class="small" role="status" style="margin-top:8px">${esc(msg)}</p>
<details><summary>Move it to and from Google Maps</summary><ol class="how"><li>Export the KML file here.</li><li>Open <a href="https://www.google.com/maps/d/" target="_blank" rel="noopener">Google My Maps</a> on a computer, create a map and choose Import.</li><li>The map then shows in Google Maps under You, Maps.</li><li>To bring points back, use Export to KML in My Maps, tick “Export as KML”, and import that file here. CSV and Google Takeout’s Saved Places.json also work.</li></ol></details>
${L.length ? `<ul class="seen big">${L.map(li).join('')}</ul>` : '<p class="none">Open a species and choose “Add to life list”.</p>'}${backup}</div>`;
  const again = () => page(el, { icon, back, link, say, backup, kept: where });
  el.onclick = async e => {
    const x = e.target.closest('[data-exp],[data-expgo],[data-unlife]'); if (!x) return; const d = x.dataset; msg = '';
    if (d.unlife) { remove(d.unlife); return again(); } if (d.exp) { if (d.exp === 'csv' && !on) d.expgo = 'csv'; else { warn = d.exp; return again(); } } warn = ''; const k = d.expgo;
    try { if (k === 'kml') await give('herpidex-life-list.kml', new Blob([kml(L)], { type: 'application/vnd.google-earth.kml+xml' })); else if (k) await give('herpidex-life-list.csv', new Blob([csv(k === 'csv0' ? L.map(q => ({ ...q, lat: '', lng: '', w: q.w?.replace(/(?:\s*·\s*)?-?\d{1,2}\.\d+\s*[, ]\s*-?\d{2,3}\.\d+/, '') })) : L)], { type: 'text/csv' })); } catch (er) { msg = `The file was not exported: ${er.message}`; } again();
  };
  const f = el.querySelector('#lifein'); f.onchange = async () => { const q = f.files[0]; if (!q) return; try { if (/\.kmz$/i.test(q.name)) throw new Error('Choose “Export as KML” in My Maps.'); const R = parse(q.name, await q.text()), n = merge(R), un = R.filter(x => !x.n).length; msg = `Added ${n} of ${R.length} entries.${un ? ` ${un} name no species of this app and are kept as places.` : ''}`; } catch (er) { msg = `That file could not be read. ${er.message}`; } say(msg); again(); };
}
