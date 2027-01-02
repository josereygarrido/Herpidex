import './style.css';
import * as D from './data.js';
import * as K from './key.js';
import * as G from './geo.js';
import * as Cite from './cite.js';
import * as Y from './layers.js';
import * as F from './facts.js';
import * as Life from './life.js';
import * as Notes from './notes.js';
import * as Pics from './pics.js';
import * as Backup from './backup.js';
import { changed } from './keep.js';
import { animal, edge, rock, icon } from './art.js';

const { DB } = D, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const V = Object.fromEntries(['here', 'key', 'tree', 'maps', 'place', 'sp', 'life', 'about'].map(k => [k, $('#v-' + k)]));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), slug = n => n.replace(' ', '_');
const store = {
  get: k => { try { return JSON.parse(localStorage.getItem('hx.' + k)); } catch { return null; } },
  set: (k, v) => { try { const j = JSON.stringify(v), was = localStorage.getItem('hx.' + k); localStorage.setItem('hx.' + k, j); if ((k === 'sel' || k === 'loc') && was !== j) { localStorage.setItem(`hx.${k}.t`, Date.now()); changed(); } } catch { /* storage full or blocked: the app still works */ } },
};
const GR = ['salamander', 'frog', 'caecilian', 'turtle', 'crocodilian', 'lizard', 'snake'];
const GN = { salamander: 'Salamanders', frog: 'Frogs and toads', caecilian: 'Caecilians', turtle: 'Turtles', crocodilian: 'Crocodilians', lizard: 'Lizards', snake: 'Snakes' };
const ST = { AL: 'Alabama', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming' };
const S = { loc: store.get('loc'), res: null, sel: new Set(store.get('sel') || []), inv: store.get('inv') ?? true, sea: store.get('sea') ?? false, ssp: store.get('ssp') ?? true, scope: 'here', within: store.get('within') || { k: 'mi', mi: 10 }, grp: 'all', use: 'picks', key: { mode: 'step', g: null, ans: [], skip: [] }, maps: { scope: 'all', g: 'all', on: new Set() }, mview: store.get('mview') || 'full', base: store.get('base') || 'none', lay: new Set(store.get('lay') || []) };

const title = s => /[a-z]/.test(s) ? s : s.toLowerCase().replace(/(^|[\s/(-])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(And|Of|The)\b/g, m => m.toLowerCase()).replace(/\bUsa\b/, "USA");
const mi = km => { const m = km * .6214; return m < 1 ? 'under a mile' : `${m < 10 ? m.toFixed(1) : Math.round(m)} mi (${Math.round(km)} km)`; };
const say = t => { $('#say').textContent = ''; requestAnimationFrame(() => { $('#say').textContent = t; }); };
const short = n => n.replace(/^(\w)\w+/, '$1.'), inches = c => c < 25 ? `${+(c / 2.54).toFixed(1)}` : `${Math.round(c / 2.54)}`;
// Names are always "Common Name (Latin name)"; the genus is shortened only where space is tight.
const full = s => `${esc(s.c)} (<i>${esc(s.n)}</i>)`, brief = s => `${esc(s.c)} (<i>${esc(short(s.n))}</i>)`, briefN = n => brief(DB.by.get(n)), plain = s => `${s.c} (${s.n})`;
/** Our own prose with every scientific name written out as "Common Name (L. name)". `g` is the genus of the page, for names shortened in the text. */
const prose = (t, g = '') => esc(t).replace(/(\()?\b([A-Z][a-z]{3,}|[A-Z]\.) ([a-z]{4,})\b/g, (m, open, a, b) => {
  const full = a.endsWith('.') ? [`${g} ${b}`, ...DB.sp.filter(x => x.n[0] === a[0] && x.n.endsWith(` ${b}`)).map(x => x.n)].find(n => n[0] === a[0] && DB.by.has(n)) : `${a} ${b}`, x = DB.by.get(full); if (!x) return m;
  return open ? `(${esc(x.c)}, <i>${esc(short(x.n))}</i>` : brief(x); });
const link = n => `#sp/${slug(n)}`;
const thumb = s => DB.photos.p[s.n]?.a ? `<img class="th" src="thumb/${slug(s.n)}.webp" alt="" width="66" height="66" loading="lazy" decoding="async">` : `<span class="th">${animal(s.g)}</span>`;

/* ---------- where am I ---------- */
const HUC = [12, 10, 8, 6], ECO = [[0, 'IV'], [2, 'III'], [4, 'II'], [6, 'I']];
/** The areas a point sits in: [key, name, raster, test]. */
function areasAt(lat, lng) {
  const c = D.unitNear(DB.county, lat, lng), h = D.unitNear(DB.huc, lat, lng), e = D.unitNear(DB.eco, lat, lng), o = [];
  if (h >= 0) for (const k of HUC) { const v = DB.huc.u[h][0].slice(0, k); o.push([`h${k}`, `${D.hucName(v) || 'Watershed'} (HUC ${v})`, 'huc', u => DB.huc.u[u][0].startsWith(v)]); }
  if (c >= 0) { const [, n, s] = DB.county.u[c]; o.push(['co', `${n}, ${s}`, 'county', u => u === c], ['st', ST[s] || s, 'county', u => DB.county.u[u][2] === s]); }
  if (e >= 0) for (const [f, l] of ECO) { const v = DB.eco.u[e][f]; if (v) o.push([`e${l}`, `${title(DB.eco.u[e][f + 1])} (${v})`, 'eco', u => DB.eco.u[u][f] === v]); }
  return o;
}
function locate(loc, go = true) {
  const was = S.loc; S.loc = loc;
  S.scope = 'here'; if (loc.poly) { const a = D.polyArea(loc.poly); if (!a) { S.loc = was; return tell('That area is outside the lower 48 states.'); } S.res = { area: a, segs: a.segs, box: a.box, lat: a.lat, lng: a.lng, wide: true, list: D.speciesInMask(a.mask) }; if (!S.res.list.length) S.res.list = D.speciesAt(a.lat, a.lng); }
  else if (loc.layer) {
    const L = DB[loc.layer], hit = loc.f === 'i' ? u => u === loc.v : loc.f === 'pre' ? u => L.u[u][0].startsWith(loc.v) : u => L.u[u][loc.f] === loc.v;
    const a = D.scanArea(L, hit); S.res = { area: a, segs: a.segs, box: a.box, lat: a.lat, lng: a.lng, wide: true, list: D.speciesInMask(a.mask) };
  } else {
    const { lat, lng } = loc, at = areasAt(lat, lng), w = S.within.k === 'mi' ? null : at.find(x => x[0] === S.within.k); let list, wide = true, fall = false, a;
    if (w) { a = D.scanArea(DB[w[2]], w[3]); list = D.speciesInMask(a.mask); } else { a = D.polyArea([D.ringAround(lat, lng, S.within.mi * 1.609)]); list = D.speciesInMask(D.circle(lat, lng, S.within.mi * 1.609), true); wide = S.within.mi > 10; if (!list.length) { list = D.speciesAt(lat, lng); fall = true; } }
    S.res = { lat, lng, at, wide, list, fall, segs: a?.segs, box: a?.box, name: w ? w[1] : `${S.within.mi} mi around` };
  }
  store.set('loc', loc); S.res.by = new Map(S.res.list.map(x => [x.n, x])); S.res.parca = D.parcaAt(S.res.lat, S.res.lng); V.place.innerHTML = '';
  Object.assign(S.key, { ans: [], skip: [], g: null }); S.grp = 'all'; S.maps = { scope: 'all', g: 'all', on: new Set() };
  here(); if (go) V.here.scrollTop = 0; if (route()[0] === 'place') place();
}
const tell = t => { const e = $('#msg'); if (e) e.textContent = t; say(t); };
function near(lat, lng) { let b = null, q = 1e9; for (const p of DB.places) { const dy = p[2] - lat, dx = (p[3] - lng) * Math.cos(lat / 57.3), d = dx * dx + dy * dy; if (d < q) { q = d; b = p; } } return b; }
function gps() {
  if (!navigator.geolocation) return tell('This device does not share its location. Search for a place instead.');
  tell('Finding you…');
  navigator.geolocation.getCurrentPosition(p => {
    const { latitude: lat, longitude: lng, accuracy } = p.coords;
    if (D.unitNear(DB.county, lat, lng) < 0) return tell('You are outside the lower 48 states, where Herpidex has no maps. Search for a place instead.');
    const c = near(lat, lng); locate({ lat, lng, label: `Near ${c[0]}, ${c[1]}`, acc: accuracy });
  }, e => tell(e.code === 1 ? 'Location is switched off for Herpidex. Turn it on in Android settings, or search for a place.' : 'No location fix yet. Step into the open and try again, or search for a place.'), { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 });
}

/* ---------- search ---------- */
let IDX;
const index = () => IDX ??= [
  ...Object.entries(ST).map(([k, v]) => ({ t: v, s: 'State', w: 0, loc: { layer: 'county', f: 2, v: k, label: v } })),
  ...DB.places.map(p => ({ t: `${p[0]}, ${p[1]}`, s: 'City or town', w: 1 - Math.min(p[4], 5000) / 6000, loc: { lat: p[2], lng: p[3], label: `${p[0]}, ${p[1]}` } })),
  ...DB.county.u.map((u, i) => ({ t: `${u[1]}, ${u[2]}`, s: 'County', w: .5, loc: { layer: 'county', f: 'i', v: i, label: `${u[1]}, ${u[2]}` } })),
  ...[[6, 7, 'I'], [4, 5, 'II'], [2, 3, 'III'], [0, 1, 'IV']].flatMap(([a, b, l]) => { const m = new Map(); for (const u of DB.eco.u) m.set(u[a], u[b]); return [...m].filter(x => x[1]).map(([c, n]) => ({ t: `${title(n)} (${c})`, s: `Ecoregion level ${l}`, w: .7, loc: { layer: 'eco', f: a, v: c, label: title(n) } })); }),
  ...[6, 8, 10].flatMap(k => Object.entries(DB.huc.n[k]).filter(x => x[1]).map(([v, n]) => ({ t: `${n} watershed`, s: `HUC ${v}`, w: .8 + k / 40, loc: { layer: 'huc', f: 'pre', v, label: `${n} watershed` } }))),
  ...DB.sp.flatMap(s => [s.c, s.n].map(k => ({ t: plain(s), s: 'Species', w: .6, sp: s.n, k: k.toLowerCase() }))),
  ...DB.sp.flatMap(s => (s.sub || []).flatMap(([e, c]) => [c, `${s.n} ${e}`].map(k => ({ t: `${c} (${s.n} ${e})`, s: 'Subspecies', w: .65, sp: s.n, k: k.toLowerCase() })))),
].map(x => ({ ...x, k: x.k || x.t.toLowerCase() }));
function search(q) {
  q = q.trim().toLowerCase(); if (q.length < 2) return [];
  const c = q.match(/^(-?\d{1,2}(?:\.\d+)?)\s*°?\s*n?[,\s]+(-?\d{2,3}(?:\.\d+)?)\s*°?\s*w?$/);
  if (c) { const lat = +c[1], lng = -Math.abs(+c[2]); return [{ t: `${lat}, ${lng}`, s: D.unitNear(DB.county, lat, lng) < 0 ? 'Outside the lower 48' : 'Coordinates', loc: { lat, lng, label: `${lat.toFixed(4)}, ${lng.toFixed(4)}` } }]; }
  if (/^\d{2,12}$/.test(q) && q.length % 2 === 0) { const n = DB.huc.u.filter(u => u[0].startsWith(q)).length; if (n) { const m = D.hucName(q), t = m ? `${m} watershed` : `Watershed unit HUC ${q}`; return [{ t, s: `HUC ${q}`, loc: { layer: 'huc', f: 'pre', v: q, label: t } }]; } }
  const st = Object.entries(ST).find(([, v]) => q.endsWith(', ' + v.toLowerCase())); if (st) q = q.slice(0, -st[1].length) + st[0].toLowerCase();
  const out = [], words = q.split(/[\s,]+/).filter(Boolean); if (!words.length) return []; for (const x of index()) { const i = x.k.indexOf(q); if (i < 0) { if (words.length > 1 && x.w < .6 && x.k.startsWith(words[0]) && words.every(w => x.k.split(/[\s,]+/).some(v => v.startsWith(w)))) out.push([3 + x.w + x.k.length * .012, x]); continue; } out.push([(i === 0 ? 0 : /[\s(]/.test(x.k[i - 1]) ? 2 : 5) + x.w + (x.k.length - q.length) * .012, x]); }
  const seen = new Set(); return out.sort((a, b) => a[0] - b[0]).map(x => x[1]).filter(x => !x.sp || !seen.has(x.sp) && seen.add(x.sp)).slice(0, 12);
}
/** Addresses, roads, mountains, forests and parks from OpenStreetMap, asked for only when the person taps the row (its usage policy forbids search-as-you-type). */
let asked = 0;
async function lookUp(q) {
  const wait = 1100 - (Date.now() - asked); if (wait > 0) await new Promise(r => setTimeout(r, wait)); asked = Date.now(); const R = S.res && [Math.round(S.res.lng), Math.round(S.res.lat)], near = R ? `&viewbox=${R[0] - 2.5},${R[1] + 2.5},${R[0] + 2.5},${R[1] - 2.5}` : ''; // whole degrees, so the search service never learns the exact site
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=us&limit=10&polygon_geojson=1&polygon_threshold=0.003${near}&q=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(r.status);
  return (await r.json()).map(x => {
    const lat = +x.lat, lng = +x.lon, g = x.geojson, P = g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : null, [s, n, w, e] = x.boundingbox.map(Number), label = x.name || x.display_name.split(',').slice(0, 2).join(','), big = P && (n - s > .015 || e - w > .015);
    return { t: x.display_name.replace(/, United States$/, ''), s: `${String(x.type).replace(/_/g, ' ').replace(/^yes$/, String(x.category))}${big ? ', whole area' : ''}`, loc: big ? { poly: P.flat().filter(R => R.length > 3).map(R => R.map(([a, b]) => [+a.toFixed(4), +b.toFixed(4)])), label } : { lat, lng, label } };
  }).filter(x => x.loc.poly || D.unitNear(DB.county, x.loc.lat, x.loc.lng) >= 0);
}
/* One player for every call button. */
const AU = new Audio(); let auBtn = null; const auOff = () => { if (auBtn) { auBtn.innerHTML = icon('play'); auBtn.setAttribute('aria-pressed', false); } auBtn = null; }; AU.onended = AU.onerror = () => { if (auBtn && AU.error) say('This call needs a connection.'); auOff(); };
const callBtn = s => DB.calls[s.n]?.length ? `<button class="call" data-call="${esc(s.n)}" aria-pressed="false" aria-label="Play the call of ${esc(s.c)}">${icon('play')}</button>` : '';
document.addEventListener('click', e => { const b = e.target.closest('[data-call]'); if (!b) return; e.preventDefault(); e.stopPropagation(); const same = auBtn === b; AU.pause(); auOff(); if (same) return; auBtn = b; b.innerHTML = icon('stop'); b.setAttribute('aria-pressed', true); AU.src = DB.calls[b.dataset.call][0][0]; AU.play().catch(() => auOff()); }, true);
const finder = () => `<div class="find"><div class="pad"><div class="brand"><strong><img src="icon.svg" alt="" width="38" height="38">Herpidex</strong><span><a href="#life">Life list</a><a href="#about">Sources</a></span></div><div class="box"><label for="q">${icon('find')}<span class="vh">Search for a species or a place</span><input id="q" type="search" placeholder="Species, address, mountain, watershed…" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="hits" aria-autocomplete="list" enterkeyhint="search"></label><button class="btn" id="gps" aria-label="Use my location">${icon('gps')}</button></div></div><ul class="hits" id="hits" role="listbox" aria-label="Matches" hidden></ul><p class="pad small" id="msg" role="status"></p></div>`;
function wireFinder() {
  const q = $('#q'), h = $('#hits'); let L = [], at = -1;
  const mark = i => { at = i; $$('li', h).forEach((e, k) => { e.setAttribute('aria-selected', k === i); if (k === i) e.scrollIntoView({ block: 'nearest' }); }); if (i >= 0) q.setAttribute('aria-activedescendant', 'hit' + i); else q.removeAttribute('aria-activedescendant'); };
  const open = on => { h.hidden = !on; q.setAttribute('aria-expanded', on); };
  let net = null; const li = (x, i) => `<li id="hit${i}" role="option" aria-selected="false" data-i="${i}"><span>${esc(x.t)}</span>${x.sp ? callBtn(DB.by.get(x.sp)) : ''}<small>${esc(x.s)}</small></li>`;
  const fill = foot => { open(q.value.trim().length > 1); h.innerHTML = L.map(li).join('') + foot; };
  const show = () => { net = null; L = search(q.value); if (/[a-z]/i.test(q.value)) L.push({ t: `Look up “${q.value.trim()}”`, s: 'Addresses, roads, peaks, forests', net: 1 }); fill(L.length ? '' : '<li>Nothing by that name.</li>'); mark(L.length ? 0 : -1); };
  const ask = async () => { const w = q.value.trim(), me = net = {}; h.innerHTML = '<li>Looking up…</li>'; let F, bad; try { F = await lookUp(w); } catch { bad = 1; } if (net !== me || !h.isConnected) return; L = F || []; fill(bad ? '<li>The place search needs a connection.</li>' : L.length ? '<li class="osm">© OpenStreetMap contributors</li>' : '<li>Nothing found. Try a nearby town.</li>'); mark(L.length ? 0 : -1); };
  const take = i => { const x = L[i]; if (!x) return; if (x.net) return ask(); open(false); q.blur(); if (x.sp) location.hash = link(x.sp); else if (x.s === 'Outside the lower 48') tell('Those coordinates are outside the lower 48 states.'); else locate(x.loc); };
  q.oninput = show; q.onfocus = () => q.value && show(); q.onblur = () => open(false);
  q.onkeydown = e => { if (e.key === 'ArrowDown') { e.preventDefault(); mark(Math.min(at + 1, L.length - 1)); } else if (e.key === 'ArrowUp') { e.preventDefault(); mark(Math.max(at - 1, 0)); } else if (e.key === 'Enter') { e.preventDefault(); take(at); } else if (e.key === 'Escape') open(false); };
  h.onpointerdown = e => e.preventDefault(); h.onclick = e => { if (!e.target.closest('[data-call]')) take(+e.target.closest('li')?.dataset.i); }; $('#gps').onclick = gps;
}

/* ---------- geology ---------- */
const HEX = /^#[0-9a-f]{6}$/i;
const cleanLith = s => (s || '').replace(/(Major|Minor|Incidental|Indeterminate[^:]*):/g, '').replace(/[{}]/g, '').replace(/,(?=\S)/g, ', ').replace(/;\s*$/, '').trim();
const yrs = m => { const f = x => x >= 100 ? Math.round(x) : x >= 1 ? +(+x).toFixed(1) : null, a = +m.t_age, b = +m.b_age; return b < 1 ? `${Math.round(b * 1000)} thousand years old or younger` : a < .02 ? `up to ${f(b)} million years old` : `${f(b)} to ${f(a) ?? 'under 1'} million years old`; };
async function rocks(lat, lng) {
  const key = `geo.${lat.toFixed(3)},${lng.toFixed(3)}`, old = store.get(key); if (old) return old;
  const r = await fetch(`https://macrostrat.org/api/v2/geologic_units/map?lat=${lat.toFixed(3)}&lng=${lng.toFixed(3)}`, { signal: AbortSignal.timeout(12000) });
  const a = (await r.json()).success.data.filter(x => x.name), fine = a.filter(x => ![7, 154].includes(+x.source_id)), use = fine.length ? fine : a;
  const loose = use.filter(x => +x.b_age <= 2.7).sort((x, y) => x.b_age - y.b_age)[0], bed = use.find(x => +x.t_age > 2.5) || a.find(x => +x.t_age > 2.5);
  const g = [loose, bed].filter(Boolean).map(x => ({ name: x.name, lith: cleanLith(x.lith), age: x.best_int_name && x.best_int_name !== 'None' ? x.best_int_name : x.b_int_name, t_age: x.t_age, b_age: x.b_age, color: HEX.test(x.color) ? x.color : '#b9a37c' }));
  if (g.length) store.set(key, g); return g;
}
async function geology() {
  const el = $('#geo'), { lat, lng } = S.res, g = await rocks(lat, lng).catch(() => null); if (!el?.isConnected || S.res.lat !== lat) return;
  if (!g?.length) { el.innerHTML = `<div class="rockb"><div class="pad"><h3>Geology</h3><p>${g ? 'No geologic map covers this exact point.' : 'The rock map needs a connection.'}</p></div></div>`; return; }
  $('.cut', V.place).style.setProperty('--rock', g[0].color);
  el.innerHTML = g.map((x, i) => {
    const l = [1, 3, 5].reduce((s, k, j) => s + parseInt(x.color.slice(k, k + 2), 16) * [.299, .587, .114][j], 0);
    return `<div class="rockb" style='--rock:${x.color};--on-rock:${l > 125 ? '#14231c' : '#fff'};--rock2:${g[i + 1]?.color || 'var(--bg)'};background-image:${rock(x.lith + ' ' + x.name)}'><div class="pad"><h3>${i ? 'Bedrock below' : +x.b_age <= 2.7 ? 'At the surface' : 'Bedrock'}</h3><p><b>${esc(title(x.name))}</b><br>${esc(x.age)}, ${yrs(x)}</p>${x.lith ? `<p class="lith">${esc(x.lith)}</p>` : ''}${i === g.length - 1 ? '<p class="cite">Geology: Macrostrat, CC BY 4.0</p>' : ''}</div>${edge(11 + i * 5, 12)}</div>`;
  }).join('');
}

/* ---------- tab 1 ---------- */
const alien = s => s.al || s.st === 3;
const everyone = () => S.res ? S.res.list.map(x => ({ ...DB.by.get(x.n), st: x.st, share: x.share })).filter(s => s.n) : [];
const SEA = new Set(['Cheloniidae', 'Dermochelyidae']), wanted = s => (S.inv || !alien(s)) && (S.sea || !SEA.has(s.f));
const local = () => everyone().filter(wanted).sort((a, b) => GR.indexOf(a.g) - GR.indexOf(b.g) || a.n.localeCompare(b.n));
/** What the main list shows: the species here, or all of the lower 48. */
const listed = () => S.scope === 'us' ? DB.sp.filter(wanted).map(s => ({ ...s, st: S.res?.by.get(s.n)?.st, share: S.res?.by.get(s.n)?.share })).sort((a, b) => GR.indexOf(a.g) - GR.indexOf(b.g) || a.n.localeCompare(b.n)) : local();
const FAM = { Ambystomatidae: 'Mole salamanders', Amphiumidae: 'Amphiumas', Cryptobranchidae: 'Hellbenders', Plethodontidae: 'Lungless salamanders', Proteidae: 'Mudpuppies and waterdogs', Rhyacotritonidae: 'Torrent salamanders', Salamandridae: 'Newts', Sirenidae: 'Sirens', Bufonidae: 'True toads', Hylidae: 'Treefrogs', Ranidae: 'True frogs', Scaphiopodidae: 'Spadefoots', Microhylidae: 'Narrow-mouthed toads', Leiopelmatidae: 'Tailed frogs', Pipidae: 'Tongueless frogs', Rhinophrynidae: 'Burrowing toads', Craugastoridae: 'Barking frogs', Eleutherodactylidae: 'Rain frogs', Leptodactylidae: 'White-lipped frogs', Emydidae: 'Pond turtles', Kinosternidae: 'Mud and musk turtles', Cheloniidae: 'Sea turtles', Dermochelyidae: 'Leatherback', Testudinidae: 'Tortoises', Chelydridae: 'Snapping turtles', Trionychidae: 'Softshells', Alligatoridae: 'Alligators and caimans', Crocodylidae: 'Crocodiles', Phrynosomatidae: 'Spiny, horned and sand lizards', Teiidae: 'Whiptails and tegus', Scincidae: 'Skinks', Gekkonidae: 'Geckos', Anolidae: 'Anoles', Anguidae: 'Alligator and glass lizards', Crotaphytidae: 'Collared and leopard lizards', Xantusiidae: 'Night lizards', Anniellidae: 'Legless lizards', Iguanidae: 'Iguanas and chuckwallas', Eublepharidae: 'Eyelid geckos', Sphaerodactylidae: 'Dwarf geckos', Phyllodactylidae: 'Leaf-toed geckos', Agamidae: 'Agamas', Lacertidae: 'Wall lizards', Chamaeleonidae: 'Chameleons', Leiocephalidae: 'Curly-tailed lizards', Helodermatidae: 'Gila monster', Rhineuridae: 'Worm lizards', Corytophanidae: 'Basilisks', Varanidae: 'Monitors', Colubridae: 'Colubrids', Natricidae: 'Water and garter snakes', Dipsadidae: 'Rear-fanged snakes', Crotalidae: 'Pitvipers', Boidae: 'Boas', Pythonidae: 'Pythons', Elapidae: 'Coralsnakes', Hydrophiidae: 'Sea snakes', Leptotyphlopidae: 'Threadsnakes', Typhlopidae: 'Blindsnakes', Typhlonectidae: 'Aquatic caecilians' };
const INV = '<span class="inv" role="img" aria-label="Introduced">!</span>';
const pickBtn = s => `<button class="pick" data-pick="${esc(s.n)}" aria-pressed="${S.sel.has(s.n)}" aria-label="Pick ${esc(s.c)}"><span>${icon('check')}</span></button>`;
const stateAt = () => DB.county.u[D.unitNear(DB.county, S.res.lat, S.res.lng)]?.[2];
const POS = { core: 'Core range', edge: 'Range edge', cut: 'Cut-off population', small: 'Small range' };
const habitat = s => { const h = DB.hab.sp[s.n]?.a; return h ? [esc(h[0]), ...h.slice(1).map(([k, t]) => `${k === 'Larvae' && s.g === 'frog' ? 'Tadpoles' : k}: ${esc(t)}`)].join('. ') : ''; };
/** The facts behind the 2 short lines of a species: place in its range, nearest record, and reports this month. */
function facing(s) {
  const { lat, lng, area } = S.res, u = D.unitNear(DB.county, lat, lng), m = new Date().getMonth(), st = S.res.by.get(s.n)?.st;
  return { st, m, pos: st === 2 || st === 3 ? F.position(s.n, lat, lng) : null, rec: F.record(s.n, lat, lng, area?.mask, u), act: F.now(s.n, DB.county.u[u]?.[2], m), u };
}
const close = r => r.km < 5 ? 'within 3 mi' : `${Math.round(r.km * .6214)} mi`;
const recText = r => !r || r.co === -1 ? '' : r.co != null ? `Recorded in this county${r.yr ? `, ${r.yr}` : ''}` : r.here ? `Recorded here${r.yr ? `, ${r.yr}` : ''}` : `Record ${close(r)}${r.yr ? `, ${r.yr}` : ''}`;
const sources = s => () => {
  const f = facing(s), h = DB.hab.sp[s.n] || {}, N = DB.near, r = f.rec, { lat, lng } = S.res, box = `POLYGON((${[[-.2, -.2], [.2, -.2], [.2, .2], [-.2, .2], [-.2, -.2]].map(([a, b]) => `${(lng + a).toFixed(2)} ${(lat + b).toFixed(2)}`).join(',')}))`, li = (t, x) => `<li><b>${t}:</b> ${x}</li>`, k = N?.key?.[s.n];
  return `<p class="ct">${full(s)}</p><ul>${h.a ? li('Habitat', `${h.s ? out(h.s[1], esc(h.s[0])) : out('https://explorer.natureserve.org' + h.u, 'NatureServe Explorer account')}, in our words${h.g ? `. USGS models its habitat from ${h.g.length} land cover ${h.g.length === 1 ? 'type' : 'types'} (${out('https://doi.org/' + h.d, 'habitat map')})` : ''}`) : ''}${f.pos ? li('Place in range', `worked out from the range map (${srcText(s).replace(/\.$/, '')}). Edge means near the limit on land; coasts and borders do not count. After ${out('https://doi.org/10.1038/47487', 'Channell and Lomolino 2000')}`) : ''}${recText(r) ? li('Nearest record', `the nearest since 2000, or an older one if none is within 25 miles: ${F.KIND[r.kind]}${r.yr ? `, ${r.yr}` : ''}${k ? `. ${out(`https://www.gbif.org/occurrence/search?country=US&taxon_key=${k}${r.co != null ? '' : `&geometry=${encodeURIComponent(box)}`}`, 'Records in GBIF')}` : ''}${r.co != null ? '. Shown by county to protect it' : ''}`) : ''}${f.act ? li(F.MONTHS[f.m], `reports are ${f.act.word} for the year ${f.act.st === 'US' ? 'across its US range' : `in ${esc(ST[f.act.st] || f.act.st)}`}, from ${f.act.n.toLocaleString('en-US')} ${out('https://www.gbif.org/dataset/50c9509d-22c7-4a22-a47d-8c48425ef4a7', 'iNaturalist observations')}, allowing for how many people were out`) : ''}</ul>`;
};
const status = s => {
  if (!S.res) return habitat(s); const f = facing(s), L = [S.scope === 'us' ? (f.st ? `At ${esc(S.loc.label)}` : '') : f.st === 1 ? 'Possible' : f.st === 4 ? s.r.k === 'old' ? 'Possible' : 'Beyond its map' : '', POS[f.pos], S.scope === 'us' && !f.st ? '' : recText(f.rec), f.act && (S.scope !== 'us' || f.st) ? `${F.MONTHS[f.m].slice(0, 3)} ${f.act.word}` : ''].filter(Boolean);
  return `${habitat(s)}${L.length ? `<span class="now">${L.join(' · ')} <span class="srcs" role="button" tabindex="0" data-tap ${Cite.card(sources(s))} aria-label="Sources">i</span></span>` : ''}`;
};
const row = s => `<li><a href="${link(s.n)}">${thumb(s)}<span class="nm"><b>${esc(s.c)}${alien(s) ? INV : ''}</b><i>(${esc(s.n)})${s.sub?.length > 1 ? `<span class="ssp">${s.sub.length} subspecies</span>` : ''}</i>${status(s) ? `<small>${status(s)}</small>` : ''}</span></a>${callBtn(s)}${pickBtn(s)}</li>`;
function byPlace(L) {
  const { lat, lng, by } = S.res, m = new Map(); for (const s of L) if (s.x && s.st !== 1) { const k = s.g + s.x; if (!m.has(k)) m.set(k, []); m.get(k).push(s); }
  return [...m.values()].map(a => {
    const g = DB.sp.filter(o => o.g === a[0].g && o.x === a[0].x), away = g.filter(o => !by.has(o.n)).map(o => ({ o, d: D.nearestRange(o.n, lat, lng) })).filter(z => z.d).sort((x, y) => x.d.km - y.d.km);
    return { a, away, poss: g.filter(o => by.get(o.n)?.st === 1) };
  }).filter(x => x.away.length + x.poss.length || x.a.length > 1).sort((p, q) => q.a[0].n.startsWith('Desmog') - p.a[0].n.startsWith('Desmog') || q.a.length - p.a.length);
}
function placeLine({ a, away, poss }) {
  const nm = s => `<a href="${link(s.n)}">${brief(s)}</a>`, n1 = away[0], x = [];
  if (poss.length) x.push(`Possible: ${poss.map(nm).join(', ')}`); if (n1) x.push(`Outside this area: ${nm(n1.o)}, ${n1.d.km ? `${mi(n1.d.km)} ${D.compass(n1.d.b)}` : 'next door'}`);
  return `<li><b>${a.map(nm).join(', ')}</b>${x.map(t => `<small>${t}</small>`).join('')}</li>`;
}
function welcome() {
  V.here.innerHTML = `${finder()}<div class="hello pad">${animal('salamander')}<h1>Find the herps of any place</h1><p>Amphibians and reptiles of the lower 48.</p><div class="chips"><button class="btn full" id="gps2">${icon('gps')} Use my location</button><button class="btn" id="demo">Try Highlands, NC</button></div></div>`;
  wireFinder(); $('#gps2').onclick = gps; $('#demo').onclick = () => locate(search('Highlands, NC').find(x => x.loc && !x.loc.layer).loc);
}
/** Where the list is drawn from: a circle around a point, or an area. */
function within() {
  const own = S.loc.layer || S.loc.poly, at = S.res.at || areasAt(S.res.lat, S.res.lng), k = own ? 'area' : at.some(x => x[0] === S.within.k) ? S.within.k : 'mi', pt = k === 'mi', o = (v, t) => `<option value="${v}" ${v === k ? 'selected' : ''}>${esc(t)}</option>`, grp = (l, q) => { const a = at.filter(x => q.test(x[0])); return a.length ? `<optgroup label="${l}">${a.map(x => o(x[0], x[1])).join('')}</optgroup>` : ''; };
  return `<div class="within"><div class="two" role="group" aria-label="Search around a point or in an area"><button data-how="mi" aria-pressed="${pt}">Point</button><button data-how="ar" aria-pressed="${!pt}">Area</button></div>${pt ? `<label class="miles">Within <input id="miles" type="number" inputmode="decimal" min="1" max="250" step="1" value="${S.within.mi}"> mi</label>` : `<select id="within" aria-label="Area">${own ? o('area', S.loc.label) : ''}${grp('Watershed', /^h/)}${grp('County and state', /^(co|st)$/)}${grp('Ecoregion, level IV to I', /^e/)}</select>`}<button class="btn sm" data-draw>${icon('lasso')} Draw an area</button></div>`;
}
function wireWithin() {
  const go = w => { S.within = w; store.set('within', w); const { lat, lng } = S.res, c = near(lat, lng); locate(S.loc.layer || S.loc.poly ? { lat, lng, label: `Near ${c[0]}, ${c[1]}` } : S.loc, false); };
  const w = $('#within'), m = $('#miles'); if (w) w.onchange = () => w.value !== 'area' && go({ ...S.within, k: w.value }); if (m) m.onchange = () => go({ k: 'mi', mi: Math.min(250, Math.max(1, Math.round(+m.value) || 10)) });
  $$('[data-how]', V.here).forEach(b => { b.onclick = () => b.getAttribute('aria-pressed') === 'false' && go({ ...S.within, k: b.dataset.how === 'mi' ? 'mi' : 'co' }); }); $('[data-draw]', V.here).onclick = () => { S.draw = true; location.hash = 'maps'; };
}
function here() {
  if (!S.res) return welcome();
  const cu = DB.county.u[D.unitNear(DB.county, S.res.lat, S.res.lng)];
  V.here.innerHTML = `${finder()}<div class="list pad"><div class="top"><h1>${esc(S.loc.label)}</h1>${within()}<div class="filt" role="group" aria-label="Show"><div class="two"><button data-scope2="here" aria-pressed="${S.scope !== 'us'}">Species here</button><button data-scope2="us" aria-pressed="${S.scope === 'us'}">All species</button></div><button class="tog" data-f="inv" aria-pressed="${S.inv}"><span>${icon('check')}</span>Invasive${INV}</button><button class="tog" data-f="sea" aria-pressed="${S.sea}"><span>${icon('check')}</span>Sea turtles</button></div><h2 class="count"><span id="cnt"></span> species<small id="hid"></small></h2><div class="chips" id="gchips"></div></div>
<div id="rows"></div><div id="unm">${unmapped(cu)}</div><div id="alike"></div><div class="sec"><button class="btn" id="save">${icon('save')} <span>Save photos for offline</span></button></div></div>`;
  wireFinder(); wireWithin(); rows(); $('#save').onclick = keep;
}
/* ---------- tab 5: the place ---------- */
function place() {
  if (!S.res) { V.place.innerHTML = `<div class="head pad"><h1>Place</h1>${edge(5)}</div>${nothing('show')}`; return; }
  const { lat, lng, area, parca } = S.res, e = DB.eco.u[area ? area.eco[0] : D.unitNear(DB.eco, lat, lng)], cu = DB.county.u[D.unitNear(DB.county, lat, lng)], hu = DB.huc.u[D.unitNear(DB.huc, lat, lng)], n4 = area?.eco.length || 1, ins = parca.inside, np = parca.near;
  const pname = p => `${esc(p.n)}${/parca/i.test(p.n) ? '' : ' PARCA'}`, dir = D.compass(np.b);
  const how = area ? `Middle of the area, about ${Math.round(area.km2 * .3861).toLocaleString('en-US')} square miles` : S.loc.acc ? `Accurate to about ${Math.max(10, Math.round(S.loc.acc * .328) * 10).toLocaleString('en-US')} ft` : '';
  const eco = e ? `<dl class="lv">${[[6, 'I'], [4, 'II'], [2, 'III'], [0, 'IV']].map(([k, l]) => `<dt>${l}</dt><dd>${esc(title(e[k + 1] || 'Not mapped'))} <span class="small">${esc(e[k])}</span></dd>`).join('')}</dl>${n4 > 1 ? `<p class="small" style="margin-top:6px">1 of ${n4} level IV regions in this area</p>` : ''}` : '<p>No ecoregion mapped here.</p>';
  const needle = `<svg class="needle" viewBox="0 0 56 56" role="img" aria-label="${ins.length ? 'Inside' : 'Points ' + dir}"><circle cx="28" cy="28" r="25"/>${ins.length ? '<path d="M28 13 32 24l11 1-9 7 3 11-9-6-9 6 3-11-9-7 11-1Z"/>' : `<path transform="rotate(${Math.round(np.b)} 28 28)" d="M28 6 37 36l-9-5-9 5Z"/>`}</svg>`;
  V.place.innerHTML = `<div class="cut"><div class="sky"><i class="orb"></i><div class="pad"><h1>${esc(S.loc.label)}</h1><div class="coords"><code id="ll">${lat.toFixed(5)}, ${lng.toFixed(5)}</code><button class="copy" id="copy" aria-label="Copy latitude and longitude">${icon('copy')}<span></span></button></div>${cu ? `<p>${esc(cu[1])}, ${esc(ST[cu[2]] || cu[2])}</p>` : ''}${how ? `<p class="small">${how}</p>` : ''}</div>${edge(3)}</div>
<div class="land"><div class="pad"><h3 style="margin-bottom:8px">${n4 > 1 ? 'Main ecoregion' : 'Ecoregion'}</h3>${eco}<div class="parca">${needle}<div>${ins.length ? `<h3>Inside ${ins.map(pname).join(' and ')}</h3><p>Priority Amphibian and Reptile Conservation Area</p>` : `<h3>${pname(np.p)}, ${esc(np.p.s)}</h3><p>Nearest public PARCA, ${mi(np.km)} ${dir}</p>`}</div></div><div style="height:74px"></div></div>${animal('salamander')}${edge(8)}</div>
<div class="waterb"><div class="pad"><h3 style="margin-bottom:6px">Watershed</h3>${hu ? `<dl class="lv">${[6, 8, 10, 12].map(k => `<dt>${k}</dt><dd>${esc(D.hucName(hu[0].slice(0, k)) || 'Unnamed')} <span class="small">${hu[0].slice(0, k)}</span></dd>`).join('')}</dl>` : '<p>Coastal water</p>'}</div>${edge(17, 12)}</div>
<div id="geo"><div class="rockb"><div class="pad"><h3>Geology</h3><p>Reading the rock map…</p></div></div></div></div><div class="lands pad" id="lands"><h2>Public and protected land</h2><p>Measuring distances…</p></div>`;
  geology(); lands(lat, lng); $('#copy').onclick = copy;
}
const ACCESS = ['', 'limited access', 'closed', 'check access'];
async function lands(lat, lng) {
  const at = `${lat},${lng}`, box = $('#lands'); box.dataset.at = at; let L; try { L = await D.landsNear(lat, lng); } catch { L = null; } const e = $('#lands'); if (!e || e.dataset.at !== at) return;
  const li = x => `<li><span>${esc(x.name)}${x.access ? ` <small>${ACCESS[x.access]}</small>` : ''}</span><b>${x.km < 1.2 ? 'within 1 mi' : `${Math.max(1, Math.round(x.km * .6214))} mi ${D.compass(x.b)}`}</b></li>`;
  e.innerHTML = `<h2>Public and protected land</h2>${!L ? '<p>The land list did not load.</p>' : `${L.map(({ kind, list }) => `<h3>${esc(kind)}</h3><ul>${list.slice(0, 3).map(li).join('')}</ul>${list.length > 3 ? `<details><summary>${list.length - 3} more within 30 mi</summary><ul>${list.slice(3, 60).map(li).join('')}</ul></details>` : ''}`).join('')}<p class="small">Distance to the nearest edge, good to about half a mile. Check access, hours and collecting rules with the agency before you go. Sources: <a href="https://doi.org/10.5066/P96WBCHS" target="_blank" rel="noopener">USGS PAD-US 4.1</a>, 2024, and <a href="https://data.fs.usda.gov/geodata/edw/datasets.php" target="_blank" rel="noopener">USDA Forest Service ranger districts and land ownership</a>, 2025.</p>`}`;
}
function unmapped(cu) {
  const st = cu?.[2], L = DB.sp.filter(s => s.r.k === 'none' && !s.al && s.r.st?.includes(st)).sort((a, b) => a.n.localeCompare(b.n)); if (!L.length) return '';
  return `<div class="sec"><details><summary>${L.length} more in ${esc(ST[st] || st)}, no map yet</summary><ul class="rows">${L.map(s => row({ ...s, st: 0 })).join('')}</ul></details></div>`;
}
/** One animal group as families, and within them genera. */
function families(a) {
  const F = new Map(); for (const s of a) { if (!F.has(s.f)) F.set(s.f, new Map()); const g = s.n.split(' ')[0], m = F.get(s.f); if (!m.has(g)) m.set(g, []); m.get(g).push(s); }
  return [...F].sort((x, y) => x[0].localeCompare(y[0])).map(([f, m]) => `<details class="fam" open><summary>${esc(f)}${FAM[f] ? ` <span>${FAM[f]}</span>` : ''} <small>${[...m.values()].reduce((t, x) => t + x.length, 0)}</small></summary>${[...m].sort((x, y) => x[0].localeCompare(y[0])).map(([g, L]) => `<h4><i>${esc(g)}</i> <small>${L.length}</small></h4><ul class="rows">${L.map(row).join('')}</ul>`).join('')}</details>`).join('');
}
function rows() {
  const us = S.scope === 'us', L = listed(), g = GR.filter(x => L.some(s => s.g === x)); if (!g.includes(S.grp)) S.grp = 'all'; $('#cnt').textContent = L.length; const all = us ? DB.sp.length : everyone().length, bp = us ? [] : byPlace(L); $('#hid').textContent = all > L.length ? `${all - L.length} hidden` : '';
  $('#alike').innerHTML = bp.length ? `<div class="sec"><details><summary>Look-alikes to check by range (${bp.length})</summary><ul class="place">${bp.map(placeLine).join('')}</ul></details></div>` : '';
  $('#gchips').innerHTML = [['all', 'All'], ...g.map(x => [x, GN[x]])].map(([k, t]) => `<button class="chip" data-g="${k}" aria-pressed="${S.grp === k}">${k === 'all' ? '' : animal(k)}${t}</button>`).join('');
  $('#rows').innerHTML = g.filter(x => S.grp === 'all' || S.grp === x).map((x, i) => { const a = L.filter(s => s.g === x), all = a.every(s => S.sel.has(s.n)); return `<div class="gh">${animal(x)}<h2>${GN[x]} <small>${a.length}</small></h2><button class="btn" data-all="${x}">${all ? 'Clear' : 'Pick all'}</button></div><div class="fams${i > 1 ? ' far' : ''}">${families(a)}</div>`; }).join('') || '<p class="none">Nothing to show. Turn Invasive back on or widen the distance.</p>';
  $('#unm').hidden = us; bar();
}
let ct;
async function copy(e) {
  const b = e.currentTarget, t = $('span', b); let ok = true;
  try { await navigator.clipboard.writeText($('#ll').textContent); } catch { const r = document.createRange(); r.selectNodeContents($('#ll')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); ok = document.execCommand('copy'); }
  t.textContent = ok ? 'Copied' : 'Copy failed'; say(t.textContent); clearTimeout(ct); ct = setTimeout(() => { t.textContent = ''; }, 2000);
}
async function keep(e) {
  const b = e.currentTarget, t = $('span', b); if (b.dataset.busy) return; if (!('caches' in window)) { t.textContent = 'This device cannot store photos'; return; }
  b.dataset.busy = 1; const c = await caches.open('hx-photos'), U = local().flatMap(s => D.photosOf(s.n).slice(0, 3).map(p => p.url('medium'))), q = [...U]; let n = 0, bad = 0;
  await Promise.all(Array.from({ length: 6 }, async () => { let u; while ((u = q.pop())) { try { if (!await c.match(u)) { const r = await fetch(u); if (!r.ok) throw new Error(r.status); await c.put(u, r); } } catch { bad++; } t.textContent = `Saving photo ${++n} of ${U.length}`; } }));
  delete b.dataset.busy; t.textContent = bad ? `Saved ${n - bad} of ${U.length}. Tap to retry` : `Saved ${n} photos`; say(t.textContent);
}
addEventListener('error', async e => { // a photo that will not load: try the saved copy, then the silhouette
  const i = e.target; if (i?.tagName !== 'IMG' || i.dataset.tried) return; i.dataset.tried = 1;
  const m = 'caches' in window && await caches.match(i.src.replace(/\/(small|large)\./, '/medium.')); if (m) i.src = URL.createObjectURL(await m.blob()); else if (i.dataset.alt) i.src = i.dataset.alt; else if (i.closest('figure')) i.closest('figure').classList.add('bad'); else if (i.closest('.pic')) i.remove();
}, true);

/* ---------- picking ---------- */
function bar() {
  const p = $('#picked'), n = S.sel.size; p.hidden = !n || route()[0] !== 'here'; if (n) p.innerHTML = `<span>${n} picked</span><button class="btn" data-clear>Clear</button><a class="btn" href="#key">Compare</a>`;
  $$('[data-pick]').forEach(b => { const on = S.sel.has(b.dataset.pick); b.setAttribute('aria-pressed', on); if (b.classList.contains('btn')) b.textContent = on ? 'Picked' : 'Pick'; }); tabs();
}
function setPick(ns, on) { for (const n of ns) if (on) S.sel.add(n); else S.sel.delete(n); Object.assign(S.key, { ans: [], skip: [], g: null }); S.use = 'picks'; store.set('sel', [...S.sel]); bar(); }
document.addEventListener('click', e => {
  const t = e.target.closest('[data-pick],[data-all],[data-clear],[data-g],[data-use],[data-f],[data-scope2]'); if (!t) return; const d = t.dataset;
  if (d.pick) setPick([d.pick], !S.sel.has(d.pick));
  else if (d.all) { const a = listed().filter(s => s.g === d.all).map(s => s.n); setPick(a, !a.every(n => S.sel.has(n))); rows(); }
  else if ('clear' in d) { setPick([...S.sel], false); if ($('#rows')) rows(); }
  else if (d.g) { S.grp = d.g; rows(); }
  else if (d.f) { S[d.f] = !S[d.f]; store.set(d.f, S[d.f]); t.setAttribute('aria-pressed', S[d.f]); rows(); }
  else if (d.scope2) { S.scope = d.scope2; $$('[data-scope2]').forEach(b => b.setAttribute('aria-pressed', b === t)); rows(); }
  else if (d.use) { S.use = d.use; Object.assign(S.key, { ans: [], skip: [], g: null }); render(); }
});
const picking = () => S.sel.size > 0 && S.use === 'picks';
const working = () => picking() ? [...S.sel].map(n => DB.by.get(n)).filter(Boolean).sort((a, b) => GR.indexOf(a.g) - GR.indexOf(b.g) || a.n.localeCompare(b.n)) : local();
const useSeg = () => S.sel.size && S.res ? `<div class="seg"><button class="chip" data-use="picks" aria-pressed="${S.use === 'picks'}">My ${S.sel.size} pick${S.sel.size > 1 ? 's' : ''}</button><button class="chip" data-use="all" aria-pressed="${S.use !== 'picks'}">Everything here (${local().length})</button></div>` : '';
const nothing = t => `<div class="body pad"><div class="sec"><h2>Nothing to ${t} yet</h2><p style="margin:8px 0 16px">Choose a place first. Then pick species there, or use the whole list.</p><a class="btn full" href="#here">Choose a place</a></div></div>`;

/* ---------- tab 2: the key ---------- */
/* A picture stands for an answer only when it shows that feature on a species still in play, or on a labeled relative of the same genus. */
const ZL = [], zput = L => ZL.push(L) - 1;
/** One answer's picture. It opens one photo per species in play, then the species that still need one. */
function shot(g, ch, st, label, L, ans, cls = '') {
  if (ch === 'dist') { const s = L.find(x => x.t.dist?.includes(st)) || L[0]; return `<span class="pic ${cls}">${mini(s.n)}<span class="pn">${brief(s)}</span></span>`; }
  const got = L.map(s => Pics.photo(s, ch, st)).filter(Boolean).sort((a, b) => !!b.own - !!a.own || !!b.at - !!a.at), miss = L.filter(s => !got.some(p => p.n === s.n)), kin = got.length ? null : Pics.relative(L, ch, st), P = kin ? [kin] : got;
  const need = miss.length && st !== '_' ? [{ need: miss, ch, st, ans, cap: `<b>${esc(label)}</b>. Pic needed` }] : []; if (!P.length && !need.length) return `<span class="pic none ${cls}">${animal(g)}</span>`;
  const by = p => p.own ? 'your photo' : `photo ${esc(p.by)}, ${p.lic}`, nm = p => p.genus ? `Genus <i>${esc(p.genus)}</i>, shown by ${briefN(p.n)}` : briefN(p.n);
  const z = zput([...P.map(p => ({ ...p, ans, cap: `<b>${esc(label)}</b>. ${nm(p)}, ${by(p)}` })), ...need]);
  return P.length ? `<button class="pic ${cls}" data-z="${z}:0" aria-label="Magnify: ${esc(label)}"><span class="im"><img src="${P[0].src}" alt="" loading="lazy"><span class="mag">${icon('find')}</span>${P.length > 1 ? `<span class="n">${P.length}</span>` : ''}</span><span class="pn">${nm(P[0])}</span></button>` : `<button class="pic none ${cls}" data-z="${z}:0" aria-label="Pic needed: ${esc(label)}">${animal(g)}<em>Pic needed</em></button>`;
}
/** Species picked by hand can live outside the searched area. Then where the animal was found comes first. */
function placed(L, chars) {
  const by = S.res?.by, st = s => { const r = by.get(s.n); return r ? r.st === 1 ? 'maybe' : 'in' : drawn(s.n) || s.r.k.startsWith('dots') ? 'out' : null; };
  if (!by || !L.some(s => st(s) === 'out')) return [L, chars];
  return [L.map(s => { const x = st(s); return x ? { ...s, t: { ...s.t, dist: [x] } } : s; }), { dist: { q: `Where was it found? Searched area: ${S.loc.label}`, w: 1000, states: { in: 'Known from the searched area', maybe: 'Possible in the searched area', out: 'Mapped only outside it' } }, ...chars }];
}
const need = L => `<div class="sec" id="need"><details data-needs><summary>Pics needed (${Pics.needs(L).reduce((t, q) => t + q.left, 0).toLocaleString('en-US')})</summary><div></div></details></div>`;
const wireNeed = L => { const d = $('[data-needs]', V.key); if (d) d.ontoggle = e => { if (e.target === d && d.open && !d.lastElementChild.innerHTML) Pics.table(d.lastElementChild, L, { icon, say }); }; };
/** Opens the table at one feature. */
function toNeed(ch) {
  const d = $('[data-needs]', V.key); if (!d) return; d.open = true; if (!d.lastElementChild.innerHTML) d.ontoggle({ target: d }); const q = $$('details[data-key]', d).find(x => x.dataset.key.endsWith(' ' + ch)); if (q) q.open = true; requestAnimationFrame(() => (q || d).scrollIntoView({ block: 'start' }));
}
function key() {
  ZL.length = 0; REEL.length = 0;
  const W = working(); if (!W.length) { V.key.innerHTML = `<div class="head pad"><h1>Key</h1>${edge(5)}</div>${nothing('key out')}`; return; }
  const k = S.key, gs = GR.filter(g => W.some(s => s.g === g)); if (!k.g && gs.length === 1) k.g = gs[0]; const [L, chars] = k.g ? placed(W.filter(s => s.g === k.g), DB.chars[k.g].chars) : [[], null];
  const groups = gs.length > 1 ? `<div class="chips" style="margin-top:14px">${gs.map(g => `<button class="chip" data-kg="${g}" aria-pressed="${k.g === g}">${animal(g)}${GN[g]} (${W.filter(s => s.g === g).length})</button>`).join('')}</div>` : '';
  const modes = `<div class="seg">${[['step', 'Step by step'], ['whole', 'Whole key'], ['side', 'Side by side'], ['all', 'All features']].map(([m, t]) => `<button class="chip" data-mode="${m}" aria-pressed="${k.mode === m}">${t}</button>`).join('')}</div>`;
  V.key.innerHTML = `<div class="head pad"><h1>Tell them apart</h1><p>${picking() ? 'Your picks' : `Species of ${esc(S.loc?.label)}`}</p>${useSeg()}${edge(5)}</div><div class="body pad">${k.g ? groups + modes + (k.mode === 'step' ? step(L, chars) : k.mode === 'side' ? side(L, chars) : k.mode === 'all' ? all(L, chars) : whole(L, chars)) + need(L) : `<h2 class="q">What kind of animal is it?</h2>${groups}`}</div>`;
  wireNeed(L); wireAll(); wheels(); if (chars?.dist) base().then(() => minis(V.key));
}
/** The citation card of one answer: papers of the species in play, the pictured one first. */
const srcMark = (f, has) => f ? Cite.mark(f, has) : '';
const src = (ch, st, L, label) => ch === 'dist' ? null : () => Cite.body(ch, st, L.map(s => s.n), label), proven = (ch, st, L) => L.some(s => Cite.proof(s.n, ch, st).length);
function step(L, chars) {
  const k = S.key; k.ans = k.ans.filter(a => chars[a.ch]); let C = L; for (const a of k.ans) C = C.filter(s => { const v = K.states(chars[a.ch], s, a.ch); return !v || v.includes(a.st); });
  const Q = K.rank(chars, C, new Set([...k.ans.map(a => a.ch), ...k.skip])), best = Q.find(q => q.ch === k.ask) || Q[0], ans = a => esc(K.label(chars[a.ch], a.st));
  const trail = k.ans.length || k.skip.length ? `<div class="trail">${k.ans.map((a, i) => `<button data-undo="${i}" aria-label="Undo: ${ans(a)}">${ans(a)}${icon('x')}</button>`).join('')}<button data-restart>Start over</button></div>` : '';
  if (C.length < 2 || !best) return trail + end(C, L);
  const o = [...best.m].filter(([, b]) => b.length).sort((a, b) => b[1].length - a[1].length), ways = Q.filter(q => q !== best).slice(0, 7);
  const opt = ([st, b]) => { const l = K.label(best.def, st); return `<div class="opt" ${best.ch === 'dist' ? '' : Cite.card(src(best.ch, st, b, l))}>${reel(k.g, best.ch, st, l, b, [best.ch, st])}<button class="tx" data-ans="${esc(st)}" data-ch="${best.ch}"><b>${esc(l)}</b><small>${b.length} species</small><span class="this">${icon('check')} Choose</span></button>${srcMark(src(best.ch, st, b, l), proven(best.ch, st, b))}</div>`; };
  return `${trail}<h2 class="q">${esc(best.def.q)}</h2><div class="qs"><span class="soft">${C.length} of ${L.length} species left</span></div><div class="opts">${o.map(opt).join('')}</div><p style="margin-top:14px"><button class="btn" data-skip="${best.ch}">I can’t see that</button></p>${ways.length ? `<h3 class="wayh">Other ways to tell these ${C.length} apart</h3><div class="chips ways">${ways.map(q => `<button class="chip" data-ask="${q.ch}">${esc(q.def.q.replace(/\?.*/, ''))} <small>${[...q.m.values()].filter(x => x.length).length} answers${q.def.hand ? ', close up' : ''}</small></button>`).join('')}</div>` : ''}`;
}
/* One answer as a small wheel of names. The picture shows the name in the middle and changes only as the wheel is turned. */
const REEL = [];
function reel(g, ch, st, label, L, ans) {
  if (ch === 'dist') return shot(g, ch, st, label, L, ans);
  const by = p => p.own ? 'your photo' : `photo ${esc(p.by)}, ${p.lic}`, Z = [], it = L.map(s => ({ s, p: Pics.photo(s, ch, st) })).sort((a, b) => !!b.p - !!a.p || !!b.p?.own - !!a.p?.own);
  for (const x of it) { const f = DB.photos.p[x.s.n]?.a && D.photosOf(x.s.n)[0]; x.src = x.p?.src || (f ? `thumb/${slug(x.s.n)}.webp` : ''); x.z = Z.push(!x.p && DB.chars[g].chars[ch]?.genus && f ? { ...f, src: x.src, ans, cap: `<b>${esc(label)}</b>. ${brief(x.s)}` } : x.p ? { ...x.p, ans, cap: `<b>${esc(label)}</b>. ${brief(x.s)}, ${by(x.p)}` } : { need: [x.s], ch, st, ans, cap: `<b>${esc(label)}</b>. ${brief(x.s)}` }) - 1; }
  const z = zput(Z), i = REEL.push({ it, at: 0, z, until: 0, part: DB.chars[g].chars[ch]?.genus ? '' : Pics.part(g, ch) }) - 1, a = it[0];
  return `<div class="reel" data-reel="${i}"><button class="pic" data-z="${z}:0" aria-label="Magnify: ${esc(label)}"><span class="im">${pane(a, REEL[i], g)}</span></button><ul tabindex="0" aria-label="${L.length} species: ${esc(label)}">${it.map((x, j) => `<li${j ? '' : ' class="on"'}><a href="${link(x.s.n)}">${esc(x.s.c)}</a></li>`).join('')}</ul></div>`;
}
const pane = (x, R, g) => `${x.src ? `<img src="${x.src}" alt="${esc(x.s.c)}">` : animal(g || x.s.g)}<span class="mag">${icon('find')}</span>${x.p || !R.part ? '' : `<em>${esc(R.part)} pic needed</em>`}${R.it.length > 1 ? `<span class="n">${R.it.indexOf(x) + 1}/${R.it.length}</span>` : ''}`;
function turn(el, j) {
  const R = REEL[+el.dataset.reel]; if (!R || j === R.at) return; R.at = j; const x = R.it[j], u = $('ul', el); $('.im', el).innerHTML = pane(x, R); $('.pic', el).dataset.z = `${R.z}:${x.z}`; [...u.children].forEach((c, i) => c.classList.toggle('on', i === j));
  for (const k of [j - 1, j + 1, j + 2]) if (R.it[k]?.src) new Image().src = R.it[k].src;
}
function wheels() {
  for (const el of $$('[data-reel]', V.key)) { const R = REEL[+el.dataset.reel], u = $('ul', el); let f; u.onscroll = () => { cancelAnimationFrame(f); f = requestAnimationFrame(() => turn(el, Math.max(0, Math.min(R.it.length - 1, Math.round(u.scrollTop / u.children[0].offsetHeight))))); }; }
}
function whereText(s) { if (!S.res) return ''; const r = S.res.by.get(s.n); const k = s.r.k; if (r) return r.st === 1 ? 'Possible here.' : r.st === 3 ? 'Introduced here.' : r.st === 4 ? 'Record within 15 miles.' : k.startsWith('dots') ? 'Recorded here.' : 'Mapped here.'; const d = D.nearestRange(s.n, S.res.lat, S.res.lng); return !d ? 'No published range map.' : d.old ? 'Not recorded from this state.' : `Nearest ${k.startsWith('dots') ? 'record' : 'range'}: ${mi(d.km)} ${D.compass(d.b)}.`; }
function end(C) {
  if (!C.length) return `<div class="end"><h2>No species fits all those answers</h2><p>Undo 1 answer above, or start over.</p></div>`;
  const one = C.length === 1, m = one ? null : D.mrca(C.map(s => s.n));
  return `<div class="end"><h2>${one ? full(C[0]) : `${C.length} species left, too alike for this key`}</h2>${one ? '' : `<p style="margin-top:4px">They last shared an ancestor ${D.ageText(m)}.</p>${twins(C)}`}<div class="cards">${C.slice(0, 24).map(s => `<div class="card">${show(s, 5)}<h3><a href="${link(s.n)}">${full(s)}</a></h3><p style="margin-top:5px">${prose(s.d, s.n.split(' ')[0])}</p><p style="margin-top:5px"><b>${whereText(s)}</b></p></div>`).join('')}</div>${one ? subs(C[0]) : ''}${one && C[0].x ? alikes(C[0], true) : ''}</div>`;
}
const some = t => { const a = D.tips(t); return a.length <= 2 ? a.map(briefN).join(', ') : `${briefN(a[0])} and ${a.length - 1} more`; };
function side(L, chars) {
  if (L.length < 2) return `<div class="end"><h2>Pick at least 2</h2><p>Side by side needs 2 or more ${GN[S.key.g].toLowerCase()}.</p></div>`;
  const R = K.rank(chars, L), same = Object.entries(chars).filter(([c, d]) => d.w && !d.soft && !R.some(r => r.ch === c) && L[0].t[c]), N = [];
  (function walk(t) { if (t.kids.length) { N.push(t); t.kids.forEach(walk); } })(D.subtree(L.map(s => s.n))); N.sort((a, b) => a.age - b.age); const mx = Math.max(...N.map(n => n.age), .01);
  const card = s => `<div class="card">${show(s)}<h3><a href="${link(s.n)}">${full(s)}</a></h3><p>${sizeText(s)}</p><p style="margin-top:4px">${prose(s.d, s.n.split(' ')[0])}</p></div>`;
  const line = r => ([st, b]) => `<div>${shot(S.key.g, r.ch, st, K.label(r.def, st), b, null, 'sm')}<span><dt>${esc(K.label(r.def, st))} ${srcMark(src(r.ch, st, b, K.label(r.def, st)), proven(r.ch, st, b))}</dt><dd>${b.length === L.length ? 'all of them' : b.map(brief).join(', ')}</dd></span></div>`;
  return `${L.length > 12 ? `<p class="flag">That is ${L.length} species. Pick a handful on the first tab for a clearer comparison. The first 12 are shown.</p>` : ''}<div class="cards">${L.slice(0, 12).map(card).join('')}</div><div class="duo"><div class="sec"><h2>What separates them</h2>${R.filter(r => !r.def.soft).map(r => `<div class="chr"><h3>${esc(r.def.q)}</h3><dl>${[...r.m].filter(x => x[1].length).map(line(r)).join('')}</dl></div>`).join('') || '<p>Compare the notes above and the maps.</p>'}${same.length ? `<p class="soft" style="margin-top:12px">Shared by all: ${same.map(([c, d]) => esc(L[0].t[c].map(x => d.states[x]).join(' or ').toLowerCase())).join('; ')}.</p>` : ''}</div>
<div class="sec"><h2>When they split</h2><ul class="splits">${N.slice(0, 40).map(t => `<li><span>${some(t.kids[0])} from ${some(t.kids[1])}</span><b>${t.flag ? 'not dated' : `${t.age >= 10 ? Math.round(t.age) : t.age.toFixed(1)} Ma`}</b><span class="bar ${t.flag ? 'un' : ''}" style="width:${Math.max(1, t.age / mx * 100)}%"></span></li>`).join('')}</ul><p class="soft small" style="margin-top:8px">Ma: million years ago. Dashed bars have no date.</p></div></div>`;
}
function whole(L, chars) {
  if (L.length < 2) return end(L); const Q = K.wholeKey(chars, L); if (!Q.length) return end(L);
  const to = o => o.to.end ? o.to.end.map(s => `<a href="${link(s.n)}">${full(s)}</a>`).join('') : `<a href="#key" data-to="${o.to.n}">go to ${o.to.n}</a>`;
  return `<p class="soft" style="margin-top:14px">${L.length} species, ${Q.length} steps, using only the characters that split this set. Tap a picture to see it on each species.</p>${Q.map(c => `<div class="coup" id="c${c.n}"><h3>${c.n}. ${esc(c.q)}</h3><p class="soft small">${c.all.length} species. Last shared ancestor: ${D.ageText(D.mrca(c.all.map(s => s.n)))}</p><ul>${c.opts.map(o => `<li>${shot(S.key.g, c.ch, o.st, o.label, o.to.end || o.to.all, null, 'sm')}<span>${esc(o.label)} ${srcMark(src(c.ch, o.st, o.to.end || o.to.all, o.label), proven(c.ch, o.st, o.to.end || o.to.all))}</span><span>${to(o)}</span></li>`).join('')}</ul></div>`).join('')}`;
}
const answer = (ch, st) => { S.key.ans.push({ ch, st }); key(); $('.trail', V.key)?.scrollIntoView({ block: 'start' }); say($('.q,.end h2', V.key)?.textContent || ''); };
V.key.addEventListener('click', e => {
  const t = e.target.closest('[data-kg],[data-mode],[data-ans],[data-undo],[data-restart],[data-skip],[data-to],[data-ask]'); if (!t) return; const d = t.dataset, k = S.key;
  if (d.to) { e.preventDefault(); $(`#c${d.to}`).scrollIntoView(); return; }
  if (d.ask) { k.ask = d.ask; key(); $('.q', V.key)?.scrollIntoView({ block: 'start' }); say($('.q', V.key)?.textContent || ''); return; }
  if (d.kg) Object.assign(k, { g: d.kg, ans: [], skip: [] }); else if (d.mode) k.mode = d.mode; else if (d.ch) return answer(d.ch, d.ans); else if (d.undo) k.ans.splice(+d.undo, 1); else if ('restart' in d) Object.assign(k, { ans: [], skip: [] }); else k.skip.push(d.skip);
  key(); if (d.skip) { $('.trail', V.key)?.scrollIntoView({ block: 'start' }); say($('.q,.end h2', V.key)?.textContent || ''); }
});

/* ---------- slideshow ---------- */
function show(s, max = 16, kind = 'a') {
  const ps = D.photosOf(s.n, kind).slice(0, max); if (!ps.length) return `<div class="show"><div class="track"><figure class="bad on">${animal(s.g)}<figcaption>No openly licensed photo found yet</figcaption></figure></div></div>`;
  const z = zput(ps.map(p => ({ src: p.url('medium'), big: p.url('large'), cap: `${full(s)}. Photo ${esc(p.by)}, ${p.lic}` })));
  const fig = (p, i) => `<figure${i ? '' : ' class="on"'}><img ${i ? 'data-src' : 'src'}="${p.url('medium')}" alt="${esc(plain(s))}, photo ${i + 1}" decoding="async" data-z="${z}:${i}">${animal(s.g)}<figcaption><a href="https://www.inaturalist.org/${p.obs ? `observations/${p.obs}` : `photos/${p.id}`}" target="_blank" rel="noopener">${esc(p.by)}</a>, ${p.lic}</figcaption></figure>`;
  return `<div class="show" role="region" aria-roledescription="carousel" aria-label="Photos of ${esc(s.c)}"><div class="track" tabindex="0">${ps.map(fig).join('')}</div><button class="go p" disabled aria-label="Previous photo">${icon('prev')}</button><button class="go n" aria-label="Next photo" ${ps.length < 2 ? 'disabled' : ''}>${icon('next')}</button><span class="cnt" aria-hidden="true">1/${ps.length}</span></div>`;
}
/** Shows the next or previous photo at once and fetches the one after it. */
function flip(b, d) {
  const F = $$('.track figure', b), i = F.findIndex(f => f.classList.contains('on')), n = i + d; if (n < 0 || n >= F.length) return; const load = f => { const m = f && $('img', f); if (m?.dataset.src) { m.src = m.dataset.src; delete m.dataset.src; } };
  load(F[n]); load(F[n + d]); F[i].classList.remove('on'); F[n].classList.add('on'); $('.cnt', b).textContent = `${n + 1}/${F.length}`; $('.p', b).disabled = n === 0; $('.n', b).disabled = n === F.length - 1;
}
let sw = null; const swiped = e => { const p = e.changedTouches[0], dx = p.clientX - sw.x, dy = p.clientY - sw.y; return Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy) * 1.3 ? (dx < 0 ? 1 : -1) : 0; };
document.addEventListener('touchstart', e => { const b = e.target.closest?.('.show'); sw = b && e.touches.length === 1 ? { b, x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
document.addEventListener('touchend', e => { if (!sw) return; const d = swiped(e); if (d) { flip(sw.b, d); if (e.cancelable) e.preventDefault(); } sw = null; }, { passive: false });
document.addEventListener('keydown', e => { const t = e.target.closest?.('.track'); if (t && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); flip(t.parentElement, e.key === 'ArrowRight' ? 1 : -1); } });
/* Magnifier: `ZL` holds the picture lists on screen. Pictures open on the feature itself; tap to go closer, then drag to move about. */
function zoomIn(L, i) {
  let d = $('#zoom'); if (!d) { d = document.createElement('dialog'); d.id = 'zoom'; document.body.append(d); d.addEventListener('close', () => { if (history.state?.zoom) history.back(); }); }
  const draw = () => {
    const z = L[i], many = L.length > 1; d.setAttribute('aria-label', 'Magnified picture');
    d.innerHTML = `<form method="dialog"><button aria-label="Close">${icon('x')}</button></form><div class="zw">${z.need ? `<div class="zn"><h2>Pic needed</h2><ul>${z.need.map(s => `<li>${esc(Pics.wanted(s, z.ch, z.st))} <small>(<i>${esc(s.n)}</i>)</small></li>`).join('')}</ul><div class="chips"><button class="btn full" data-toneed>Add a photo</button><button class="btn" data-zx>Close</button></div></div>` : `<img src="${z.big}" data-alt="${z.src}" alt="">`}</div>${many ? `<button class="zg p" aria-label="Previous picture" ${i ? '' : 'disabled'}>${icon('prev')}</button><button class="zg n" aria-label="Next picture" ${i < L.length - 1 ? '' : 'disabled'}>${icon('next')}</button>` : ''}<div class="zc"><p>${z.cap}${many ? ` <span class="soft">${i + 1} of ${L.length}</span>` : ''}</p>${z.ans ? `<button class="btn full" data-choose>Choose this</button>` : ''}</div>`;
    const im = $('.zw img', d), w = $('.zw', d); let k = 1;
    const set = (n, x, y) => { k = n; if (n === 1) { im.removeAttribute('style'); return; } im.style.cssText = `width:${n * 100}%;height:auto;object-fit:initial`; w.scrollTo(x * im.offsetWidth - w.clientWidth / 2, y * im.offsetHeight - w.clientHeight / 2); };
    if (im) {
      const start = () => { if (z.w && z.w < .7 && !im.dataset.tried) set(Math.min(4, .92 / z.w), ...z.at); }; if (im.complete && im.naturalWidth) start(); else im.onload = start;
      im.onclick = e => { const b = im.getBoundingClientRect(), a = im.naturalWidth / im.naturalHeight; let x = e.clientX - b.left, y = e.clientY - b.top, W = b.width, H = b.height; if (k === 1) { const fw = Math.min(W, H * a), fh = fw / a; x = (x - (W - fw) / 2) / fw; y = (y - (H - fh) / 2) / fh; } else { x /= W; y /= H; } set(k === 1 ? 2.4 : 1, Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))); };
    }
    const go = n => { i += n; draw(); }; if (many) { $('.zg.p', d).onclick = () => go(-1); $('.zg.n', d).onclick = () => go(1); }
    d.onkeydown = e => { if (e.key === 'ArrowLeft' && i) go(-1); if (e.key === 'ArrowRight' && i < L.length - 1) go(1); };
    w.onclick = e => { if (e.target === w || e.target.closest('[data-zx]')) d.close(); };
    if (z.need) $('[data-toneed]', d).onclick = () => { addEventListener('popstate', () => setTimeout(() => toNeed(z.ch)), { once: true }); d.close(); };
    if (z.ans) $('[data-choose]', d).onclick = () => { d.close(); answer(...z.ans); };
  };
  draw(); d.showModal(); history.pushState({ zoom: 1 }, '');
}
document.addEventListener('click', e => { const g = e.target.closest('.go'); if (g) flip(g.parentElement, g.classList.contains('n') ? 1 : -1); const z = e.target.closest('[data-z*=":"]'); if (z) { const [l, i] = z.dataset.z.split(':'); if (ZL[l]) zoomIn(ZL[l], +i); } });
addEventListener('popstate', () => { const d = $('#zoom'); if (d?.open) d.close(); if (S.big) { if (route()[0] === 'maps') S.grow(false); else S.big = false; } });

/* ---------- tab 3: the tree ---------- */
function tree() {
  const W = working().filter(s => DB.tip.has(s.n)); if (!W.length) { V.tree.innerHTML = `<div class="head sun pad"><h1>Family tree</h1>${edge(9)}</div>${nothing('draw')}`; return; }
  V.tree.innerHTML = `<div class="head sun pad"><h1>How they are related</h1><p>${picking() ? 'Only your picks' : `Only the ${W.length} species of ${esc(S.loc.label)}`}. Tap a joint for its date, or a species for its source. Tap the species again for its page.</p>${useSeg()}<div class="filt"><button class="tog" data-ssp aria-pressed="${S.ssp}"><span>${icon('check')}</span>Subspecies</button></div>${edge(9)}</div><p class="note" id="node" role="status">Tap a joint in the tree.</p><div class="body"><div class="tw" id="tw"></div><div class="pad"><p class="soft small" style="margin-top:12px">Solid lines are dated. Frogs: ${Cite.refLine(Cite.TREES.frog)}. Salamanders: ${Cite.refLine(Cite.TREES.salamander)}. Lizards and snakes: ${Cite.refLine(Cite.TREES.squamate)}. Turtles: ${Cite.refLine(Cite.TREES.turtle)}. Joined with ${Cite.refLine(Cite.TREES.time)}. The span in brackets is the 95% range. Dashed lines have no date: the trees leave those species out, so they sit beside their closest relative. Subspecies are listed under their species. The trees do not show how they split, and some live outside this place.</p></div></div>`;
  $('[data-ssp]', V.tree).onclick = e => { S.ssp = !S.ssp; store.set('ssp', S.ssp); e.currentTarget.setAttribute('aria-pressed', S.ssp); if (W.length > 1) drawTree(W); };
  if (W.length > 1) drawTree(W); else $('#tw').innerHTML = '<p class="pad" style="padding-block:20px">Pick 1 more species to see how the 2 are related.</p>';
}
/** What a tap on a species in the tree opens: where its place in the tree comes from. A 2nd tap opens its page. */
const leafCard = s => { const T = DB.tree, i = DB.tip.get(s.n), p = T[i]?.[0] ?? -1, pl = Cite.placed(s.n); return `<p class="ct">${full(s)}</p><p>${esc(s.f)}${FAM[s.f] ? `, ${FAM[s.f].toLowerCase()}` : ''}. Genus <i>${esc(s.n.split(' ')[0])}</i>.</p>${s.sub?.length ? `<p><b>Subspecies:</b> ${s.sub.map(([e, c]) => `${esc(c)} (<i>${esc(e)}</i>)`).join(', ')}.</p>` : ''}${p >= 0 ? `<p>Parted from its closest relatives: ${D.ageText({ i: p, age: T[p][1], flag: T[p][2], lo: T[p][4], hi: T[p][5] })}.</p>` : ''}${pl || `<p class="cites">${Cite.refLine(Cite.treeFor(s.g))}</p>`}<p><a class="btn sm" href="${link(s.n)}">Species page</a></p>`; };
const wrap = c => { if (c.length < 24) return [c]; const m = c.length / 2, i = [...c].map((x, i) => x === ' ' ? i : -1).filter(i => i > 0).sort((a, b) => Math.abs(a - m) - Math.abs(b - m))[0]; return i ? [c.slice(0, i), c.slice(i + 1)] : [c]; };
function drawTree(W) {
  const box = $('#tw'), w = Math.max(320, Math.min(box.clientWidth || 360, 1060)), T = D.subtree(W.map(s => s.n)), wide = w > 640, lab = wide ? 420 : Math.min(190, w * .5), x1 = w - lab, x0 = 16, size = n => wide ? 30 : wrap(DB.by.get(n).c).length * 17 + 27, forms = n => S.ssp ? (DB.by.get(n).sub || []).map(([e, c]) => wide ? [`${c} (${e})`] : [...wrap(c), `(${e})`]) : [], tall = L => L.reduce((t, a) => t + a.length * 16 + 5, 0), nodes = [], o = [], nd = []; let y = 40;
  const mx = Math.max(T.age, .5), X = a => x1 - Math.sqrt(a / mx) * (x1 - x0), j = (a, b) => (Math.sin(a * 12.9 + b * 78.2) * 43758.5 % 1) * 1.2;
  (function lay(t) { if (!t.kids.length) { t.top = y - 15; t.n = size(t.name); t.sub = forms(t.name); t.h = t.n + tall(t.sub) + (t.sub.length ? 10 : 0); t.y = y + t.n / 2 - 15; y += t.h; } else { t.kids.forEach(lay); t.y = (t.kids[0].y + t.kids.at(-1).y) / 2; } t.x = X(t.age); })(T);
  let last = 1e9; for (const a of [300, 200, 100, 50, 25, 10, 5, 2, 1, .5].reverse()) if (a < mx * .98 && X(a) < x1 - 12 && last - X(a) > 30) { last = X(a); o.push(`<path class="grid" d="M${X(a)} 22V${y - 8}"/><text class="ax" x="${X(a)}" y="16" text-anchor="middle">${a}</text>`); } o.push(`<text class="ax" x="${x1 + 8}" y="16">million years ago</text>`);
  const f1 = v => v.toFixed(1);
  /* Subspecies hang below their species on dashed lines, in checklist order: the dated trees do not sample them. */
  const subsOf = (t, x) => { if (!t.sub.length) return ''; let q = t.top + t.n + 13, end = q; const g = t.sub.map(a => { const y0 = q; end = y0; q += a.length * 16 + 5; return `<path class="br un sb" d="M${f1(x1 + 3)} ${f1(y0 - 5)}H${f1(x + 8)}"/><text class="sb" x="${f1(x + 12)}" y="${f1(y0)}">${a.map((l, i) => `<tspan x="${f1(x + 12)}" dy="${i ? 16 : 0}">${wide ? esc(l).replace(/\((.*)\)$/, '<tspan class="la">($1)</tspan>') : i === a.length - 1 ? `<tspan class="la">${esc(l)}</tspan>` : esc(l)}</tspan>`).join('')}</text>`; }); return `<path class="br un sb" d="M${f1(x1 + 3)} ${f1(t.y + 3)}V${f1(end - 5)}"/>${g.join('')}`; };
  (function draw(t) {
    for (const k of t.kids) { o.push(`<path class="br ${t.flag ? 'un' : ''}" d="M${f1(t.x)} ${f1(t.y)}Q${f1(t.x + j(k.y, 1))} ${f1((t.y + k.y) / 2)} ${f1(t.x)} ${f1(k.y)}Q${f1((t.x + k.x) / 2)} ${f1(k.y + j(k.x, k.y))} ${f1(k.x)} ${f1(k.y)}"/>`); draw(k); }
    if (t.kids.length) { const i = nodes.push(t) - 1; nd.push(`<circle class="nd ${t.flag ? 'un' : ''}" cx="${f1(t.x)}" cy="${f1(t.y)}" r="6"/><circle class="hit" data-node="${i}" cx="${f1(t.x)}" cy="${f1(t.y)}" r="15" tabindex="0" role="button" aria-label="Joint of ${D.size(t)} species"/>`); return; }
    const s = DB.by.get(t.name), L = wrap(s.c), x = x1 + 8, y0 = t.y - (L.length * 17) / 2 + 5; o.push(`<a href="${link(t.name)}" data-tap ${Cite.card(() => leafCard(s))} class="${S.sel.has(t.name) ? 'me' : ''}"><rect x="${x1}" y="${t.top}" width="${lab}" height="${t.h}" fill="transparent"/>${wide ? `<text x="${x}" y="${t.y + 5}">${esc(s.c)} <tspan class="la">(${esc(s.n)})</tspan></text>` : `<text x="${x}" y="${y0}">${[...L, `(${short(s.n)})`].map((l, i, a) => `<tspan x="${x}" dy="${i ? 17 : 0}"${i === a.length - 1 ? ' class="la"' : ''}>${esc(l)}</tspan>`).join('')}</text>`}${subsOf(t, x)}</a>`);
  })(T);
  /* names of families and genera, beside the joint that holds exactly their species */
  const tag = (rank, of) => { const m = new Map(); for (const x of W) { const k = of(x); m.set(k, (m.get(k) || 0) + 1); } nodes.forEach(t => { const L = D.tips(t).map(x => of(DB.by.get(x))); if (L.every(x => x === L[0]) && m.get(L[0]) === L.length) { const left = t.x > 96; nd.push(`<text class="tg ${rank}" x="${f1(t.x + (left ? -9 : 10))}" y="${f1(t.y + (rank === 'fa' ? -8 : 15))}" text-anchor="${left ? 'end' : 'start'}">${esc(L[0])}</text>`); } }); };
  tag('fa', x => x.f); tag('ge', x => x.n.split(' ')[0]);
  box.innerHTML = `<svg width="${w}" height="${y}" viewBox="0 0 ${w} ${y}" role="group" aria-label="Family tree of ${W.length} species">${o.join('')}${nd.join('')}<circle class="on" r="10" cx="-20" cy="-20"/></svg>`;
  const pick = i => {
    const t = nodes[i], f = q => q.length <= 2 ? q.map(briefN).join(' and ') : `the ${q.length} species around ${briefN(q[0])}`, c = $('.on', box); c.setAttribute('cx', t.x); c.setAttribute('cy', t.y);
    $('#node').innerHTML = `${f(D.tips(t.kids[0]))} parted from ${f(t.kids.slice(1).flatMap(D.tips))}: <b>${D.ageText(t)}</b>.`;
  };
  box.onclick = e => { if (e.target.dataset.node) pick(+e.target.dataset.node); };
  box.onkeydown = e => { if (e.target.dataset?.node && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(+e.target.dataset.node); } };
}

/* ---------- tab 4: maps ---------- */
const PINK = '#d0157c', INK = ['#d63f1d', '#1f6fb5', '#e0a100', '#7a3d9a', '#0f8a6a', '#8a8f00', '#5d4a2f', '#4a5bd4'], FULL = [-385, -245, 375, 250], SH = new Map(); let BASE;
const linePath = L => { const p = new Path2D(); for (const l of L) { l.forEach(([a, c], i) => { const [x, y] = G.proj(a, c); if (i) p.lineTo(x, y); else p.moveTo(x, y); }); const f = l[0], e = l.at(-1); if (f[0] === e[0] && f[1] === e[1]) p.closePath(); } return p; };
const base = async () => { if (!BASE) { const b = await D.need('base.json'); BASE = { coast: linePath(b.coast), state: linePath(b.state), county: linePath(b.county), river: linePath(b.river) }; } return BASE; };
const drawn = n => DB.ranges.has(n) && DB.by.get(n).r.k !== 'rec';
function shape(n) {
  if (!SH.has(n)) { const r = DB.ranges.get(n), all = G.shapes(r, DB.grid, s => s !== 4 && s !== 3 && !(s === 2 && DB.by.get(n).r.k === 'dots')), B = [1e9, 1e9, -1e9, -1e9]; for (const R of [...all, ...G.shapes(r, DB.grid, s => s === 3)]) for (const [x, y] of R) { B[0] = Math.min(B[0], x); B[1] = Math.min(B[1], y); B[2] = Math.max(B[2], x); B[3] = Math.max(B[3], y); } const dots = DB.by.get(n).r.k.startsWith('dots') ? G.spots(r, DB.grid, 2) : []; for (const [x, y] of dots) { B[0] = Math.min(B[0], x); B[1] = Math.min(B[1], y); B[2] = Math.max(B[2], x); B[3] = Math.max(B[3], y); }
    SH.set(n, { intro: G.path(G.shapes(r, DB.grid, s => s === 3)), sure: G.path(dots.length ? [] : G.shapes(r, DB.grid, s => s === 2)), all: G.path(all), dots, box: B }); }
  return SH.get(n);
}
function fit(b, w, h, pad = 1.15, min = 14) { const bw = Math.max(b[2] - b[0], min) * pad, bh = Math.max(b[3] - b[1], min * .7) * pad, k = Math.min(w / bw, h / bh); return { k, x: w / 2 - (b[0] + b[2]) / 2 * k, y: h / 2 - (b[1] + b[3]) / 2 * k }; }
/* Many species at once: how many of them each spot holds, in six flat inks. */
const RS = 1.6, RW = Math.round((FULL[2] - FULL[0]) * RS), RH = Math.round((FULL[3] - FULL[1]) * RS); let CELL;
const RAMP = { light: ['#e3ecb9', '#bfd98a', '#8cbf6a', '#4f9d5d', '#23734f', '#0f4a3a'], dark: ['#274536', '#2f6a4a', '#3f8f58', '#74b45f', '#b5d56e', '#f3f0a0'] };
const isDark = () => matchMedia('(prefers-color-scheme:dark)').matches;
function tally(names, mask) {
  const { nx, ny } = DB.grid, c = new Uint16Array(nx * ny); let max = 0;
  for (const n of names) { const a = DB.ranges.get(n); for (let i = 0; i < a.length; i += 3) if (a[i + 2] < 4 || a[i + 2] === 6) for (let k = a[i], e = k + a[i + 1]; k < e; k++) c[k]++; }
  if (mask) for (let i = 0; i < c.length; i++) if (!mask[i]) c[i] = 0; let min = 1e9; for (const x of c) { if (x > max) max = x; if (x && x < min) min = x; } const from = mask && min < 1e9 ? min : 1; return { c, max, from, step: Math.max(1, Math.ceil((max - from + 1) / 6)), n: names.length };
}
function richness(t) {
  if (!CELL) { CELL = new Int32Array(RW * RH).fill(-1); const { nx, ny, w, n, d } = DB.grid; for (let y = 0, o = 0; y < RH; y++) for (let x = 0; x < RW; x++, o++) { const [a, b] = G.unproj(FULL[0] + (x + .5) / RS, FULL[1] + (y + .5) / RS), c = Math.floor((a - w) / d), q = Math.floor((n - b) / d); if (c >= 0 && c < nx && q >= 0 && q < ny) CELL[o] = q * nx + c; } }
  const cv = document.createElement('canvas'); cv.width = RW; cv.height = RH; const g = cv.getContext('2d'), im = g.createImageData(RW, RH), px = new Uint32Array(im.data.buffer), ink = RAMP[isDark() ? 'dark' : 'light'].map(h => { const v = parseInt(h.slice(1), 16); return (255 << 24 | (v & 255) << 16 | (v >> 8 & 255) << 8 | v >> 16) >>> 0; });
  for (let o = 0; o < px.length; o++) { const k = CELL[o] < 0 ? 0 : t.c[CELL[o]]; if (k) px[o] = ink[Math.min(5, Math.floor((k - t.from) / t.step))]; }
  g.putImageData(im, 0, 0); return cv;
}
let PARCA; const parcaPath = () => PARCA ??= (() => { const p = new Path2D(); for (const q of DB.parcas) for (const poly of q.g) for (const R of poly) { R.forEach(([a, b], i) => { const [x, y] = G.proj(a, b); if (i) p.lineTo(x, y); else p.moveTo(x, y); }); p.closePath(); } return p; })();
function paint(cv, v, L, mini, rich, more = {}) {
  const r = Math.min(devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight; if (!w) return; if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
  const c = cv.getContext('2d'), dark = matchMedia('(prefers-color-scheme:dark)').matches, px = 1 / v.k, line = (p, col, lw, a = 1) => { c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = lw * px; c.stroke(p); c.globalAlpha = 1; };
  c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h); c.setTransform(r * v.k, 0, 0, r * v.k, r * v.x, r * v.y); c.lineJoin = c.lineCap = 'round'; const tiles = more.base && more.base !== 'none'; if (tiles) { Y.drawTiles(c, more.base, v, w, h, r, more.again); c.setTransform(r * v.k, 0, 0, r * v.k, r * v.x, r * v.y); } else { c.fillStyle = dark ? '#1b2c25' : '#f6f8ee'; c.fill(BASE.coast, 'evenodd'); }
  if (rich) { c.save(); c.clip(BASE.coast, 'evenodd'); c.imageSmoothingEnabled = v.k < 3; c.globalAlpha = tiles ? .6 : 1; c.drawImage(rich, FULL[0], FULL[1], FULL[2] - FULL[0], FULL[3] - FULL[1]); c.restore(); }
  if (v.k > 3.2 && !mini && !tiles) line(BASE.county, dark ? '#fff' : '#14231c', 1, .16);
  c.globalCompositeOperation = tiles ? 'source-over' : dark ? 'screen' : 'multiply'; for (const { n, c: col } of L) { const s = shape(n); c.fillStyle = col; c.globalAlpha = .26; c.fill(s.all, 'evenodd'); c.globalAlpha = L.length > 1 ? .5 : .68; c.fill(s.sure, 'evenodd'); c.fillStyle = PINK; c.fill(s.intro, 'evenodd'); } c.globalCompositeOperation = 'source-over';
  const pale = tiles && more.base === 'sat'; if ((!mini || v.k > 2) && !tiles) line(BASE.river, dark ? '#3f8ea2' : '#1f7f95', 1.1, .75); line(BASE.state, pale || !tiles && dark ? '#b9cbbf' : '#14231c', mini ? .8 : 1.2); if (!tiles) line(BASE.coast, dark ? '#8fa79a' : '#14231c', mini ? 1.2 : 2); if (!mini) for (const { n, c: col } of L) { line(shape(n).sure, col, 2); line(shape(n).intro, PINK, 1.6); }
  for (const { n, c: col } of L) { const p = new Path2D(), q = (mini ? 3.4 : 5) * px; for (const [x, y] of shape(n).dots) { p.moveTo(x + q, y); p.arc(x, y, q, 0, 7); } c.fillStyle = col; c.fill(p); line(p, dark ? '#fff' : '#14231c', mini ? .8 : 1.2); }
  if (more.ov) { const o = more.ov, f = v.k / o.v.k; c.setTransform(r, 0, 0, r, 0, 0); c.imageSmoothingEnabled = false; c.drawImage(o.cv, v.x - o.v.x * f, v.y - o.v.y * f, o.cv.width * f, o.cv.height * f); c.setTransform(r * v.k, 0, 0, r * v.k, r * v.x, r * v.y); }
  if (more.parca) { c.globalAlpha = .16; c.fillStyle = Y.LAYERS.pa.c; c.fill(parcaPath(), 'evenodd'); c.globalAlpha = 1; line(parcaPath(), Y.LAYERS.pa.c, 1.6); }
  if (more.pin) { const [x, y] = more.pin, q = new Path2D(); q.arc(x, y, 6 * px, 0, 7); line(q, '#fff', 4.5); line(q, '#d63f1d', 2.4); }
  if (more.lasso?.length > 1) { const q = new Path2D(); more.lasso.forEach(([x, y], i) => i ? q.lineTo(x, y) : q.moveTo(x, y)); q.closePath(); c.globalAlpha = .18; c.fillStyle = '#d63f1d'; c.fill(q); line(q, '#d63f1d', 2.6); }
  if (S.res) { const [x, y] = G.proj(S.res.lng, S.res.lat), dot = new Path2D(); dot.arc(x, y, (mini ? 4 : 7) * px, 0, 7); c.fillStyle = '#ffd257'; c.fill(dot); line(dot, '#14231c', mini ? 1.6 : 2.6); }
}
const names = a => a.map(x => ST[x] || { HI: 'Hawaii' }[x] || x).join(', '), srcText = s => {
  const g = DB.grid, n = g.note?.[s.n], x = [n ? `Limits after ${esc(n)}.` : '', g.coast?.includes(s.n) ? 'Kept to the coast with the USGS 30 m habitat map.' : '', g.odd?.includes(s.n) ? 'Parts far from mapped habitat and records are marked possible.' : ''].filter(Boolean).join(' ');
  return mapText(s) + (x ? ' ' + x : '');
}, mapText = s => {
  const r = DB.by.get(s.n).r, old = r.o ? `Pale ink is the USGS map of <i>${esc(r.o)}</i> from before the split, so it covers more than this species.` : '';
  if (r.k === 'est') return `Introduced. Pink marks where populations are established. Source: ${esc(r.s)}.`;
  if (r.k === 'rec') return `<b>No published range map.</b> Listed within 15 miles of museum specimens and repeated observations (GBIF).${r.n ? ' ' + esc(r.n) : ''}`;
  if (r.k === 'none') return `<b>No published range map.</b>${r.st ? ` ${s.al ? 'Introduced; reported' : 'Recorded'} from ${esc(names(r.st))}.` : ''}${r.n ? ' ' + esc(r.n) : ''}`;
  const dots = r.d ? `Each solid spot is a specimen record (${r.d}), from ${esc(r.s)}.` : '';
  return r.k === 'map' ? `Map from ${esc(r.s)}.` : [dots, old].filter(Boolean).join(' ');
};
const INKS = 8;
/** The chosen area as a range-cell mask. */
const cellsOf = segs => { const m = new Uint8Array(DB.grid.nx * DB.grid.ny); segs.forEach((q, y) => { for (let i = 0; i < q.length; i += 2) for (let c = Math.floor(q[i] / 5); c <= Math.floor((q[i] + q[i + 1] - 1) / 5); c++) m[Math.floor(y / 5) * DB.grid.nx + c] = 1; }); return m; };
const boxOf = b => { const B = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i <= 6; i++) for (const [a, c] of [[b[0] + (b[2] - b[0]) * i / 6, b[1]], [b[0] + (b[2] - b[0]) * i / 6, b[3]], [b[0], b[1] + (b[3] - b[1]) * i / 6], [b[2], b[1] + (b[3] - b[1]) * i / 6]]) { const [x, y] = G.proj(a, c); B[0] = Math.min(B[0], x); B[1] = Math.min(B[1], y); B[2] = Math.max(B[2], x); B[3] = Math.max(B[3], y); } return B; };
async function maps() {
  const M = S.maps, P = [...S.sel].map(n => DB.by.get(n)).filter(Boolean), H = local(); if (M.scope === 'all' && !H.length) M.scope = P.length ? 'picks' : 'us'; if (M.scope === 'picks' && !P.length) M.scope = H.length ? 'all' : 'us';
  const byG = (a, b) => GR.indexOf(a.g) - GR.indexOf(b.g) || a.c.localeCompare(b.c), every = { all: H, picks: P, us: DB.sp }[M.scope].slice().sort(byG), gs = GR.filter(g => every.some(s => s.g === g)); if (!gs.includes(M.g)) M.g = 'all';
  const W = every.filter(s => M.g === 'all' || s.g === M.g), R = W.filter(s => drawn(s.n)), none = W.length - R.length, place = esc(S.loc?.label || 'your place'), few = R.length <= INKS; for (const n of M.on) if (!R.some(s => s.n === n)) M.on.delete(n); if (M.one && !R.some(s => s.n === M.one)) M.one = null;
  const shown = () => M.one ? [M.one] : few ? R.filter(s => !M.on.has(s.n)).map(s => s.n) : [...M.on], color = new Map(), ink = n => { if (!color.has(n)) { const used = new Set(shown().filter(x => x !== n).map(x => color.get(x))); color.set(n, INK.find(c => !used.has(c)) || INK[0]); } return color.get(n); };
  const on = () => { const L = shown(); for (const n of [...color.keys()]) if (!L.includes(n)) color.delete(n); return L.map(n => ({ n, c: ink(n) })); }, canArea = !!S.res?.segs, area = () => canArea && S.mview === 'area' && !M.one, shade = () => !few && !M.on.size && !M.one;
  const scopes = [['all', `Everything here (${H.length})`, H.length], ['picks', `My ${P.length} pick${P.length > 1 ? 's' : ''}`, P.length], ['us', `All species (${DB.sp.length})`, 1]].filter(x => x[2]).map(([k, t]) => `<button class="chip" data-scope="${k}" aria-pressed="${M.scope === k}">${t}</button>`).join('');
  const line = s => { const m = drawn(s.n); return `<li data-find="${esc(plain(s).toLowerCase())}">${mini(s.n)}<a href="${link(s.n)}"><span class="nm"><b>${esc(s.c)}${alien(s) ? INV : ''}</b><i>(${esc(s.n)})</i><small>${whereText(s)}</small></span></a>${m ? `<button class="onmap" data-m="${esc(s.n)}" aria-label="${esc(plain(s))} on the big map"><span></span></button>` : ''}</li>`; };
  const what = M.g === 'all' ? 'species' : GN[M.g].toLowerCase(), head = M.scope === 'us' ? `${W.length} ${what} of the lower 48` : M.scope === 'picks' ? `Where your ${W.length > 1 ? `${W.length} picks live` : 'pick lives'}` : `Where all ${W.length} ${what} here live`;
  const layGroups = Object.entries(Y.LAYERS).reduce((m, [k, l]) => ((m[l.g] ??= []).push([k, l]), m), {});
  V.maps.innerHTML = `<div class="mapfull${S.big ? ' big' : ''}"><div class="mapbox"><canvas id="map" role="img" aria-label="Range map of ${R.length} species"></canvas><div class="mc"><button data-z="1.6" aria-label="Zoom in">+</button><button data-z=".625" aria-label="Zoom out">−</button><button data-big aria-label="${S.big ? 'Make the map smaller' : 'Full screen map'}">${icon(S.big ? 'x' : 'grow')}</button><button data-fit aria-label="Fit the ranges">${icon('maps')}</button>${S.res ? `<button data-me aria-label="Go to ${place}">${icon('gps')}</button>` : ''}<button data-lay aria-label="Basemaps and layers" aria-expanded="false">${icon('layers')}</button></div>
<div class="lay" id="lay" hidden><h3>Basemap</h3><div class="chips">${Object.entries(Y.BASEMAPS).map(([k, b]) => `<button class="chip" data-base="${k}" aria-pressed="${S.base === k}">${b.t}</button>`).join('')}</div>${Object.entries(layGroups).map(([g, L]) => `<h3>${g}</h3><div class="chips">${L.map(([k, l]) => `<button class="chip" data-layer="${k}" aria-pressed="${S.lay.has(k)}"><i class="ln" style="background:${l.c}"></i>${l.t}</button>`).join('')}</div>`).join('')}<p class="small" id="layz"></p></div>
<div class="find2"><button class="btn sm" data-here>${icon('find')} Search this area</button><button class="btn sm" data-lasso aria-pressed="false">${icon('lasso')} Draw</button></div><p class="by" id="by"></p></div>
<div class="legend" id="legend" role="status"></div><div class="probe" id="probe" aria-live="off"></div></div>
<div class="body pad"><div class="sec"><h1 style="font-size:32px">${head}</h1><div class="seg">${scopes}</div>${canArea ? `<div class="two" role="group" aria-label="How much of the ranges to show"><button data-mv="full" aria-pressed="${S.mview !== 'area'}">Full ranges</button><button data-mv="area" aria-pressed="${S.mview === 'area'}">This area only</button></div>` : ''}${gs.length > 1 ? `<div class="chips gr">${[['all', 'All'], ...gs.map(g => [g, GN[g]])].map(([g, t]) => `<button class="chip" data-mg="${g}" aria-pressed="${M.g === g}">${g === 'all' ? '' : animal(g)}${t}</button>`).join('')}</div>` : ''}<div class="filt"><button class="tog" data-mf aria-pressed="${S.inv}"><span>${icon('check')}</span>Invasive${INV}</button></div>${W.length > 14 ? `<label class="sift">${icon('find')}<span class="vh">Find a species in this list</span><input id="sift" type="search" placeholder="Find a species in this list" autocomplete="off" value="${esc(M.q || '')}"></label>` : ''}</div>
${gs.filter(g => M.g === 'all' || g === M.g).map(g => { const a = W.filter(s => s.g === g); return `<section class="far"><div class="gh">${animal(g)}<h2>${GN[g]} <small>${a.length}</small></h2></div><ul class="rows maprows">${a.map(line).join('')}</ul></section>`; }).join('')}</div>`;
  await base(); const cv = $('#map'); if (!cv || route()[0] !== 'maps') return; let v, raf, rich, T, Ta, ov, ot, pin = null, lasso = null, drawing = false, hov; const mid = () => [cv.clientWidth / 2, cv.clientHeight / 2], names = R.map(s => s.n);
  const mask = canArea ? cellsOf(S.res.segs) : null, tal = () => area() ? Ta ??= tally(names, mask) : T ??= tally(names);
  const uni = () => { const q = on().map(x => shape(x.n).box).filter(b => b[2] > b[0]); return q.length ? q.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]) : FULL; };
  const marks = () => {
    const L = on(), t = shade() ? tal() : null; $$('.onmap', V.maps).forEach(b => { const x = L.find(o => o.n === b.dataset.m); b.setAttribute('aria-pressed', !!x); b.firstElementChild.style.background = x ? x.c : ''; });
    $('#legend').innerHTML = drawing ? '<span>Draw around an area with your finger or mouse.</span><button class="btn" data-lasso>Cancel</button>' : L.length ? `${L.map(x => `<span><i class="ink" style="background:${x.c}"></i><span>${brief(DB.by.get(x.n))}</span></span>`).join('')}${!few || M.one ? '<button class="btn" data-every>Show all together</button>' : ''}` : few ? '<span>Nothing drawn. Tap a square below.</span>' : `<span>Species at each spot:</span>${RAMP[isDark() ? 'dark' : 'light'].map((c, i) => [c, t.from + i * t.step, Math.min(t.max, t.from + (i + 1) * t.step - 1)]).filter(x => x[1] <= t.max).map(([c, a, b]) => `<span><i class="ink" style="background:${c}"></i>${a === b ? a : `${a}–${b}`}</span>`).join('')}`;
    $('#by').innerHTML = S.base === 'none' ? '' : Y.tilesFailed() > 3 ? 'The basemap needs a connection' : Y.BASEMAPS[S.base].by;
  };
  /* boundaries and the chosen area are worked out for the settled view, then follow the finger */
  const overlay = () => {
    const w = cv.clientWidth, h = cv.clientHeight, lay = [...S.lay].filter(k => k !== 'pa'); if (!w || !lay.length && !area()) { ov = null; return; } let o = {};
    if (area()) { const dark = isDark(), t = shade() ? tal() : null, a = S.base === 'none' ? 255 : 165, rgb = RAMP[dark ? 'dark' : 'light'].map(x => { const q = parseInt(x.slice(1), 16); return (a << 24 | (q & 255) << 16 | (q >> 8 & 255) << 8 | q >> 16) >>> 0; }), bg = dark ? [12, 23, 20] : [240, 243, 232]; o = { segs: S.res.segs, veil: ((S.base === 'none' ? 225 : 120) << 24 | bg[2] << 16 | bg[1] << 8 | bg[0]) >>> 0, cells: t && (i => t.c[i] ? rgb[Math.min(5, Math.floor((t.c[i] - t.from) / t.step))] : 0) }; }
    ov = { cv: Y.overlay(v, w, h, new Set(lay), o), v: { ...v } };
  };
  const frame = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => paint(cv, v, on(), false, shade() && !area() ? rich ??= richness(tal()) : null, { base: S.base, again: () => { frame(); if (S.base !== 'none' && $('#by') && Y.tilesFailed() > 3) marks(); }, ov, parca: S.lay.has('pa'), pin: pin && G.proj(pin[0], pin[1]), lasso })); };
  const draw = (now = false) => { if (!cv.isConnected) return; clearTimeout(ot); if (now) overlay(); else ot = setTimeout(() => { if (!cv.isConnected) return; overlay(); frame(); zoomNote(); }, 110); frame(); };
  const zoomNote = () => { const e = $('#layz'); if (e) e.textContent = [...S.lay].filter(k => (Y.LAYERS[k]?.min || 0) > v.k).map(k => `Zoom in to see ${Y.LAYERS[k].t}.`).join(' '); };
  const all = () => { v = area() ? fit(boxOf(S.res.box), cv.clientWidth, cv.clientHeight, 1.12, 1) : fit(uni(), cv.clientWidth, cv.clientHeight, on().length ? 1.3 : 1.02); draw(true); zoomNote(); };
  const zoom = (f, x, y) => { const k = Math.min(4000, Math.max(.35, v.k * f)); f = k / v.k; v = { k, x: x - (x - v.x) * f, y: y - (y - v.y) * f }; draw(); };
  const me = () => { const [x, y] = G.proj(S.res.lng, S.res.lat), [a, b] = mid(), k = Math.max(5, v.k); v = { k, x: a - x * k, y: b - y * k }; draw(); };
  const grow = on => { if (on) history.pushState({ big: 1 }, ''); else if (history.state?.big) return history.back(); bigger(on); };
  S.grow = bigger; S.redraw = () => draw(true); function bigger(on) { const w = cv.clientWidth, h = cv.clientHeight, c = [(w / 2 - v.x) / v.k, (h / 2 - v.y) / v.k]; S.big = on; $('.mapfull', V.maps).classList.toggle('big', on); const b = $('[data-big]', V.maps); b.innerHTML = icon(on ? 'x' : 'grow'); b.setAttribute('aria-label', on ? 'Make the map smaller' : 'Full screen map'); const k = v.k * Math.min(cv.clientWidth / w, cv.clientHeight / h); v = { k, x: cv.clientWidth / 2 - c[0] * k, y: cv.clientHeight / 2 - c[1] * k }; draw(true); }
  marks(); if (S.keepV) { v = S.keepV; S.keepV = null; draw(true); } else all();
  /* what is under the pointer: areas of the layers that are on, and every species in play there */
  const geoAt = (x, y) => G.unproj((x - v.x) / v.k, (y - v.y) / v.k), pbox = $('#probe');
  const units = (lng, lat) => [...S.lay].map(k => { const l = Y.LAYERS[k]; if (k === 'pa') { const q = D.parcaAt(lat, lng).inside[0]; return q ? { k, t: 'PARCA', name: q.n, loc: { poly: q.g.flat(), label: `${q.n}${/parca/i.test(q.n) ? '' : ' PARCA'}` } } : null; } if (!l?.src) return null; const u = D.unitAt(DB[l.src], lat, lng); if (u < 0) return null; const code = l.code(u), name = l.src === 'huc' ? D.hucName(code) || code : l.src === 'eco' ? title(DB.eco.u[u][{ e1: 7, e2: 5, e3: 3, e4: 1 }[k]] || '') : `${DB.county.u[u][1]}, ${DB.county.u[u][2]}`; return { k, t: l.t, name: name + (l.src === 'county' ? '' : ` (${code})`), loc: l.loc(u, name) }; }).filter(Boolean);
  let U = [];
  const probe = (lng, lat) => {
    const { nx, ny, w, n, d } = DB.grid, r = Math.floor((n - lat) / d), c = Math.floor((lng - w) / d); if (!Number.isFinite(lng) || r < 0 || c < 0 || r >= ny || c >= nx || D.unitNear(DB.county, lat, lng) < 0) { if (!pin) pbox.innerHTML = ''; return; }
    const cell = r * nx + c, L = area() && !mask[cell] ? [] : D.speciesInCell(M.one ? [M.one] : names, cell), q = near(lat, lng); U = units(lng, lat);
    pbox.innerHTML = `<p><b>${L.length} species</b> near ${esc(q[0])}, ${esc(q[1])} <span class="small soft">${lat.toFixed(4)}, ${lng.toFixed(4)}</span></p>${U.length ? `<p class="small">${U.map((x, i) => `<i class="ln" style="background:${Y.LAYERS[x.k].c}"></i>${esc(x.t)}: ${pin ? `<button data-unit="${i}">${esc(x.name)}</button>` : esc(x.name)}`).join('<br>')}</p>` : ''}${pin ? `<div class="chips"><button class="btn sm" data-there="${lat.toFixed(4)},${lng.toFixed(4)}">Search this point</button><button class="btn sm" data-unpin>Close</button></div>` : ''}<ul>${L.map(x => { const s = DB.by.get(x); return `<li><a href="${link(x)}">${esc(s.c)}</a>${alien(s) ? INV : ''}</li>`; }).join('')}</ul>`;
  };
  const lassoMode = on2 => { drawing = on2; lasso = null; $$('[data-lasso]', V.maps).forEach(b => b.setAttribute('aria-pressed', on2)); cv.style.cursor = on2 ? 'crosshair' : ''; marks(); frame(); };
  if (S.draw) { S.draw = false; lassoMode(true); }
  const take = (rings, label) => { S.keepV = v; S.mview = 'area'; store.set('mview', 'area'); locate({ poly: rings, label }, false); maps(); };
  const mapName = (lng, lat, w) => { const c = near(lat, lng); return `${w} near ${c[0]}, ${c[1]}`; };
  V.maps.onclick = e => {
    const t = e.target.closest('[data-big],[data-z],[data-fit],[data-me],[data-m],[data-scope],[data-mg],[data-every],[data-there],[data-lay],[data-base],[data-layer],[data-here],[data-lasso],[data-mv],[data-mf],[data-unit],[data-unpin]'); if (!t || t.tagName === 'I') return; const d = t.dataset;
    if ('big' in d) return grow(!S.big);
    if (d.z) zoom(+d.z, ...mid()); else if ('fit' in d) all(); else if ('me' in d) me(); else if (d.scope) { S.maps = { scope: d.scope, g: 'all', on: new Set() }; maps(); } else if (d.mg) { M.g = d.mg; M.on.clear(); M.one = null; maps(); }
    else if ('mf' in d) { S.inv = !S.inv; store.set('inv', S.inv); V.here.innerHTML = ''; maps(); }
    else if ('lay' in d) { const p = $('#lay'); p.hidden = !p.hidden; t.setAttribute('aria-expanded', !p.hidden); zoomNote(); }
    else if (d.base) { S.base = d.base; store.set('base', S.base); $$('[data-base]', V.maps).forEach(b => b.setAttribute('aria-pressed', b === t)); marks(); draw(true); }
    else if (d.layer) { if (S.lay.has(d.layer)) S.lay.delete(d.layer); else S.lay.add(d.layer); store.set('lay', [...S.lay]); t.setAttribute('aria-pressed', S.lay.has(d.layer)); draw(true); zoomNote(); if (pin) probe(...pin); }
    else if ('here' in d) { const w = cv.clientWidth, h = cv.clientHeight, R1 = [], c = geoAt(w / 2, h / 2); for (let i = 0; i < 12; i++) R1.push(geoAt(w * i / 12, 0)); for (let i = 0; i < 12; i++) R1.push(geoAt(w, h * i / 12)); for (let i = 0; i < 12; i++) R1.push(geoAt(w - w * i / 12, h)); for (let i = 0; i < 12; i++) R1.push(geoAt(0, h - h * i / 12)); if (R1.every(q => Number.isFinite(q[0] + q[1]))) take([R1.map(q => q.map(z => +z.toFixed(4)))], mapName(...c, 'Map view')); }
    else if ('lasso' in d) lassoMode(!drawing);
    else if (d.mv) { S.mview = d.mv; store.set('mview', d.mv); $$('[data-mv]', V.maps).forEach(b => b.setAttribute('aria-pressed', b === t)); M.one = null; marks(); all(); V.maps.scrollTo({ top: 0, behavior: 'instant' }); }
    else if (d.unit) { const x = U[+d.unit]; S.mview = 'area'; store.set('mview', 'area'); locate(x.loc, false); maps(); }
    else if ('unpin' in d) { pin = null; pbox.innerHTML = ''; frame(); }
    else if (d.there) { const [lat, lng] = d.there.split(',').map(Number), c = near(lat, lng); locate({ lat, lng, label: `Near ${c[0]}, ${c[1]}` }); location.hash = 'here'; }
    else if ('every' in d) { M.on.clear(); M.one = null; marks(); all(); } else if (d.m) { const was = M.one; M.one = null; if (M.on.has(d.m) && !(was && was !== d.m)) M.on.delete(d.m); else { if (!few && M.on.size >= INKS) M.on.delete([...M.on][0]); M.on.add(d.m); } marks(); if (few || area()) draw(true); else { all(); if (M.on.size === 1) V.maps.scrollTo({ top: 0, behavior: 'instant' }); } }
  };
  const Q = $('#sift'), sift = () => { M.q = Q.value; const w = Q.value.trim().toLowerCase().split(/\s+/); $$('.maprows', V.maps).forEach(u => { let n = 0; for (const li of u.children) { const ok = w.every(x => li.dataset.find.includes(x)); li.hidden = !ok; n += ok; } u.parentElement.hidden = !n; }); }; if (Q) { Q.oninput = sift; if (M.q) sift(); }
  const F = new Map(); let down; cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); if (drawing) { lasso = [[(e.offsetX - v.x) / v.k, (e.offsetY - v.y) / v.k]]; return; } F.set(e.pointerId, [e.offsetX, e.offsetY]); down = F.size === 1 ? [e.offsetX, e.offsetY] : null; };
  cv.onpointercancel = e => { F.delete(e.pointerId); if (drawing) lasso = null; };
  cv.onpointerup = e => {
    if (drawing && lasso) { const L = lasso.map(([x, y]) => G.unproj(x, y)).filter(q => Number.isFinite(q[0] + q[1])), xs = lasso.map(q => q[0] * v.k), ys = lasso.map(q => q[1] * v.k); if (L.length < 4 || Math.max(...xs) - Math.min(...xs) < 14 || Math.max(...ys) - Math.min(...ys) < 14) { lasso = null; frame(); return; } drawing = false; const c = L.reduce((a, q) => [a[0] + q[0] / L.length, a[1] + q[1] / L.length], [0, 0]); return take([L.map(q => q.map(z => +z.toFixed(4)))], mapName(...c, 'Drawn area')); }
    F.delete(e.pointerId); if (down && Math.hypot(e.offsetX - down[0], e.offsetY - down[1]) < 6) { pin = geoAt(e.offsetX, e.offsetY); if (!Number.isFinite(pin[0])) pin = null; else probe(...pin); frame(); }
  };
  cv.onpointermove = e => {
    if (drawing) { if (lasso) { const q = lasso.at(-1), x = (e.offsetX - v.x) / v.k, y = (e.offsetY - v.y) / v.k; if (Math.hypot(x - q[0], y - q[1]) * v.k > 4) { lasso.push([x, y]); frame(); } } return; }
    const a = F.get(e.pointerId); if (!a) { if (e.pointerType === 'mouse' && !pin && !hov) { const x = e.offsetX, y = e.offsetY; hov = requestAnimationFrame(() => { hov = 0; if (cv.isConnected) probe(...geoAt(x, y)); }); } return; }
    const b = [e.offsetX, e.offsetY]; if (F.size === 1) { v = { ...v, x: v.x + b[0] - a[0], y: v.y + b[1] - a[1] }; draw(); } else { const q = [...F].find(([k]) => k !== e.pointerId)[1], d0 = Math.hypot(a[0] - q[0], a[1] - q[1]), d1 = Math.hypot(b[0] - q[0], b[1] - q[1]); if (d0 > 5) zoom(d1 / d0, (b[0] + q[0]) / 2, (b[1] + q[1]) / 2); } F.set(e.pointerId, b);
  };
  cv.onwheel = e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .0016), e.offsetX, e.offsetY); };
  minis(V.maps);
}
function minis(root) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; const t = e.target; io.unobserve(t); const L = [{ n: t.dataset.mini, c: INK[0] }], b = shape(L[0].n).box; paint(t, fit(b[2] > b[0] && b[2] - b[0] < 260 ? [b[0] - 25, b[1] - 18, b[2] + 25, b[3] + 18] : FULL, t.clientWidth, t.clientHeight, 1.08), L, true); }), { root, rootMargin: '200px' });
  $$('[data-mini]', root).forEach(c => io.observe(c));
}

/* ---------- species page ---------- */
const sizeText = s => { const [a, b] = s.s, what = { frog: 'body', lizard: 'snout to vent', turtle: 'shell' }[s.g] || 'total length'; return `${inches(a)}–${inches(b)} in (${a}–${b} cm) ${what}`; };
/** A photo with the species' range map beside it. The map opens the big map. */
const mini = (n, c = '') => drawn(n) ? `<button class="tomap ${c}" data-tomap="${esc(n)}" aria-label="${esc(plain(DB.by.get(n)))} on the big map"><canvas class="mini" data-mini="${esc(n)}"></canvas></button>` : `<span class="mini none ${c}">No published map</span>`;
const sidePics = s => `<span class="pair"><a href="${link(s.n)}" tabindex="-1" aria-hidden="true">${thumb(s)}</a>${mini(s.n)}</span>`;
const dates = (...g) => `<p class="cites">Split dates: ${Cite.refLine(Cite.treeFor(...g))}</p>`;
/** Is a species in play where the reader is looking? By the chosen place when this species lives there, and otherwise by whether the 2 ranges meet. Without a map its states decide. Null: cannot tell. */
function together(s) {
  const by = S.res?.by, here = by?.has(s.n), a = DB.ranges.get(s.n);
  return { here, test: x => { if (here && by.has(x.n)) return true; const b = DB.ranges.get(x.n), own = o => o.r.st || []; if (!b || !here && !a) { const at = here ? [stateAt()] : own(s); return own(x).length && at.length && !own(x).some(q => at.includes(q)) ? false : null; } return here ? false : D.meet(a, b); } };
}
/** Species that look the same or nearly so, split into those living alongside this one and those that do not. */
function alikes(s, only = false) {
  const T = together(s), pt = S.res, same = DB.sp.filter(x => s.x && x.g === s.g && x.x === s.x && x.n !== s.n), def = Object.entries(DB.chars[s.g].chars).filter(([, d]) => d.w && !d.soft), gen = n => n.split(' ')[0];
  const km = x => pt ? D.nearestRange(x.n, pt.lat, pt.lng)?.km ?? 1e9 : 0, twins2 = same.map(x => ({ x, t: T.test(x), same: 1, d: km(x) })).sort((a, b) => a.d - b.d || a.x.n.localeCompare(b.x.n));
  const sc = only ? [] : DB.sp.filter(x => x.g === s.g && x.n !== s.n && !same.includes(x) && (S.inv || !x.al)).map(x => { const df = def.filter(([c, d]) => { const a = K.states(d, s, c), b = K.states(d, x, c); return a && b && !a.some(q => b.includes(q)); }).sort((a, b) => b[1].w - a[1].w); return { x, df, v: df.reduce((t, [, d]) => t + d.w, 0) + (gen(x.n) === gen(s.n) ? 0 : 2.5) }; }).sort((a, b) => a.v - b.v);
  const near2 = [], far = []; for (const z of sc) { if (near2.length >= 4 && far.length >= 4) break; z.t = T.test(z.x); const L = z.t === false ? far : near2; if (L.length < 4) L.push(z); }
  const A = [...twins2.filter(z => z.t !== false), ...near2], B = [...twins2.filter(z => z.t === false), ...far]; if (!A.length && !B.length) return '';
  const say1 = (x, [c, d]) => { const f = o => K.states(d, o, c).map(q => K.label(d, q).toLowerCase()).join(' or '); return `<b>${esc(d.q.replace(/\?.*/, ''))}:</b> ${esc(f(x))} (this one: ${esc(f(s))})${Cite.proof(x.n, c).length + Cite.proof(s.n, c).length ? ` ${Cite.mark(() => Cite.body(c, null, [x.n, s.n], d.q), 1)}` : ''}`; };
  const li = ({ x, df, same: q }) => `<li>${sidePics(x)}<div><a href="${link(x.n)}">${full(x)}</a><p>${q ? '<b>Looks the same. Check by range.</b>' : df.length ? df.slice(0, 3).map(z => say1(x, z)).join('. ') + '.' : 'Compare the notes and the maps.'} ${whereText(x)} Split ${D.ageText(D.mrca([s.n, x.n]))}.</p><p class="soft">${esc(x.d)}</p></div></li>`, list = L => `<ul class="alike">${L.slice(0, 6).map(li).join('')}</ul>${L.length > 6 ? `<details><summary>${L.length - 6} more</summary><ul class="alike">${L.slice(6).map(li).join('')}</ul></details>` : ''}`;
  const at = T.here ? esc(S.loc.label) : 'its range';
  return `<div class="sec looks"><h2>Look-alikes</h2><h3>In ${at}</h3>${A.length ? list(A) : '<p>None found.</p>'}${B.length ? `<details class="away"><summary>Outside ${at} (${B.length})</summary>${list(B)}</details>` : ''}${dates(s.g)}</div>`;
}
function kin(s) {
  const T = DB.tree, under = (k, p) => { while (k >= 0 && k !== p) k = T[k][0]; return k === p; }; let p = T[DB.tip.get(s.n)]?.[0] ?? -1, sis = [];
  while (p >= 0 && !(sis = DB.sp.filter(o => o.n !== s.n && under(DB.tip.get(o.n), p))).length) p = T[p][0]; if (!sis.length) return '';
  const a = o => `<a href="${link(o.n)}">${full(o)}</a>`; return `<div class="sec"><h2>Closest relatives</h2><p>${sis.length <= 4 ? sis.map(a).join(', ') : `A group of ${sis.length} species that includes ${a(sis[0])}`}. Split ${D.ageText({ i: p, age: T[p][1], flag: T[p][2] })}.</p>${T[p][2] === 1 ? `<p class="cites">The published tree leaves out 1 of them, so it is placed by its named relatives. Tree: ${Cite.refLine(Cite.treeFor(s.g))}</p>` : dates(s.g)}${[s, ...sis.length <= 4 ? sis : []].map(o => Cite.placed(o.n)).join('')}</div>`;
}
function voice(s) {
  if (s.g !== 'frog') return ''; const call = DB.calls[s.n] || [];
  return `<div class="sec"><h2>Voice</h2><p>${esc(s.call ? s.call[0].toUpperCase() + s.call.slice(1) + '.' : 'No call is described.')}</p>${call.map(c => `<audio controls preload="none" src="${esc(c[0])}"></audio><p class="small soft">Recorded by <a href="https://www.inaturalist.org/observations/${c[3]}" target="_blank" rel="noopener">${esc(c[2])}</a>, ${D.LIC[c[1]] || esc(c[1])}${c[5] ? `. ${esc(c[5])}, where only this 1 of the 3 Pacific chorus frogs is mapped` : ''}</p>`).join('')}${call.length || s.call === 'none' ? '' : '<p class="small soft">No openly licensed recording was found. Searched December 2026.</p>'}<p style="margin-top:12px"><a class="btn" href="https://www.pwrc.usgs.gov/frogquiz/index.cfm?fuseaction=main.lookup" target="_blank" rel="noopener">${icon('play')} USGS call lookup</a></p><p class="soft small" style="margin-top:6px">USGS recordings belong to their recordists, so they play on the USGS site. It covers mostly eastern species.</p></div>`;
}
function facts(s) {
  const def = DB.chars[s.g].chars, one = (q, a, c) => { const f = () => Cite.body(c, null, [s.n], q); return `<div ${c ? Cite.card(f) : ''}><dt>${esc(q)}</dt><dd>${esc(a)}${c && Cite.proof(s.n, c).length ? ` ${Cite.mark(f, 1)}` : ''}</dd></div>`; };
  return `<dl class="facts">${one('Size', sizeText(s))}${Object.entries(s.t).filter(([c]) => def[c] && !def[c].genus && c !== 'hab' && c !== 'venom').map(([c, v]) => one(def[c].q.replace(/ \(.*\)/, ''), c === 'rows' ? v.join('/') : v.map(x => K.label(def[c], x)).join(' or '), c)).join('')}${s.t.hab ? one('Habitat', s.t.hab.map(x => def.hab.states[x]).join(', '), 'hab') : ''}</dl>`;
}
/** What sets a species apart inside its genus. */
function marks(s) {
  const def = DB.chars[s.g].chars, L = Object.keys(s.t).filter(c => def[c]?.genus), N = DB.notes.filter(n => n.sp.includes(s.n)); if (!L.length && !N.length) return '';
  const row = c => { const f = () => Cite.body(c, null, [s.n], def[c].q); return `<div ${Cite.card(f)}><dt>${esc(def[c].q)}</dt><dd>${esc(s.t[c].map(x => def[c].states[x]).join(' or '))} ${Cite.mark(f, 1)}</dd></div>`; };
  return `<div class="sec"><h2>Within <i>${esc(s.n.split(' ')[0])}</i></h2>${L.length ? `<dl class="facts">${L.map(row).join('')}</dl>` : ''}${twins([s], 1)}</div>`;
}
/** Groups no outward feature separates, with the page that says so. */
const twins = (C, min = 2) => DB.notes.filter(n => C.filter(s => n.sp.includes(s.n)).length >= min).map(n => `<p class="twin"><b>${n.sp.map(x => esc(DB.by.get(x).c)).join(', ')}:</b> ${esc(n.t)} ${Cite.mark(() => `<p class="cites">${Cite.refLine(pageOf(n.p))}</p>`, 1)}</p>`).join('');
/** Every feature in the key for these species, searchable. */
function all(L, chars) {
  const F = Object.entries(chars).filter(([c, d]) => c !== 'dist' && !d.free && L.some(s => s.t[c])).map(([c, d]) => { const m = new Map(); for (const s of L) for (const v of s.t[c] || []) if (d.states?.[v]) m.set(v, [...m.get(v) || [], s]); return { c, d, m }; }).filter(x => x.m.size);
  const text = ({ d, m }) => [d.q, d.genus || '', ...[...m].map(([v, b]) => `${d.states[v]} ${b.map(s => `${s.c} ${s.n}`).join(' ')}`)].join(' ').toLowerCase();
  const line = (c, d) => ([v, b]) => `<div><dt>${esc(d.states[v])} ${srcMark(src(c, v, b, d.states[v]), proven(c, v, b))}</dt><dd>${b.map(s => `<a href="${link(s.n)}">${brief(s)}</a>`).join(', ')}</dd></div>`;
  return `<label class="ff"><span class="soft">${F.length} features of ${L.length} species</span><input type="search" data-ff placeholder="Belly, throat, glass lizard" aria-label="Search features"></label>${F.map(x => `<details class="fx" data-t="${esc(text(x))}"><summary>${x.d.genus ? `<span><i>${esc(x.d.genus)}:</i> ${esc(x.d.q)}</span>` : esc(x.d.q)}</summary><dl>${[...x.m].map(line(x.c, x.d)).join('')}</dl></details>`).join('')}<p class="soft" data-fn hidden>No feature matches.</p>`;
}
const wireAll = () => { const q = $('[data-ff]', V.key); if (q) q.oninput = () => { const w = q.value.toLowerCase().split(' ').filter(Boolean); let n = 0; for (const d of $$('.fx', V.key)) { d.hidden = !w.every(x => d.dataset.t.includes(x)); n += !d.hidden; } $('[data-fn]', V.key).hidden = n > 0; }; };
/** Subspecies by SSAR name, with what tells each apart where a field guide says so. */
const pageOf = p => D.pageRef(DB.works, p);
function subs(s, h = 'h2') {
  if (!s.sub?.length) return ''; const K = DB.subs[s.n] || { t: {} }, short = s.n.replace(/^(\w)\w+ (\w)\w+/, '$1. $2.'), from = p => () => `<p class="cites">${Cite.refLine(pageOf(p))}</p>`;
  const said = s.sub.filter(([e]) => K.t[e]).length;
  return `<div class="sec subs"><${h}>${s.sub.length > 1 ? `${s.sub.length} subspecies` : 'Subspecies in the lower 48'}</${h}>${K.n ? `<p>${esc(K.n[0])} ${Cite.mark(from(K.n[1]), 1)}</p>` : ''}<ul>${s.sub.map(([e, c]) => `<li><b>${esc(c)}</b> (<i>${esc(short)} ${esc(e)}</i>)${K.t[e] ? `<br>${esc(K.t[e][0])} ${Cite.mark(from(K.t[e][1]), 1)}` : ''}</li>`).join('')}</ul>${s.sub.length > 1 && said < s.sub.length ? '<p class="soft small">Where no features are given, the field guides used here give none.</p>' : ''}</div>`;
}
function belly(s) {
  const u = DB.under[s.n]; if (!u) return ''; const t = s.g === 'turtle' ? 'Plastron' : 'Belly', z = zput([{ src: u.f, big: u.url, cap: `<b>${t}</b>. ${full(s)}, photo ${esc(u.by)}, ${u.lic}` }]);
  return `<figure class="under"><button class="pic" data-z="${z}:0" aria-label="Magnify: ${t.toLowerCase()}"><img src="${u.f}" alt="${t} of ${esc(s.c)}"><span class="mag">${icon('find')}</span></button><figcaption><b>${t}.</b> Photo <a href="https://www.inaturalist.org/${u.obs ? `observations/${u.obs}` : `photos/${u.id}`}" target="_blank" rel="noopener">${esc(u.by)}</a>, ${u.lic}</figcaption></figure>`;
}
const cited = (s, k) => (s.src || []).filter(x => x[2].includes(k)).map(x => `<a href="${esc(x[1])}" target="_blank" rel="noopener">${esc(x[0])}</a>`).join('; ');
function young(s) {
  const own = s.es || s.ls, src = [...new Set([cited(s, 'e'), cited(s, 'l')].filter(Boolean))].join('; ');
  return `<p>${prose(s.e, s.n.split(' ')[0])}</p><p style="margin-top:6px">${prose(s.l, s.n.split(' ')[0])}</p><p class="soft small" style="margin-top:6px">${own ? `${s.es && s.ls ? 'From' : s.ls ? 'Young from' : 'Eggs from'} ${src}.${s.es && s.ls ? '' : ' The rest is typical of the genus.'}` : `Typical of the genus ${esc(s.n.split(' ')[0])}.`}</p>`;
}
const LK = u => u.startsWith('d:') ? 'https://doi.org/' + encodeURI(u.slice(2)) : u, out = (u, t) => u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>` : t;
/* quoted descriptions: public-domain originals and open (CC0) treatments */
function quoted(s, q) {
  const kind = { o: 'The original description', e: 'An early account', n: 'The original description', m: 'A later description, from an open paper' }[q.k], g = s.n.split(' ')[0], cut = q.q.length > 760 ? q.q.lastIndexOf('. ', 700) + 1 || 700 : 0;
  const who = [q.by, q.y].filter(Boolean).map(esc).join(', '), a = esc(cut ? q.q.slice(0, cut) : q.q), b = cut ? esc(q.q.slice(cut).trim()) : '';
  return `<div class="quote"><h3>${kind}</h3><p class="paper">${who ? who + '. ' : ''}${out(q.u, `<cite>${esc(q.t)}</cite>`)}${q.j ? '. ' + esc(q.j) : ''}.${q.n ? ' ' + esc(q.n) : ''}</p><blockquote${q.lang ? ` lang="${q.lang === 'French' ? 'fr' : 'la'}"` : ''}>“${a}${cut ? `<span class="more" hidden> ${b}</span>` : ''}<span class="end">${cut ? ' …' : ''}</span>”</blockquote>${cut ? '<button class="btn sm" data-more aria-expanded="false">Read all of it</button>' : ''}<p class="soft small">${q.lic ? `Quoted from the open paper, ${q.lic}. Headings and layout simplified.` : 'mn'.includes(q.k) ? 'Quoted from the open copy at Plazi and GBIF (CC0).' : `${q.lang ? `Partly in ${q.lang}. ` : ''}${q.bad ? 'This scan was hard to read by machine and has many errors, so read the page itself.' : 'Read by machine from the scan, so check spellings and numbers against the page.'}`}</p></div>`;
}
const revised = r => `<div class="rev"><h3>${esc(r.status)}</h3><p>${prose(r.says)}</p><p class="small">${esc(r.who)}, ${r.year}. ${out(r.doi ? 'https://doi.org/' + r.doi : r.url, `<cite>${esc(r.title)}</cite>`)}. ${esc(r.journal)}${r.free ? '. Free to read' : ''}.</p></div>`;
const otherLists = s => { const L = DB.status?.names?.[s.n]; return L ? `<div class="sec" id="lists"><h2>Names in other lists</h2>${L.map(([w, t, u]) => `<p>${prose(t, s.n.split(' ')[0])} <span class="small">${out(u, esc(w))}.</span></p>`).join('')}<p class="soft small">The app follows the SSAR list, 9th edition, 2025.</p></div>` : ''; };
const article = a => `<li>${out(LK(a[4]), esc(a[0]))}<span class="small soft">${[a[1], a[2], a[3]].filter(Boolean).map(x => esc(String(x))).join(', ')}${a[5] ? ' · <b>Free to read</b>' : ''}</span></li>`;
async function literature(s, id) {
  const d = await D.need(`lit/${slug(s.n)}.json`).catch(() => ({ q: [], r: [], a: [] })), e = $('#lit'), f = $('#arts'); if (!e || route()[1] !== id) return;
  const y = +(s.a.match(/\d{4}/) || [0])[0];
  e.innerHTML = `${d.r.length ? `<div class="sec"><h2>Newer revisions</h2>${d.r.map(revised).join('')}<p class="soft small">The app keeps the SSAR name until the checklist changes.</p></div>` : ''}${otherLists(s)}<div class="sec"><h2>In the describers’ words</h2>${d.q.map(q => quoted(s, q)).join('') || `<p class="soft">${y > 1930 ? 'No open copy of the original description was found. Look for the paper in the articles below.' : 'No readable scan found yet.'}</p>`}</div>`;
  const n = 12, free = d.a.filter(a => a[5]).length; f.innerHTML = `<h2>Research articles</h2>${d.a.length ? `<p class="soft small">${d.a.length} ${d.a.length === 1 ? 'article' : 'articles'}${free === d.a.length ? ', free to read.' : `${free ? `, ${free} marked free to read. The others` : '. The links'} open the publisher’s page, which may show only the summary.`}</p><ol class="arts">${d.a.slice(0, n).map(article).join('')}</ol>${d.a.length > n ? `<button class="btn" data-arts>Show all ${d.a.length}</button>` : ''}` : '<p class="soft">No article with this name in its title was found.</p>'}<p style="margin-top:12px">${out('https://scholar.google.com/scholar?q=' + encodeURIComponent(`"${s.n}"`), 'Search Google Scholar for more')}</p>`;
  const b = $('[data-arts]', f); if (b) b.onclick = () => { $('.arts', f).insertAdjacentHTML('beforeend', d.a.slice(n).map(article).join('')); b.remove(); };
}
const lifeLoc = () => S.res && !S.loc.layer && !S.loc.poly ? { lat: S.res.lat, lng: S.res.lng, label: S.loc.label.replace(/^-?\d.*/, '') } : null;
/* ---------- conservation status ---------- */
const RK = { 1: 'critically imperiled', 2: 'imperiled', 3: 'vulnerable', 4: 'apparently secure', 5: 'secure', H: 'possibly gone', X: 'presumed gone', NR: 'unranked', NA: 'not a target for conservation', U: 'unrankable' };
const rankText = r => { const c = r.replace(/^G\w*?T(?=\d|NR|H|X|U)/, 'G').replace(/T.*/, '').replace(/\*|\?|Q|C|[BNM](?=$|,)/g, ''), m = c.match(/^[GNS](NR|NA)/) ? [c.slice(1, 3)] : [...c.replace(/[GNS]/g, '')].filter(x => RK[x]); return [...new Set(m)].map(x => RK[x]).join(' to '); };
const IU = { LC: 'Least Concern', NT: 'Near Threatened', VU: 'Vulnerable', EN: 'Endangered', CR: 'Critically Endangered', EW: 'Extinct in the Wild', EX: 'Extinct', DD: 'Data Deficient', NE: 'Not Evaluated' };
function protection(s) {
  const D1 = DB.status, x = D1?.sp[s.n] || {}, cu = S.res && DB.county.u[D.unitNear(DB.county, S.res.lat, S.res.lng)], st = cu?.[2], one = (t, big, more = '') => `<div><dt>${t}</dt><dd><b>${big}</b>${more ? `<small>${more}</small>` : ''}</dd></div>`, ext = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`;
  const plan = q => { const w = x.w || {}; return !D1?.swap[q] ? '' : q in w ? `Species of Greatest Conservation Need${w[q] ? ' (a subspecies)' : ''}, ${D1.swap[q]} plan` : `Not found in the ${D1.swap[q]} action plan list`; }, law = q => { const L = D1?.law?.[q]; return !L ? '' : `${L.sp[s.n] ? `${/^(Endangered|Threatened|Special|Sensitive|Candidate|Species|In Need)/.test(L.sp[s.n]) ? 'State ' : ''}${esc(L.sp[s.n])}` : esc(L.n || 'Not state listed')}${L.t?.[s.n] ? `, action plan Tier ${esc(L.t[s.n])}` : ''} (${ext(L.u, `${esc(L.by)}, ${esc(L.y)}`)})`; }, sr = q => x.s?.[q] ? `${esc(x.s[q].replace('*', ''))}, ${x.s[q].endsWith('*') ? 'introduced' : rankText(x.s[q])}` : 'No state rank';
  const fed = (x.f || []).map(([k, sub, desc, date, u]) => `${ext(u, esc(k))}${sub ? ` (<i>${esc(sub)}</i>)` : ''}${desc && !/^Wherever found$/.test(desc) ? `: ${esc(desc)}` : ''}${date ? `, ${esc(date.slice(-4))}` : ''}`), listed1 = (x.f || []).filter(f => /^(Endangered|Threatened)$/.test(f[0]));
  const every = Object.keys({ ...x.s, ...x.w }).sort();
  return `<div class="sec"><h2>Conservation status</h2><dl class="stat">${st && (x.s?.[st] || st in (x.w || {}) || D1?.law?.[st]?.sp[s.n] || S.res.by.has(s.n)) ? one(esc(ST[st] || st), sr(st), [law(st) || 'State legal category: source not added yet', plan(st)].filter(Boolean).join('. ')) : ''}${one('Federal (ESA)', listed1.length ? [...new Set(listed1.map(f => f[0]))].join(', ') + (listed1.every(f => f[1]) ? ' (subspecies)' : '') : x.f ? esc(x.f[0][0]) : 'Not listed', fed.join('<br>'))}${one('IUCN Red List', x.i ? `${IU[x.i] || ''} (${esc(x.i)})` : 'No category found', ext(`https://www.iucnredlist.org/search?query=${encodeURIComponent(s.n)}&searchType=species`, 'Red List page'))}${one('Global rank', x.g ? `${esc(x.g)}, ${rankText(x.g)}` : 'Unranked', [x.gy ? `Reviewed ${x.gy}` : '', x.nr ? `United States ${esc(x.nr)}` : ''].filter(Boolean).join('. '))}</dl>${every.length ? `<details><summary>All states (${every.length})</summary><ul class="ref states">${every.map(q => `<li><b>${esc(ST[q] || q)}</b> ${[law(q), sr(q), plan(q)].filter(Boolean).join('. ')}</li>`).join('')}</ul></details>` : ''}<p class="cites">Ranks and IUCN category: ${ext('https://explorer.natureserve.org' + (x.u || ''), 'NatureServe Explorer')}, CC BY 4.0${x.as ? `, as <i>${esc(x.as)}</i>` : ''}. Federal: ${ext('https://ecos.fws.gov/ecp/', 'USFWS ECOS')}. Action plans: ${ext('https://doi.org/10.5066/P9OLCQR1', 'USGS SGCN database')}. ${D1 ? `Read ${esc(D1.date)}.` : ''}</p></div>`;
}
/* ---------- when it is seen: reports by month, life stage and state ---------- */
const LAT = { ME: 45, VT: 44, NH: 43.7, WA: 47.4, MT: 47, ND: 47.5, MN: 46, MI: 44.3, WI: 44.5, OR: 44, ID: 44.4, SD: 44.4, WY: 43, NY: 43, MA: 42.3, CT: 41.6, RI: 41.6, IA: 42, NE: 41.5, PA: 41, OH: 40.3, IN: 40, IL: 40, NJ: 40, UT: 39.3, NV: 39.3, CO: 39, KS: 38.5, MO: 38.4, WV: 38.6, MD: 39, DE: 39, DC: 38.9, VA: 37.5, KY: 37.5, CA: 37, TN: 35.8, NC: 35.5, OK: 35.5, AR: 34.8, NM: 34.4, AZ: 34.3, SC: 33.9, GA: 32.7, AL: 32.8, MS: 32.7, LA: 31, TX: 31.5, FL: 28.5 };
const STAGES = s => [['adult', 'Adults and unmarked reports'], ['larva', s.g === 'frog' ? 'Tadpoles' : 'Larvae'], ['egg', 'Eggs'], ['sound', 'Calls recorded']], HUE = ['a', 'b', 'c'];
const placeName = k => k === 'US' ? 'All states' : ST[k] || k;
/** Opening choice: the searched state, then the states farthest north and south with 100 reports or more. */
function startPlaces(s) {
  const P = F.places(s.n), by = P.sort((a, b) => LAT[b] - LAT[a]), many = by.filter(k => F.year(s.n, k).n >= 100), E = many.length > 1 ? many : by, here = S.res && stateAt();
  const L = [...new Set([P.includes(here) ? here : null, E[0], E.at(-1)].filter(Boolean))];
  return L.length ? L : F.year(s.n, 'US') ? ['US'] : [];
}
function graph(s, [stage, title], on) {
  const L = on.map((k, i) => k && { k, i, y: F.year(s.n, k, stage) }).filter(x => x?.y); if (!L.length) return '';
  const X = i => 8 + i * 29, Y = v => 92 - v * 80, line = y => y.r.map((v, j) => `${j ? 'L' : 'M'}${X(j)} ${Y(v).toFixed(1)}`).join('');
  return `<figure class="gr" data-stage="${stage}"><figcaption>${title}</figcaption><svg viewBox="0 0 336 116" role="img" aria-label="${title}: ${L.map(({ k, y }) => `${placeName(k)} highest in ${F.MONTHS[y.r.indexOf(1)]}`).join(', ')}"><path class="ax" d="M8 12H327M8 52H327"/><path class="ba" d="M8 92H327"/>${F.MONTHS.map((m, i) => `<text x="${X(i)}" y="109">${m[0]}</text>`).join('')}<path class="cur" d="M0 8V92" hidden/>${L.map(({ i, y }) => `<path class="l ${HUE[i]}" d="${line(y)}"/>`).join('')}${L.map(({ i, y }) => `<circle class="${HUE[i]}" cx="${X(y.r.indexOf(1))}" cy="${Y(1)}" r="4.500"/>`).join('')}</svg></figure>`;
}
function graphs(s, on) {
  const all = [...F.places(s.n).sort((a, b) => LAT[b] - LAT[a]), ...(F.year(s.n, 'US') ? ['US'] : [])], drawn1 = STAGES(s).map(g => [g, graph(s, g, on)]).filter(x => x[1]), used = on.map((k, i) => k && [k, i]).filter(Boolean);
  const miss = STAGES(s).slice(1).filter(([k]) => (k !== 'sound' || s.g === 'frog') && (k !== 'larva' || ['frog', 'salamander'].includes(s.g)) && !drawn1.some(([g]) => g[0] === k)).map(x => x[1].toLowerCase()), even = used.some(([k]) => drawn1.some(([g]) => F.year(s.n, k, g[0])?.even));
  const rows = drawn1.flatMap(([[g, t]]) => used.map(([k]) => { const y = F.year(s.n, k, g); return y ? `<tr><th>${t}, ${esc(placeName(k))}</th>${y.c.map(v => `<td>${v}</td>`).join('')}</tr>` : ''; })).join('');
  const inat = out('https://www.inaturalist.org/observations?quality_grade=research&taxon_name=' + encodeURIComponent(s.n), 'iNaturalist observations');
  return `<div class="key3">${used.map(([k, i]) => `<span><i class="${HUE[i]}"></i>${esc(placeName(k))}</span>`).join('')}</div><div class="grs">${drawn1.map(x => x[1]).join('')}</div><p class="tip3" role="status">Tap a graph to read a month.</p>
<details><summary>Choose states (up to 3)</summary><div class="chips">${all.map(k => `<button class="chip" data-gst="${k}" aria-pressed="${on.includes(k)}">${esc(placeName(k))}</button>`).join('')}</div></details>
<details><summary>Show the numbers</summary><div class="wide3"><table class="need"><tr><th></th>${F.MONTHS.map(m => `<th>${m.slice(0, 3)}</th>`).join('')}</tr>${rows}</table></div></details>
<p class="soft small">Each line is a share of its own best month, so heights cannot be compared between places. Counts are research-grade ${inat}, divided by all iNaturalist observations in that state and month, after ${out('https://doi.org/10.1890/07-2153.1', 'Phillips and others 2009')}. They show when people report it, which is close to, but not the same as, the chance of finding it.${even ? ' Lines with under 200 reports are smoothed over 3 months.' : ''}${miss.length ? ` Too few dated reports for ${miss.join(' or ')}.` : ''}</p>`;
}
function seenWhen(s) {
  const on = startPlaces(s);
  return `<div class="sec" id="when"><h2>When it is seen</h2>${on.length ? `<div data-when="${esc(s.n)}" data-on="${on.join(',')}">${graphs(s, on)}</div>` : '<p class="soft">Fewer than 30 dated public reports, too few to draw.</p>'}</div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-gst]'); if (!b) return;
  const w = b.closest('[data-when]'), on = w.dataset.on.split(','), k = b.dataset.gst, i = on.indexOf(k);
  if (i >= 0) { if (on.filter(Boolean).length < 2) return; on[i] = ''; } else { const f = [0, 1, 2].find(j => !on[j]); if (f == null) return say('Turn off 1 state first'); on[f] = k; }
  w.dataset.on = on.join(','); w.innerHTML = graphs(DB.by.get(w.dataset.when), on); const d = $(`[data-gst="${k}"]`, w); d.closest('details').open = true; d.focus();
});
for (const ev of ['pointermove', 'pointerdown']) document.addEventListener(ev, e => {
  const g = e.target.closest?.('.gr'); if (!g) return;
  const w = g.closest('[data-when]'), r = $('svg', g).getBoundingClientRect(), m = Math.max(0, Math.min(11, Math.round(((e.clientX - r.left) / r.width * 336 - 8) / 29))), n = w.dataset.when;
  $$('.cur', w).forEach(c => { const me = c.closest('.gr') === g; c.toggleAttribute('hidden', !me); if (me) c.setAttribute('d', `M${8 + m * 29} 8V92`); });
  const vals = w.dataset.on.split(',').filter(Boolean).map(k => [k, F.year(n, k, g.dataset.stage)]).filter(x => x[1]);
  $('.tip3', w).innerHTML = `<b>${F.MONTHS[m]}</b>, ${esc($('figcaption', g).textContent.toLowerCase())}: ${vals.map(([k, y]) => `${esc(placeName(k))} ${Math.round(y.r[m] * 100)}% of its best month (${y.c[m].toLocaleString('en-US')} ${y.c[m] === 1 ? 'report' : 'reports'})`).join('; ')}`;
});
function habSec(s) {
  const h = DB.hab.sp[s.n]; if (!h?.a) return '';
  return `<div class="sec"><h2>Core habitat</h2><p>${habitat(s)}.</p>${h.g ? `<details><summary>${h.g.length} land cover ${h.g.length === 1 ? 'type' : 'types'} in its USGS habitat map</summary><p>${h.g.map(i => esc(DB.hab.types[i])).join('. ')}.</p></details>` : ''}<p class="soft small">${h.s ? out(h.s[1], esc(h.s[0])) : out('https://explorer.natureserve.org' + h.u, 'NatureServe Explorer account')}, in our words${h.g ? `. Land cover: ${out('https://doi.org/' + h.d, 'USGS Gap Analysis Project habitat map')}, 30 m, from 2001 land cover, so small pools, seeps and burrows are missed` : ''}.</p></div>`;
}
async function species(id) {
  const n = id.replace('_', ' '), s = DB.by.get(n), back = `<button class="btn" data-back>${icon('back')} Back</button>`; if (!s) { V.sp.innerHTML = `<div class="bar">${back}</div>${nothing('show')}`; return; }
  const P = DB.photos.p[n] || {}, kinds = [['a', 'Adults'], ['j', 'Young'], ['l', s.g === 'frog' ? 'Tadpoles' : 'Larvae'], ['e', 'Eggs']].filter(([k]) => P[k]?.length), has = drawn(n);
  V.sp.innerHTML = `<div class="bar">${back}<button class="btn" data-pick="${esc(n)}" aria-pressed="${S.sel.has(n)}">${S.sel.has(n) ? 'Picked' : 'Pick'}</button></div><div class="body"><div id="slides">${show(s, 24, kinds[0]?.[0] || 'a')}</div><div class="pad">${kinds.length > 1 ? `<div class="kinds">${kinds.map(([k, t], i) => `<button class="chip" data-kind="${k}" aria-pressed="${!i}">${t} (${P[k].length})</button>`).join('')}</div>` : ''}
<div class="names"><h1>${esc(s.c)}${s.al ? INV : ''}</h1><p class="sci">(${esc(s.n)})</p><p class="soft">${esc(s.a)}. ${esc(s.f)}${s.t.venom ? '. <b>Venomous</b>' : ''}</p></div><p class="lead">${prose(s.d, s.n.split(' ')[0])}</p>${S.res ? `<p class="flag"><b>${esc(S.loc.label)}:</b> ${whereText(s)}</p>` : ''}<div id="lifehere">${Life.form(n, lifeLoc(), icon)}</div>
<div class="duo"><div><div class="sec"><h2>How to identify it</h2>${belly(s)}${marks(s)}${facts(s)}<p class="soft small" style="margin-top:12px">${cited(s, 'd') ? `Summary at the top from ${cited(s, 'd')}. The table was compiled for this app. Use it as a guide.` : 'Compiled for this app. Use it as a guide.'}</p></div>${subs(s)}</div>
<div><div class="sec"><h2>Range</h2>${has ? mini(n, 'wide') : ''}<p class="soft small" style="margin-top:8px">${srcText(s)}</p></div>${seenWhen(s)}${habSec(s)}${protection(s)}${voice(s)}<div class="sec"><h2>${s.g === 'frog' ? 'Eggs and tadpoles' : s.g === 'salamander' ? 'Eggs and larvae' : 'Eggs and young'}</h2>${young(s)}</div>${kin(s)}</div></div>
${alikes(s)}
<div id="lit" class="txt"></div><div class="sec txt" id="bg"></div><div class="sec"><h2>Name and sources</h2><p>Named by ${esc(s.a)}. Names follow the SSAR checklist. Accounts: ${Cite.accounts(s)}.</p>${s.ref?.length ? `<ul class="ref">${s.ref.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div><div class="sec txt" id="arts"></div></div></div>`;
  literature(s, id); V.sp.scrollTop = 0; if (has) base().then(() => minis(V.sp));
  Life.resume($('#lifehere'), n);
  const w = (await D.need('background.json').catch(() => ({})))[n], e = $('#bg'); if (!w || !e || route()[1] !== id) return;
  const ns = 'https://explorer.natureserve.org' + w.u, P4 = [['desc', 'Diagnosis'], ['hab', 'Habitat'], ['rep', 'Breeding'], ['phe', 'Season'], ['eco', 'Ecology'], ['tax', 'Taxonomy']].filter(([k]) => w[k]);
  e.innerHTML = `<h2>Natural history</h2>${w.hs ? `<details open><summary>Habitat</summary><p>${prose(w.hs[0], n.split(' ')[0])}</p><p class="soft small">${out(w.hs[2], esc(w.hs[1]))}</p></details>` : ''}${w.as ? `<p class="soft small">NatureServe keeps this species under <i>${esc(w.as)}</i>.</p>` : ''}${P4.map(([k, t], i) => `<details ${i < 2 ? 'open' : ''}><summary>${t}</summary><p>${esc(w[k])}</p></details>`).join('')}${w.ref ? `<details><summary>Papers cited above (${w.ref.length})</summary><ul class="ref">${w.ref.map(x => `<li>${esc(x)} <a href="https://scholar.google.com/scholar?q=${encodeURIComponent(x.replace(/^.*?\b(1[89]|20)\d\d[a-z]?\. /, '').slice(0, 150))}" target="_blank" rel="noopener">Find it</a></li>`).join('')}</ul></details>` : ''}${w.u ? `<p class="soft small">${P4.length && w.hs ? 'The rest is from' : 'From'} <a href="${esc(ns)}" target="_blank" rel="noopener">NatureServe Explorer</a>${w.by ? ` (${esc(w.by)})` : ''}, CC BY 4.0. Long passages are shortened.</p>` : ''}`;
}
document.addEventListener('input', e => { const f = e.target.closest('[data-life]'); if (f) Life.draft(f); });
document.addEventListener('submit', e => { const f = e.target.closest('[data-life]'); if (!f) return; e.preventDefault(); const q = Object.fromEntries(new FormData(f)), n = f.dataset.life; Life.done(); Life.add({ n, w: q.w.trim(), ...Life.coords(q.w), d: q.d, who: q.who.trim(), note: q.note.trim() }); $('#lifehere').innerHTML = Life.form(n, lifeLoc(), icon); say('Added to your life list'); $('#lifehere summary').focus(); });
document.addEventListener('click', e => {
  const u = e.target.closest('#lifehere [data-unlife]'); if (u) { Life.remove(u.dataset.unlife); $('#lifehere').innerHTML = Life.form(route()[1].replace('_', ' '), lifeLoc(), icon); }
  const tm = e.target.closest('[data-tomap]'); if (tm) { const n = tm.dataset.tomap, h = local().some(s => s.n === n); S.maps = { scope: h ? 'all' : 'us', g: 'all', on: new Set([n]), one: n }; V.maps.scrollTop = 0; if (route()[0] === 'maps') maps(); else location.hash = 'maps'; return; }
  const k = e.target.closest('[data-kind]'); if (k) { $('#slides').innerHTML = show(DB.by.get(route()[1].replace('_', ' ')), 24, k.dataset.kind); $$('[data-kind]', V.sp).forEach(b => b.setAttribute('aria-pressed', b === k)); }
  const m = e.target.closest('[data-more]'); if (m) { const q = m.parentNode, on = m.getAttribute('aria-expanded') === 'false'; $('.more', q).hidden = !on; $('.end', q).hidden = on; m.setAttribute('aria-expanded', on); m.textContent = on ? 'Show less' : 'Read all of it'; }
  if (e.target.closest('[data-back]')) { if (history.length > 1) history.back(); else location.hash = 'here'; }
});

function about() {
  const n = Object.values(DB.photos.p).reduce((t, p) => t + Object.values(p).reduce((a, b) => a + b.length, 0), 0);
  V.about.innerHTML = `<div class="bar"><button class="btn" data-back>${icon('back')} Back</button></div><div class="body pad txt"><div class="sec"><h1>Sources and limits</h1><p>Herpidex is a free, non-commercial field aid that narrows down what an animal can be.</p></div>
<div class="sec"><h2>How the lists are made</h2><p><b>Range maps</b> are published maps, redrawn on a grid of about 3 miles. Many USGS maps date from 2001 to 2013, so expect some gaps at the edges. Museum specimens and repeated observations within 15 miles fill those in. They are never drawn as a range.</p><p><b>Short facts</b> on each species are its core habitat, place in the range, nearest public record and how much it is reported this month. Tap the i for the sources. Protected species are shown by county.</p><p><b>Introduced species</b> carry a pink mark. They are listed in counties where the USGS calls them established, or where they were found in at least 3 different years with 5 or more records. Those records are USGS reports, museum specimens and observations in GBIF, which include research-grade iNaturalist records.</p><p><b>Recently split species</b> are listed near their own records. Elsewhere on the older map they are marked “Possible”.</p><p><b>Characters</b> were checked against books, papers and species accounts, not specimens. Source opens what supports each one. “No source found” means the search of December 2026 turned up nothing, so treat it as unconfirmed.</p><p><b>Dates</b> come from published trees and carry wide error. Dashed joints have no date.</p><p><b>PARCAs</b> shown are only those cleared for public release.</p></div>
<div class="sec"><h2>Data credits</h2><ul class="ref"><li>Public and protected land: U.S. Geological Survey, Gap Analysis Project, 2024, Protected Areas Database of the United States (PAD-US) 4.1, <a href="https://doi.org/10.5066/P96WBCHS" target="_blank" rel="noopener">doi:10.5066/P96WBCHS</a>. Ranger districts and land ownership: USDA Forest Service, 2025</li><li>Names: SSAR, Scientific and Standard English Names of Amphibians and Reptiles of North America North of Mexico</li><li>${[...new Set(DB.sp.flatMap(s => s.r.k === 'map' ? [s.r.s] : []))].map(x => 'Ranges: ' + esc(x)).join('</li><li>')}</li><li>Specimens: tables in Pyron and Beamer 2022 and 2023; specimens cited in papers and type specimens, through GBIF</li><li>Introduced species: USGS Nonindigenous Aquatic Species database, and GBIF</li><li>Museum specimens: collections that share their records through GBIF</li><li>Nearest records and monthly reports: GBIF and iNaturalist. Habitat maps: USGS Gap Analysis Project, 30 m</li><li>Features of look-alikes: ${Object.values(DB.works).map(w => esc(w[0] || w[1])).join("; ")}</li><li>State records: NatureServe Explorer</li><li>Eggs and larvae: USGS guides by Gregoire (2005) and by Parmelee, Knutson and Lyon (2002)</li><li>Species descriptions: open papers and Plazi treatments, linked on each species page</li><li>Quoted descriptions: public-domain books and journals scanned by the Internet Archive, and Plazi treatments through GBIF (CC0)</li><li>Research articles: the public links in the Amphibian and Reptile Conservancy document library, Crossref and Europe PMC</li><li>Trees: Portik, Streicher and Wiens 2023, doi 10.1016/j.ympev.2023.107907; Stewart and Wiens 2025; Title and others 2024; Thomson, Spinks and Shaffer 2021; TimeTree</li><li>Ecoregions: US EPA. Watersheds: USGS Watershed Boundary Dataset. Counties and places: US Census Bureau. Rivers: Natural Earth</li><li>PARCAs: Amphibian and Reptile Conservancy</li><li>Geology: Macrostrat, CC BY 4.0</li><li>Photos and calls: iNaturalist observers, each credited on the picture, under the Creative Commons license shown</li><li>Silhouettes: PhyloPic. <i>Desmognathus ochrophaeus</i> by Graham Montgomery and <i>Alligator mississippiensis</i> by Edwin Price, CC BY 4.0; <i>Desmognathus fuscus</i> (logo) by Beth Reinke, <i>Hyla versicolor</i> by Will Booker, <i>Terrapene carolina</i> by Andy Wilson, <i>Crotaphytus collaris</i> and <i>Dermophis mexicanus</i> by Jose Carlos Arenas-Monroy, <i>Crotalus viridis</i> by Blair Perry, CC0</li><li>Status, habitat, breeding and diagnoses: NatureServe Explorer, CC BY 4.0. Federal listings: USFWS ECOS. State action plans: USGS Species of Greatest Conservation Need database</li><li>Family characters: AmphibiaWeb, CC BY-NC 4.0</li><li>Characters and habitat, by printed page: Powell, Conant and Collins 2016 and Stebbins and McGinnis 2018, Peterson Field Guides; Petranka 1998; Altig and McDiarmid 2015; SSAR Catalogue of American Amphibians and Reptiles; Missouri Department of Conservation; works in the Biodiversity Heritage Library</li><li>State legal categories: each state’s own list or rule, linked on the species page</li><li>Names in other lists: Amphibian Species of the World, AmphibiaWeb, and the Reptile Database through GBIF and Catalogue of Life</li><li>Basemaps: USGS The National Map; OpenStreetMap contributors. Address and landmark search: OpenStreetMap Nominatim</li></ul><p>${DB.sp.length} species, ${n.toLocaleString('en-US')} photos.</p></div>
<div class="sec"><h2>In the field</h2><p>Leave rocks and logs as you found them, clean boots and nets between sites, and keep exact spots of rare species to yourself.</p></div></div>`;
}

/* ---------- shell ---------- */
function route() { const [a, b] = location.hash.slice(1).split('/'); return [V[a] ? a : 'here', decodeURIComponent(b || '')]; }
const TABS = [['here', 'Species'], ['key', 'Key'], ['tree', 'Tree'], ['maps', 'Maps'], ['place', 'Place']]; let tab = 'here';
function tabs() { const n = S.sel.size; $('#tabs').innerHTML = TABS.map(([k, t]) => `<a href="#${k}" ${tab === k ? 'aria-current="page"' : ''}>${icon(k)}${t}${k === 'key' && n ? `<b aria-label="${n} picked">${n}</b>` : ''}</a>`).join(''); }
const life = () => Life.page(V.life, { icon, link, say, backup: Backup.card(), kept: Backup.on() ? 'Saved on this device and in your backup.' : undefined, back: `<button class="btn" data-back>${icon('back')} Back</button>` });
function render() {
  Cite.clearCards(); AU.pause(); auOff();
  const [r, id] = route(); if (TABS.some(t => t[0] === r)) tab = r; for (const k in V) V[k].hidden = k !== r;
  if (r === 'here') { if (!V.here.innerHTML) here(); } else ({ key, tree, maps, place, sp: () => species(id), life, about })[r](); bar();
}
let seen = ''; // closing the photo viewer restores the same address: do not redraw then
addEventListener('hashchange', () => { if (location.hash !== seen) { seen = location.hash; render(); } });
// The keyboard changes only the height. Rebuilding the page then would empty the box being typed in.
let rz, wide = innerWidth; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { const r = route()[0], same = innerWidth === wide; wide = innerWidth; if (same) { if (r === 'maps') S.redraw?.(); } else if (r === 'tree' || r === 'maps') render(); }, 200); });
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => { if (['maps', 'sp'].includes(route()[0])) render(); });
V.here.innerHTML = `<div id="boot"><div>${animal('salamander')}<p>Unrolling the maps…</p></div></div>`; tabs();
Promise.all([D.load(), Pics.load()]).then(Life.restore).then(() => {
  V.here.innerHTML = ''; if (S.loc?.layer === 'huc8') S.loc = null; if (S.loc) locate(S.loc, false); seen = location.hash; render(); window.HX = { S, DB, D, K, Cite, Life, Pics, Notes, Backup, locate }; Notes.mount({ icon, say, species: working, group: GN, title: () => { const [r, id] = route(); return r === 'sp' ? plain(DB.by.get(id.replace('_', ' ')) || { c: 'Species', n: id }) : ({ here: 'Species list', key: 'Key', tree: 'Tree', maps: 'Maps', place: 'Place', life: 'Life list', about: 'Sources' })[r] + (S.loc ? `, ${S.loc.label}` : ''); } });
  Backup.mount({ say, done: r => { // a first sign-in brings back the picks, and the place when this phone has none
    if (r.first) { const had = S.sel.size; S.sel = new Set(r.sel); if (S.sel.size !== had) { store.set('sel', r.sel); Object.assign(S.key, { ans: [], skip: [], g: null }); } if (!S.loc && r.loc) locate(r.loc, false); else if (S.sel.size !== had) { V.here.innerHTML = ''; render(); } }
    if (route()[0] === 'life') life(); bar(); } });
  if (window.Capacitor?.isNativePlatform?.()) import('@capacitor/app').then(({ App }) => App.addListener('backButton', ({ canGoBack }) => { if (canGoBack) history.back(); else App.exitApp(); }));
}).catch(e => { V.here.innerHTML = `<div id="boot"><div><h2>The maps did not load</h2><p>${esc(e.message)}. Close Herpidex and open it again.</p></div></div>`; });
