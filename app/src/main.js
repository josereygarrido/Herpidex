import './style.css';
import * as D from './data.js';
import * as K from './key.js';
import * as G from './geo.js';
import { animal, edge, rock, icon, diagram } from './art.js';

const { DB } = D, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const V = Object.fromEntries(['here', 'key', 'tree', 'maps', 'sp', 'about'].map(k => [k, $('#v-' + k)]));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), slug = n => n.replace(' ', '_');
const store = {
  get: k => { try { return JSON.parse(localStorage.getItem('hx.' + k)); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem('hx.' + k, JSON.stringify(v)); } catch { /* storage full or blocked: the app still works */ } },
};
const GR = ['salamander', 'frog', 'turtle', 'crocodilian', 'lizard', 'snake'];
const GN = { salamander: 'Salamanders', frog: 'Frogs and toads', turtle: 'Turtles', crocodilian: 'Crocodilians', lizard: 'Lizards', snake: 'Snakes' };
const ST = { AL: 'Alabama', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming' };
const S = { loc: store.get('loc'), res: null, sel: new Set(store.get('sel') || []), aq: store.get('aq') ?? true, poss: store.get('poss') ?? true, grp: 'all', use: 'picks', key: { mode: 'step', g: null, ans: [], skip: [] }, maps: { scope: 'all', g: 'all', on: new Set() } };

const title = s => /[a-z]/.test(s) ? s : s.toLowerCase().replace(/(^|[\s/(-])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(And|Of|The)\b/g, m => m.toLowerCase());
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
function locate(loc, go = true) {
  S.loc = loc; store.set('loc', loc);
  if (loc.layer) {
    const L = DB[loc.layer], hit = loc.f === 'i' ? u => u === loc.v : loc.f === 'pre' ? u => L.u[u][0].startsWith(loc.v) : u => L.u[u][loc.f] === loc.v;
    const a = D.scanArea(L, hit); S.res = { area: a, lat: a.lat, lng: a.lng, list: D.speciesInMask(a.mask) };
  } else S.res = { lat: loc.lat, lng: loc.lng, list: D.speciesAt(loc.lat, loc.lng) };
  S.res.by = new Map(S.res.list.map(x => [x.n, x])); S.res.parca = D.parcaAt(S.res.lat, S.res.lng);
  Object.assign(S.key, { ans: [], skip: [], g: null }); S.grp = 'all'; S.maps = { scope: 'all', g: 'all', on: new Set() };
  here(); if (go) V.here.scrollTop = 0;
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
  ...DB.huc8.u.map((u, i) => ({ t: `${u[1]} watershed`, s: `HUC ${u[0]}`, w: .8, loc: { layer: 'huc8', f: 'i', v: i, label: `${u[1]} watershed` } })),
  ...DB.sp.flatMap(s => [s.c, s.n].map(k => ({ t: plain(s), s: 'Species', w: .6, sp: s.n, k: k.toLowerCase() }))),
].map(x => ({ ...x, k: x.k || x.t.toLowerCase() }));
function search(q) {
  q = q.trim().toLowerCase(); if (q.length < 2) return [];
  const c = q.match(/^(-?\d{1,2}(?:\.\d+)?)\s*°?\s*n?[,\s]+(-?\d{2,3}(?:\.\d+)?)\s*°?\s*w?$/);
  if (c) { const lat = +c[1], lng = -Math.abs(+c[2]); return [{ t: `${lat}, ${lng}`, s: D.unitNear(DB.county, lat, lng) < 0 ? 'Outside the lower 48' : 'Coordinates', loc: { lat, lng, label: `${lat.toFixed(4)}, ${lng.toFixed(4)}` } }]; }
  if (/^\d{2,8}$/.test(q) && q.length % 2 === 0) { const h = DB.huc8.u.filter(u => u[0].startsWith(q)); if (h.length) { const t = q.length === 8 ? `${h[0][1]} watershed` : `Watershed unit HUC ${q}`; return [{ t, s: `${h.length} sub-basin${h.length > 1 ? 's' : ''}`, loc: { layer: 'huc8', f: 'pre', v: q, label: t } }]; } }
  const st = Object.entries(ST).find(([, v]) => q.endsWith(', ' + v.toLowerCase())); if (st) q = q.slice(0, -st[1].length) + st[0].toLowerCase();
  const out = [], words = q.split(/[\s,]+/).filter(Boolean); if (!words.length) return []; for (const x of index()) { const i = x.k.indexOf(q); if (i < 0) { if (words.length > 1 && x.w < .6 && x.k.startsWith(words[0]) && words.every(w => x.k.split(/[\s,]+/).some(v => v.startsWith(w)))) out.push([3 + x.w + x.k.length * .012, x]); continue; } out.push([(i === 0 ? 0 : /[\s(]/.test(x.k[i - 1]) ? 2 : 5) + x.w + (x.k.length - q.length) * .012, x]); }
  const seen = new Set(); return out.sort((a, b) => a[0] - b[0]).map(x => x[1]).filter(x => !x.sp || !seen.has(x.sp) && seen.add(x.sp)).slice(0, 12);
}
const finder = () => `<div class="find"><div class="pad"><div class="brand"><strong>Herpidex</strong><a href="#about">Sources and limits</a></div><div class="box"><label for="q">${icon('find')}<span class="vh">Search for a place, ecoregion, watershed or species</span><input id="q" type="search" placeholder="City, county, state, watershed…" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="hits" aria-autocomplete="list" enterkeyhint="search"></label><button class="btn" id="gps" aria-label="Use my location">${icon('gps')}</button></div></div><ul class="hits" id="hits" role="listbox" aria-label="Matches" hidden></ul><p class="pad small" id="msg" role="status"></p></div>`;
function wireFinder() {
  const q = $('#q'), h = $('#hits'); let L = [], at = -1;
  const mark = i => { at = i; $$('li', h).forEach((e, k) => { e.setAttribute('aria-selected', k === i); if (k === i) e.scrollIntoView({ block: 'nearest' }); }); if (i >= 0) q.setAttribute('aria-activedescendant', 'hit' + i); else q.removeAttribute('aria-activedescendant'); };
  const open = on => { h.hidden = !on; q.setAttribute('aria-expanded', on); };
  const show = () => { L = search(q.value); open(q.value.trim().length > 1); h.innerHTML = L.length ? L.map((x, i) => `<li id="hit${i}" role="option" aria-selected="false" data-i="${i}"><span>${esc(x.t)}</span><small>${esc(x.s)}</small></li>`).join('') : '<li>Nothing by that name. Try a county or the nearest town.</li>'; mark(L.length ? 0 : -1); };
  const take = i => { const x = L[i]; if (!x) return; open(false); q.blur(); if (x.sp) location.hash = link(x.sp); else if (x.s === 'Outside the lower 48') tell('Those coordinates are outside the lower 48 states.'); else locate(x.loc); };
  q.oninput = show; q.onfocus = () => q.value && show(); q.onblur = () => open(false);
  q.onkeydown = e => { if (e.key === 'ArrowDown') { e.preventDefault(); mark(Math.min(at + 1, L.length - 1)); } else if (e.key === 'ArrowUp') { e.preventDefault(); mark(Math.max(at - 1, 0)); } else if (e.key === 'Enter') { e.preventDefault(); take(at); } else if (e.key === 'Escape') open(false); };
  h.onpointerdown = e => e.preventDefault(); h.onclick = e => take(+e.target.closest('li')?.dataset.i); $('#gps').onclick = gps;
}

/* ---------- geology ---------- */
const HEX = /^#[0-9a-f]{6}$/i;
const cleanLith = s => (s || '').replace(/(Major|Minor|Incidental|Indeterminate[^:]*):/g, '').replace(/[{}]/g, '').replace(/,(?=\S)/g, ', ').replace(/;\s*$/, '').trim();
const yrs = m => { const f = x => x >= 100 ? Math.round(x) : x >= 1 ? +(+x).toFixed(1) : null, a = +m.t_age, b = +m.b_age; return b < 1 ? `${Math.round(b * 1000)} thousand years old or younger` : a < .02 ? `up to ${f(b)} million years old` : `${f(b)} to ${f(a) ?? 'under 1'} million years old`; };
async function rocks(lat, lng) {
  const key = `geo.${lat.toFixed(3)},${lng.toFixed(3)}`, old = store.get(key); if (old) return old;
  const r = await fetch(`https://macrostrat.org/api/v2/geologic_units/map?lat=${lat.toFixed(4)}&lng=${lng.toFixed(4)}`, { signal: AbortSignal.timeout(12000) });
  const a = (await r.json()).success.data.filter(x => x.name), fine = a.filter(x => ![7, 154].includes(+x.source_id)), use = fine.length ? fine : a;
  const loose = use.filter(x => +x.b_age <= 2.7).sort((x, y) => x.b_age - y.b_age)[0], bed = use.find(x => +x.t_age > 2.5) || a.find(x => +x.t_age > 2.5);
  const g = [loose, bed].filter(Boolean).map(x => ({ name: x.name, lith: cleanLith(x.lith), age: x.best_int_name && x.best_int_name !== 'None' ? x.best_int_name : x.b_int_name, t_age: x.t_age, b_age: x.b_age, color: HEX.test(x.color) ? x.color : '#b9a37c' }));
  if (g.length) store.set(key, g); return g;
}
async function geology() {
  const el = $('#geo'), { lat, lng } = S.res, g = await rocks(lat, lng).catch(() => null); if (!el.isConnected || S.res.lat !== lat) return;
  if (!g?.length) { el.innerHTML = `<div class="rockb"><div class="pad"><h3>Rock underfoot</h3><p>${g ? 'No geologic map covers this exact point.' : 'The rock map needs a connection. It loads again when you have signal.'}</p></div></div>`; return; }
  $('.cut').style.setProperty('--rock', g[0].color);
  el.innerHTML = g.map((x, i) => {
    const l = [1, 3, 5].reduce((s, k, j) => s + parseInt(x.color.slice(k, k + 2), 16) * [.299, .587, .114][j], 0);
    return `<div class="rockb" style='--rock:${x.color};--on-rock:${l > 125 ? '#14231c' : '#fff'};--rock2:${g[i + 1]?.color || 'var(--bg)'};background-image:${rock(x.lith + ' ' + x.name)}'><div class="pad"><h3>${i ? 'Bedrock below' : +x.b_age <= 2.7 ? 'At the surface' : 'Bedrock'}</h3><p><b>${esc(title(x.name))}</b><br>${esc(x.age)}, ${yrs(x)}</p>${x.lith ? `<p class="lith">${esc(x.lith)}</p>` : ''}${i === g.length - 1 ? '<p class="cite">Geology: Macrostrat, CC BY 4.0</p>' : ''}</div>${edge(11 + i * 5, 12)}</div>`;
  }).join('');
}

/* ---------- tab 1 ---------- */
const local = () => S.res ? S.res.list.map(x => ({ ...DB.by.get(x.n), st: x.st, share: x.share })).filter(s => s.n && (S.aq || !s.aq) && (S.poss || s.st !== 1)).sort((a, b) => GR.indexOf(a.g) - GR.indexOf(b.g) || a.n.localeCompare(b.n)) : [];
const pickBtn = s => `<button class="pick" data-pick="${esc(s.n)}" aria-pressed="${S.sel.has(s.n)}" aria-label="Pick ${esc(s.c)}"><span>${icon('check')}</span></button>`;
const status = s => s.st === 1 ? 'Possible. Its map is older than the split' : s.st === 3 || s.al ? 'Introduced here' : s.st === 4 ? 'Published record within 15 miles' : S.res.area && s.share < .12 ? 'Only in a small part of this area' : '';
const row = s => `<li><a href="${link(s.n)}">${thumb(s)}<span class="nm"><b>${esc(s.c)}</b><i>(${esc(s.n)})</i>${status(s) ? `<small>${status(s)}</small>` : ''}</span></a>${pickBtn(s)}</li>`;
function byPlace(L) {
  const { lat, lng, by } = S.res, m = new Map(); for (const s of L) if (s.x && s.st !== 1) { const k = s.g + s.x; if (!m.has(k)) m.set(k, []); m.get(k).push(s); }
  return [...m.values()].map(a => {
    const g = DB.sp.filter(o => o.g === a[0].g && o.x === a[0].x), away = g.filter(o => !by.has(o.n)).map(o => ({ o, d: D.nearestRange(o.n, lat, lng) })).filter(z => z.d).sort((x, y) => x.d.km - y.d.km);
    return { a, away, poss: g.filter(o => by.get(o.n)?.st === 1) };
  }).filter(x => x.away.length + x.poss.length || x.a.length > 1).sort((p, q) => q.a[0].n.startsWith('Desmog') - p.a[0].n.startsWith('Desmog') || q.a.length - p.a.length);
}
function placeLine({ a, away, poss }) {
  const nm = s => `<a href="${link(s.n)}">${brief(s)}</a>`, n1 = away[0]; let t = a.length === 1 ? `<b>${nm(a[0])}</b> is the one mapped here.` : `<b>${a.map(nm).join(', ')}</b> are all mapped or recorded here and look alike, so range alone cannot settle them.`;
  if (poss.length) t += ` ${poss.map(nm).join(', ')} may reach this spot.`;
  if (n1) t += ` ${a.length === 1 ? 'Its nearest double,' : 'The nearest double elsewhere,'} ${nm(n1.o)}, ${n1.d.km ? `starts ${mi(n1.d.km)} ${D.compass(n1.d.b)}` : 'starts right next door'}.`;
  return `<li>${t}</li>`;
}
function welcome() {
  V.here.innerHTML = `${finder()}<div class="cut"><div class="sky"><i class="orb"></i><div class="pad"><h1>What lives where you are standing?</h1><p style="max-width:34ch;margin:10px 0 16px">Herpidex lists the amphibians and reptiles of any place in the lower 48, and says which look-alikes only the map can separate.</p><div class="chips"><button class="btn full" id="gps2">${icon('gps')} Use my location</button><button class="btn" id="demo">Show me Highlands, NC</button></div></div>${edge(3)}</div><div class="land" style="min-height:190px">${animal('salamander')}${edge(8)}</div><div class="waterb" style="min-height:44vh"></div></div>`;
  wireFinder(); $('#gps2').onclick = gps; $('#demo').onclick = () => locate(search('Highlands, NC').find(x => x.loc && !x.loc.layer).loc);
}
function here() {
  if (!S.res) return welcome();
  const { lat, lng, area, parca } = S.res, e = DB.eco.u[area ? area.eco[0] : D.unitNear(DB.eco, lat, lng)], cu = DB.county.u[D.unitNear(DB.county, lat, lng)], hu = DB.huc8.u[D.unitNear(DB.huc8, lat, lng)], bp = byPlace(local()), n4 = area?.eco.length || 1, ins = parca.inside, np = parca.near;
  const pname = p => `${esc(p.n)}${/parca/i.test(p.n) ? '' : ' PARCA'}`, dir = D.compass(np.b);
  const how = area ? `Middle of the area, about ${Math.round(area.km2 * .3861).toLocaleString('en-US')} square miles` : S.loc.acc ? `Fix is good to about ${Math.max(10, Math.round(S.loc.acc * .328) * 10).toLocaleString('en-US')} ft` : 'Centre of the place you searched';
  const eco = e ? `<dl class="lv">${[[6, 'I'], [4, 'II'], [2, 'III'], [0, 'IV']].map(([k, l]) => `<dt>${l}</dt><dd>${esc(title(e[k + 1] || 'Not mapped'))} <span class="small">${esc(e[k])}</span></dd>`).join('')}</dl>${n4 > 1 ? `<p class="small" style="margin-top:6px">One of ${n4} level IV regions in this area</p>` : ''}` : '<p>No ecoregion mapped here.</p>';
  const needle = `<svg class="needle" viewBox="0 0 56 56" role="img" aria-label="${ins.length ? 'Inside' : 'Points ' + dir}"><circle cx="28" cy="28" r="25"/>${ins.length ? '<path d="M28 13 32 24l11 1-9 7 3 11-9-6-9 6 3-11-9-7 11-1Z"/>' : `<path transform="rotate(${Math.round(np.b)} 28 28)" d="M28 6 37 36l-9-5-9 5Z"/>`}</svg>`;
  V.here.innerHTML = `<div class="wrap"><div class="side">${finder()}<div class="cut">
<div class="sky"><i class="orb"></i><div class="pad"><h1>${esc(S.loc.label)}</h1><div class="coords"><code id="ll">${lat.toFixed(5)}, ${lng.toFixed(5)}</code><button class="copy" id="copy" aria-label="Copy latitude and longitude">${icon('copy')}<span></span></button></div><p class="small">${how}</p></div>${edge(3)}</div>
<div class="land"><div class="pad"><h3 style="margin-bottom:8px">${n4 > 1 ? 'Main ecoregion' : 'Ecoregion'}</h3>${eco}<div class="parca">${needle}<div>${ins.length ? `<h3>Inside ${ins.map(pname).join(' and ')}</h3><p>A Priority Amphibian and Reptile Conservation Area</p>` : `<h3>${pname(np.p)}, ${esc(np.p.s)}</h3><p>Nearest public PARCA, ${mi(np.km)} to the ${dir}</p>`}</div></div><div style="height:74px"></div></div>${animal('salamander')}${edge(8)}</div>
<div class="waterb"><div class="pad"><p><b>${hu ? esc(hu[1]) : 'Coastal'} watershed</b>${hu ? `<br>HUC ${esc(hu[0])}` : ''}${cu ? `. ${esc(cu[1])}, ${esc(ST[cu[2]] || cu[2])}` : ''}</p></div>${edge(17, 12)}</div>
<div id="geo"><div class="rockb"><div class="pad"><h3>Rock underfoot</h3><p>Reading the rock map…</p></div></div></div></div></div>
<div class="list pad">${bp.length ? `<div class="sec"><h2>Named by place, not looks</h2><p class="soft">These have doubles you cannot rule out by eye. The range maps do it.</p><ul class="place">${bp.slice(0, 5).map(placeLine).join('')}</ul>${bp.length > 5 ? `<details><summary>${bp.length - 5} more look-alike sets</summary><ul class="place">${bp.slice(5).map(placeLine).join('')}</ul></details>` : ''}</div>` : ''}
<div class="sec"><h2><span id="cnt"></span> species ${area ? 'in this area' : 'here'}</h2><div class="tools"><label class="sw"><input type="checkbox" id="aq" ${S.aq ? 'checked' : ''}><span>Show fully aquatic species</span></label><label class="sw"><input type="checkbox" id="poss" ${S.poss ? 'checked' : ''}><span>Show species whose only map is older than their split</span></label><div class="chips" id="gchips"></div></div></div>
<div id="rows"></div>${unmapped(cu)}<div class="sec"><button class="btn" id="save">${icon('save')} <span>Keep photos for no-signal days</span></button><p class="soft small" style="margin-top:8px">Maps, keys and lists already work offline. This saves three photos of each species listed.</p></div></div></div>`;
  wireFinder(); rows(); geology(); $('#copy').onclick = copy; $('#save').onclick = keep;
  for (const k of ['aq', 'poss']) $('#' + k).onchange = ev => { S[k] = ev.target.checked; store.set(k, S[k]); rows(); };
}
function unmapped(cu) {
  const st = cu?.[2], L = DB.sp.filter(s => s.r.k === 'none' && s.r.st?.includes(st)).sort((a, b) => (a.al || 0) - (b.al || 0) || a.n.localeCompare(b.n)); if (!L.length) return '';
  return `<div class="sec"><details><summary>${L.length} more in ${esc(ST[st] || st)} with no published map</summary><p class="soft">Reported from the state, but no published map says where, so they are not in the list above.</p><ul class="rows">${L.map(s => row({ ...s, st: 0 })).join('')}</ul></details></div>`;
}
function rows() {
  const L = local(), g = GR.filter(x => L.some(s => s.g === x)); if (!g.includes(S.grp)) S.grp = 'all'; $('#cnt').textContent = L.length;
  $('#gchips').innerHTML = [['all', 'All'], ...g.map(x => [x, GN[x]])].map(([k, t]) => `<button class="chip" data-g="${k}" aria-pressed="${S.grp === k}">${k === 'all' ? '' : animal(k)}${t}</button>`).join('');
  $('#rows').innerHTML = g.filter(x => S.grp === 'all' || S.grp === x).map((x, i) => { const a = L.filter(s => s.g === x), all = a.every(s => S.sel.has(s.n)); return `<div class="gh">${animal(x)}<h2>${GN[x]} <small>${a.length}</small></h2><button class="btn" data-all="${x}">${all ? 'Clear' : 'Pick all'}</button></div><ul class="rows${i > 1 ? ' far' : ''}">${a.map(row).join('')}</ul>`; }).join('') || '<p class="none">No species to show. Turn the filters above back on, or search for another place.</p>';
  bar();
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
addEventListener('error', async e => { // a photo that will not load: try the saved copy, then the drawing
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
  const t = e.target.closest('[data-pick],[data-all],[data-clear],[data-g],[data-use]'); if (!t) return; const d = t.dataset;
  if (d.pick) setPick([d.pick], !S.sel.has(d.pick));
  else if (d.all) { const a = local().filter(s => s.g === d.all).map(s => s.n); setPick(a, !a.every(n => S.sel.has(n))); rows(); }
  else if ('clear' in d) { setPick([...S.sel], false); if ($('#rows')) rows(); }
  else if (d.g) { S.grp = d.g; rows(); }
  else if (d.use) { S.use = d.use; Object.assign(S.key, { ans: [], skip: [], g: null }); render(); }
});
const picking = () => S.sel.size > 0 && S.use === 'picks';
const working = () => picking() ? [...S.sel].map(n => DB.by.get(n)).filter(Boolean).sort((a, b) => GR.indexOf(a.g) - GR.indexOf(b.g) || a.n.localeCompare(b.n)) : local();
const useSeg = () => S.sel.size && S.res ? `<div class="seg"><button class="chip" data-use="picks" aria-pressed="${S.use === 'picks'}">My ${S.sel.size} pick${S.sel.size > 1 ? 's' : ''}</button><button class="chip" data-use="all" aria-pressed="${S.use !== 'picks'}">Everything here (${local().length})</button></div>` : '';
const nothing = t => `<div class="body pad"><div class="sec"><h2>Nothing to ${t} yet</h2><p style="margin:8px 0 16px">Choose a place first. Then pick species there, or use the whole list.</p><a class="btn full" href="#here">Choose a place</a></div></div>`;

/* ---------- tab 2: the key ---------- */
/* Features a normal portrait does not show: use a photo only when one was picked by eye, otherwise the drawing alone. */
const ZL = [], zput = L => ZL.push(L) - 1;
const HIDDEN = new Set(['vent', 'belly', 'plas', 'hinge', 'pupil', 'anal', 'pit', 'groove', 'spade', 'gill', 'rows']);
function pic(g, ch, st, L) {
  const f = DB.features[g]?.[ch]?.[st]; if (f) return { src: f.f, big: f.url, at: f.at, w: f.w, n: f.n, by: f.by, lic: f.lic }; if (HIDDEN.has(ch)) return null;
  const c = having(ch, st, L)[0]; return c ? lead(c) : null;
}
const having = (ch, st, L) => L.filter(s => (st === '_' ? !s.t[ch] : s.t[ch]?.includes(st)) && DB.photos.p[s.n]?.a).sort((a, b) => (a.t[ch]?.length || 0) - (b.t[ch]?.length || 0));
const lead = s => { const p = D.photosOf(s.n)[0]; return { src: `thumb/${slug(s.n)}.webp`, big: p.url('large'), n: s.n, by: p.by, lic: p.lic }; };
/** Photo (or drawing) of one answer as a button that magnifies it, followed by the species in play that show it. */
function shot(g, ch, st, label, L, ans, cls = '') {
  const p = pic(g, ch, st, L), dg = diagram(g, ch, st), cap = z => `<b>${esc(label)}</b>. ${briefN(z.n)}, photo ${esc(z.by)}, ${z.lic}`, list = [];
  if (p) list.push({ ...p, cap: cap(p), ans }); else if (dg) list.push({ svg: dg, cap: `<b>${esc(label)}</b>. Drawing`, ans });
  if (!HIDDEN.has(ch)) for (const s of having(ch, st, L).slice(0, 12)) if (s.n !== p?.n) { const z = lead(s); list.push({ ...z, cap: cap(z), ans }); }
  if (!list.length) return `<span class="pic ${cls}">${animal(g)}</span>`;
  return `<button class="pic ${cls}" data-z="${zput(list)}:0" aria-label="Magnify: ${esc(label)}">${p ? `<img src="${p.src}" alt="">` : ''}${dg}<span class="mag">${icon('find')}</span></button>`;
}
function key() {
  ZL.length = 0;
  const W = working(); if (!W.length) { V.key.innerHTML = `<div class="head pad"><h1>Key</h1>${edge(5)}</div>${nothing('key out')}`; return; }
  const k = S.key, gs = GR.filter(g => W.some(s => s.g === g)); if (!k.g && gs.length === 1) k.g = gs[0]; const L = W.filter(s => s.g === k.g), chars = k.g && DB.chars[k.g].chars;
  const groups = gs.length > 1 ? `<div class="chips" style="margin-top:14px">${gs.map(g => `<button class="chip" data-kg="${g}" aria-pressed="${k.g === g}">${animal(g)}${GN[g]} (${W.filter(s => s.g === g).length})</button>`).join('')}</div>` : '';
  const modes = `<div class="seg">${[['step', 'Step by step'], ['side', 'Side by side'], ['whole', 'Whole key']].map(([m, t]) => `<button class="chip" data-mode="${m}" aria-pressed="${k.mode === m}">${t}</button>`).join('')}</div>`;
  V.key.innerHTML = `<div class="head pad"><h1>Tell them apart</h1><p>${picking() ? 'Your picks' : `Species of ${esc(S.loc?.label)}`}</p>${useSeg()}${edge(5)}</div><div class="body pad">${k.g ? groups + modes + (k.mode === 'step' ? step(L, chars) : k.mode === 'side' ? side(L, chars) : whole(L, chars)) : `<h2 class="q">What kind of animal is it?</h2>${groups}`}</div>`;
}
function step(L, chars) {
  const k = S.key; let C = L; for (const a of k.ans) C = C.filter(s => { const v = K.states(chars[a.ch], s, a.ch); return !v || v.includes(a.st); });
  const best = K.rank(chars, C, new Set([...k.ans.map(a => a.ch), ...k.skip]))[0], ans = a => esc(K.label(chars[a.ch], a.st));
  const trail = k.ans.length || k.skip.length ? `<div class="trail">${k.ans.map((a, i) => `<button data-undo="${i}" aria-label="Undo: ${ans(a)}">${ans(a)}${icon('x')}</button>`).join('')}<button data-restart>Start over</button></div>` : '';
  if (C.length < 2 || !best) return trail + end(C, L);
  const m = D.mrca(C.map(s => s.n)), o = [...best.m].filter(([, b]) => b.length).sort((a, b) => b[1].length - a[1].length);
  const opt = ([st, b]) => { const p = pic(k.g, best.ch, st, b), l = K.label(best.def, st); return `<div class="opt">${shot(k.g, best.ch, st, l, b, [best.ch, st])}<button class="tx" data-ans="${esc(st)}" data-ch="${best.ch}"><b>${esc(l)}</b><small>${b.length} species${p ? `. Shown: ${briefN(p.n)}, photo ${esc(p.by)}, ${p.lic}` : ''}</small><span class="this">${icon('check')} Choose</span></button></div>`; };
  return `${trail}<h2 class="q">${esc(best.def.q)}</h2><p class="soft" style="margin:-8px 0 12px">Tap a picture to magnify it. Tap the words to choose.</p><div class="opts">${o.map(opt).join('')}</div><p style="margin-top:14px"><button class="btn" data-skip="${best.ch}">I can’t see that</button></p><h3 style="margin-top:24px">Still possible: ${C.length} of ${L.length}</h3>${m ? `<p class="soft">Their last shared ancestor: ${D.ageText(m)}.</p>` : ''}<div class="left">${C.map(s => `<a href="${link(s.n)}">${thumb(s)}${brief(s)}</a>`).join('')}</div>`;
}
function whereText(s) { if (!S.res) return ''; const r = S.res.by.get(s.n); const k = s.r.k; if (r) return r.st === 1 ? 'Possible here. The only published map is older than the split that named this species.' : r.st === 3 ? 'Introduced here.' : r.st === 4 ? 'A published record lies within 15 miles.' : k.startsWith('dots') ? 'Published record here.' : 'Mapped here.'; const d = D.nearestRange(s.n, S.res.lat, S.res.lng); return !d ? 'No published range map.' : d.old ? 'Not recorded from this state.' : `${k.startsWith('dots') ? 'No published record here. The nearest' : 'Not mapped here. Nearest range'} is ${mi(d.km)} ${D.compass(d.b)}.`; }
function end(C) {
  if (!C.length) return `<div class="end"><h2>No species fits all those answers</h2><p>Undo one answer above, or start over.</p></div>`;
  const one = C.length === 1, m = one ? null : D.mrca(C.map(s => s.n));
  return `<div class="end"><h2>${one ? full(C[0]) : `${C.length} species left, too alike for this key`}</h2>${one ? '' : `<p style="margin-top:4px">They last shared an ancestor ${D.ageText(m)}. Compare the notes, and weigh which ones the maps put here.</p>`}<div class="cards">${C.slice(0, 24).map(s => `<div class="card">${show(s, 5)}<h3><a href="${link(s.n)}">${full(s)}</a></h3><p style="margin-top:5px">${prose(s.d, s.n.split(' ')[0])}</p><p style="margin-top:5px"><b>${whereText(s)}</b></p></div>`).join('')}</div>${one && C[0].x ? doubles(C[0]) : ''}</div>`;
}
const some = t => { const a = D.tips(t); return a.length <= 2 ? a.map(briefN).join(', ') : `${briefN(a[0])} and ${a.length - 1} more`; };
function side(L, chars) {
  if (L.length < 2) return `<div class="end"><h2>Pick at least two</h2><p>Side by side needs two or more ${GN[S.key.g].toLowerCase()}.</p></div>`;
  const R = K.rank(chars, L), same = Object.entries(chars).filter(([c, d]) => d.w && !d.soft && !R.some(r => r.ch === c) && L[0].t[c]), N = [];
  (function walk(t) { if (t.kids.length) { N.push(t); t.kids.forEach(walk); } })(D.subtree(L.map(s => s.n))); N.sort((a, b) => a.age - b.age); const mx = Math.max(...N.map(n => n.age), .01);
  const card = s => `<div class="card">${show(s)}<h3><a href="${link(s.n)}">${full(s)}</a></h3><p>${sizeText(s)}</p><p style="margin-top:4px">${prose(s.d, s.n.split(' ')[0])}</p></div>`;
  const line = r => ([st, b]) => `<div>${shot(S.key.g, r.ch, st, K.label(r.def, st), b, null, 'sm')}<span><dt>${esc(K.label(r.def, st))}</dt><dd>${b.length === L.length ? 'all of them' : b.map(brief).join(', ')}</dd></span></div>`;
  return `${L.length > 12 ? `<p class="flag">That is ${L.length} species. Pick a handful on the first tab for a clearer comparison. The first 12 are shown.</p>` : ''}<div class="cards">${L.slice(0, 12).map(card).join('')}</div><div class="duo"><div class="sec"><h2>What separates them</h2>${R.filter(r => !r.def.soft).map(r => `<div class="chr"><h3>${esc(r.def.q)}</h3><dl>${[...r.m].filter(x => x[1].length).map(line(r)).join('')}</dl></div>`).join('') || '<p>Nothing in the character table separates these. Read the notes above and check the maps.</p>'}${same.length ? `<p class="soft" style="margin-top:12px">Shared by all: ${same.map(([c, d]) => esc(L[0].t[c].map(x => d.states[x]).join(' or ').toLowerCase())).join('; ')}.</p>` : ''}</div>
<div class="sec"><h2>When they split</h2><ul class="splits">${N.slice(0, 40).map(t => `<li><span>${some(t.kids[0])} from ${some(t.kids[1])}</span><b>${t.flag ? 'not dated' : `${t.age >= 10 ? Math.round(t.age) : t.age.toFixed(1)} Ma`}</b><span class="bar ${t.flag ? 'un' : ''}" style="width:${Math.max(1, t.age / mx * 100)}%"></span></li>`).join('')}</ul><p class="soft small" style="margin-top:8px">Ma: million years ago. Dashed bars are species placed beside their closest relative without a dated tree, so their length means nothing exact.</p></div></div>`;
}
function whole(L, chars) {
  if (L.length < 2) return end(L); const Q = K.wholeKey(chars, L); if (!Q.length) return end(L);
  const to = o => o.to.end ? o.to.end.map(s => `<a href="${link(s.n)}">${full(s)}</a>`).join('') : `<a href="#key" data-to="${o.to.n}">go to ${o.to.n}</a>`;
  return `<p class="soft" style="margin-top:14px">${L.length} species, ${Q.length} steps, using only the characters that split this set. Tap a picture to magnify it.</p>${Q.map(c => `<div class="coup" id="c${c.n}"><h3>${c.n}. ${esc(c.q)}</h3><p class="soft small">${c.all.length} species. Last shared ancestor: ${D.ageText(D.mrca(c.all.map(s => s.n)))}</p><ul>${c.opts.map(o => `<li>${shot(S.key.g, c.ch, o.st, o.label, o.to.end || o.to.all, null, 'sm')}<span>${esc(o.label)}</span><span>${to(o)}</span></li>`).join('')}</ul></div>`).join('')}`;
}
const answer = (ch, st) => { S.key.ans.push({ ch, st }); key(); $('.trail', V.key)?.scrollIntoView({ block: 'start' }); say($('.q,.end h2', V.key)?.textContent || ''); };
V.key.addEventListener('click', e => {
  const t = e.target.closest('[data-kg],[data-mode],[data-ans],[data-undo],[data-restart],[data-skip],[data-to]'); if (!t) return; const d = t.dataset, k = S.key;
  if (d.to) { e.preventDefault(); $(`#c${d.to}`).scrollIntoView(); return; }
  if (d.kg) Object.assign(k, { g: d.kg, ans: [], skip: [] }); else if (d.mode) k.mode = d.mode; else if (d.ch) return answer(d.ch, d.ans); else if (d.undo) k.ans.splice(+d.undo, 1); else if ('restart' in d) Object.assign(k, { ans: [], skip: [] }); else k.skip.push(d.skip);
  key(); if (d.skip) { $('.trail', V.key)?.scrollIntoView({ block: 'start' }); say($('.q,.end h2', V.key)?.textContent || ''); }
});

/* ---------- slideshow ---------- */
function show(s, max = 16, kind = 'a') {
  const ps = D.photosOf(s.n, kind).slice(0, max); if (!ps.length) return `<div class="show"><div class="track"><figure class="bad">${animal(s.g)}<figcaption>No openly licensed photo found yet</figcaption></figure></div></div>`;
  const z = zput(ps.map(p => ({ src: p.url('medium'), big: p.url('large'), cap: `${full(s)}. Photo ${esc(p.by)}, ${p.lic}` })));
  const fig = (p, i) => `<figure><img src="${p.url('medium')}" alt="${esc(plain(s))}, photo ${i + 1}" ${i ? 'loading="lazy"' : ''} decoding="async" data-z="${z}:${i}">${animal(s.g)}<figcaption><a href="https://www.inaturalist.org/${p.obs ? `observations/${p.obs}` : `photos/${p.id}`}" target="_blank" rel="noopener">${esc(p.by)}</a>, ${p.lic}</figcaption></figure>`;
  return `<div class="show" role="region" aria-roledescription="carousel" aria-label="Photos of ${esc(s.c)}"><div class="track" tabindex="0">${ps.map(fig).join('')}</div><button class="go p" disabled aria-label="Previous photo">${icon('prev')}</button><button class="go n" aria-label="Next photo" ${ps.length < 2 ? 'disabled' : ''}>${icon('next')}</button><span class="cnt" aria-hidden="true">1/${ps.length}</span></div>`;
}
document.addEventListener('scroll', e => { const t = e.target; if (!t.classList?.contains('track')) return; const i = Math.round(t.scrollLeft / t.clientWidth), n = t.children.length, b = t.parentElement; if (!$('.cnt', b)) return; $('.cnt', b).textContent = `${i + 1}/${n}`; $('.p', b).disabled = i === 0; $('.n', b).disabled = i === n - 1; }, true);
/* Magnifier: `ZL` holds the picture lists on screen. Pictures open on the feature itself; tap to go closer, swipe the page to move about. */
function zoomIn(L, i) {
  let d = $('#zoom'); if (!d) { d = document.createElement('dialog'); d.id = 'zoom'; document.body.append(d); d.addEventListener('close', () => { if (history.state?.zoom) history.back(); }); }
  const draw = () => {
    const z = L[i], many = L.length > 1; d.setAttribute('aria-label', 'Magnified picture');
    d.innerHTML = `<form method="dialog"><button aria-label="Close picture">${icon('x')}</button></form><div class="zw">${z.svg || `<img src="${z.big}" data-alt="${z.src}" alt="">`}</div>${many ? `<button class="zg p" aria-label="Previous picture" ${i ? '' : 'disabled'}>${icon('prev')}</button><button class="zg n" aria-label="Next picture" ${i < L.length - 1 ? '' : 'disabled'}>${icon('next')}</button>` : ''}<div class="zc"><p>${z.cap}${many ? ` <span class="soft">${i + 1} of ${L.length}</span>` : ''}</p>${z.ans ? `<button class="btn full" data-choose>Choose this</button>` : ''}</div>`;
    const im = $('.zw img', d), w = $('.zw', d); let k = 1;
    const set = (n, x, y) => { k = n; if (n === 1) { im.removeAttribute('style'); return; } im.style.cssText = `width:${n * 100}%;height:auto;object-fit:initial`; w.scrollTo(x * im.offsetWidth - w.clientWidth / 2, y * im.offsetHeight - w.clientHeight / 2); };
    if (im) {
      const start = () => { if (z.w && z.w < .7 && !im.dataset.tried) set(Math.min(4, .92 / z.w), ...z.at); }; if (im.complete && im.naturalWidth) start(); else im.onload = start;
      im.onclick = e => { const b = im.getBoundingClientRect(), a = im.naturalWidth / im.naturalHeight; let x = e.clientX - b.left, y = e.clientY - b.top, W = b.width, H = b.height; if (k === 1) { const fw = Math.min(W, H * a), fh = fw / a; x = (x - (W - fw) / 2) / fw; y = (y - (H - fh) / 2) / fh; } else { x /= W; y /= H; } set(k === 1 ? 2.4 : 1, Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))); };
    }
    const go = n => { i += n; draw(); }; if (many) { $('.zg.p', d).onclick = () => go(-1); $('.zg.n', d).onclick = () => go(1); }
    d.onkeydown = e => { if (e.key === 'ArrowLeft' && i) go(-1); if (e.key === 'ArrowRight' && i < L.length - 1) go(1); };
    if (z.ans) $('[data-choose]', d).onclick = () => { d.close(); answer(...z.ans); };
  };
  draw(); d.showModal(); history.pushState({ zoom: 1 }, '');
}
document.addEventListener('click', e => { const g = e.target.closest('.go'); if (g) { const t = $('.track', g.parentElement); t.scrollBy({ left: t.clientWidth * (g.classList.contains('n') ? 1 : -1) }); } const z = e.target.closest('[data-z*=":"]'); if (z) { const [l, i] = z.dataset.z.split(':'); if (ZL[l]) zoomIn(ZL[l], +i); } });
addEventListener('popstate', () => { const d = $('#zoom'); if (d?.open) d.close(); });

/* ---------- tab 3: the tree ---------- */
function tree() {
  const W = working().filter(s => DB.tip.has(s.n)); if (!W.length) { V.tree.innerHTML = `<div class="head sun pad"><h1>Family tree</h1>${edge(9)}</div>${nothing('draw')}`; return; }
  V.tree.innerHTML = `<div class="head sun pad"><h1>How they are related</h1><p>${picking() ? 'Only your picks' : `Only the ${W.length} species of ${esc(S.loc.label)}`}. Tap a joint to see when the lines parted.</p>${useSeg()}${edge(9)}</div><p class="note" id="node" role="status">Tap a joint in the tree.</p><div class="body"><div class="tw" id="tw"></div><div class="pad"><p class="soft small" style="margin-top:12px">Solid lines are dated: frogs from Portik and others 2023, salamanders from Stewart and Wiens 2025, lizards and snakes from Title and others 2024, turtles from Thomson and others 2021, joined with TimeTree dates. The span in brackets is the 95% range. Dashed lines are species those trees leave out, placed beside their closest relative with no date. Lines in <i>Desmognathus</i> have crossed often, so a simple tree hides part of that story. Names follow the SSAR list.</p></div></div>`;
  if (W.length > 1) drawTree(W); else $('#tw').innerHTML = '<p class="pad" style="padding-block:20px">Pick one more species to see how the two are related.</p>';
}
const wrap = c => { if (c.length < 24) return [c]; const m = c.length / 2, i = [...c].map((x, i) => x === ' ' ? i : -1).filter(i => i > 0).sort((a, b) => Math.abs(a - m) - Math.abs(b - m))[0]; return i ? [c.slice(0, i), c.slice(i + 1)] : [c]; };
function drawTree(W) {
  const box = $('#tw'), w = Math.max(320, Math.min(box.clientWidth || 360, 1060)), T = D.subtree(W.map(s => s.n)), wide = w > 640, lab = wide ? 420 : Math.min(190, w * .5), x1 = w - lab, x0 = 16, size = n => wide ? 30 : wrap(DB.by.get(n).c).length * 17 + 27, nodes = [], o = [], nd = []; let y = 40;
  const mx = Math.max(T.age, .5), X = a => x1 - Math.sqrt(a / mx) * (x1 - x0), j = (a, b) => (Math.sin(a * 12.9 + b * 78.2) * 43758.5 % 1) * 1.2;
  (function lay(t) { if (!t.kids.length) { t.h = size(t.name); t.y = y + t.h / 2 - 15; y += t.h; } else { t.kids.forEach(lay); t.y = (t.kids[0].y + t.kids.at(-1).y) / 2; } t.x = X(t.age); })(T);
  let last = 1e9; for (const a of [300, 200, 100, 50, 25, 10, 5, 2, 1, .5].reverse()) if (a < mx * .98 && X(a) < x1 - 12 && last - X(a) > 30) { last = X(a); o.push(`<path class="grid" d="M${X(a)} 22V${y - 8}"/><text class="ax" x="${X(a)}" y="16" text-anchor="middle">${a}</text>`); } o.push(`<text class="ax" x="${x1 + 8}" y="16">million years ago</text>`);
  const f1 = v => v.toFixed(1);
  (function draw(t) {
    for (const k of t.kids) { o.push(`<path class="br ${t.flag ? 'un' : ''}" d="M${f1(t.x)} ${f1(t.y)}Q${f1(t.x + j(k.y, 1))} ${f1((t.y + k.y) / 2)} ${f1(t.x)} ${f1(k.y)}Q${f1((t.x + k.x) / 2)} ${f1(k.y + j(k.x, k.y))} ${f1(k.x)} ${f1(k.y)}"/>`); draw(k); }
    if (t.kids.length) { const i = nodes.push(t) - 1; nd.push(`<circle class="nd ${t.flag ? 'un' : ''}" cx="${f1(t.x)}" cy="${f1(t.y)}" r="6"/><circle class="hit" data-node="${i}" cx="${f1(t.x)}" cy="${f1(t.y)}" r="15" tabindex="0" role="button" aria-label="Joint of ${D.size(t)} species"/>`); return; }
    const s = DB.by.get(t.name), L = wrap(s.c), x = x1 + 8, y0 = t.y - (L.length * 17) / 2 + 5; o.push(`<a href="${link(t.name)}" class="${S.sel.has(t.name) ? 'me' : ''}"><rect x="${x1}" y="${t.y - t.h / 2}" width="${lab}" height="${t.h}" fill="transparent"/>${wide ? `<text x="${x}" y="${t.y + 5}">${esc(s.c)} <tspan class="la">(${esc(s.n)})</tspan></text>` : `<text x="${x}" y="${y0}">${[...L, `(${short(s.n)})`].map((l, i, a) => `<tspan x="${x}" dy="${i ? 17 : 0}"${i === a.length - 1 ? ' class="la"' : ''}>${esc(l)}</tspan>`).join('')}</text>`}</a>`);
  })(T);
  box.innerHTML = `<svg width="${w}" height="${y}" viewBox="0 0 ${w} ${y}" role="group" aria-label="Family tree of ${W.length} species">${o.join('')}${nd.join('')}<circle class="on" r="10" cx="-20" cy="-20"/></svg>`;
  const pick = i => {
    const t = nodes[i], f = q => q.length <= 2 ? q.map(briefN).join(' and ') : `the ${q.length} species around ${briefN(q[0])}`, c = $('.on', box); c.setAttribute('cx', t.x); c.setAttribute('cy', t.y);
    $('#node').innerHTML = `${f(D.tips(t.kids[0]))} parted from ${f(t.kids.slice(1).flatMap(D.tips))}: <b>${D.ageText(t)}</b>.`;
  };
  box.onclick = e => { if (e.target.dataset.node) pick(+e.target.dataset.node); };
  box.onkeydown = e => { if (e.target.dataset?.node && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(+e.target.dataset.node); } };
}

/* ---------- tab 4: maps ---------- */
const INK = ['#d63f1d', '#1f6fb5', '#e0a100', '#7a3d9a', '#0f8a6a', '#c2357f', '#5d4a2f', '#4a5bd4'], FULL = [-385, -245, 375, 250], SH = new Map(); let BASE;
const linePath = L => { const p = new Path2D(); for (const l of L) { l.forEach(([a, c], i) => { const [x, y] = G.proj(a, c); if (i) p.lineTo(x, y); else p.moveTo(x, y); }); const f = l[0], e = l.at(-1); if (f[0] === e[0] && f[1] === e[1]) p.closePath(); } return p; };
const base = async () => { if (!BASE) { const b = await D.need('base.json'); BASE = { coast: linePath(b.coast), state: linePath(b.state), county: linePath(b.county), river: linePath(b.river) }; } return BASE; };
function shape(n) {
  if (!SH.has(n)) { const r = DB.ranges.get(n), all = G.shapes(r, DB.grid, s => s !== 4 && !(s === 2 && DB.by.get(n).r.k === 'dots')), B = [1e9, 1e9, -1e9, -1e9]; for (const R of all) for (const [x, y] of R) { B[0] = Math.min(B[0], x); B[1] = Math.min(B[1], y); B[2] = Math.max(B[2], x); B[3] = Math.max(B[3], y); } const dots = DB.by.get(n).r.k.startsWith('dots') ? G.spots(r, DB.grid, 2) : []; for (const [x, y] of dots) { B[0] = Math.min(B[0], x); B[1] = Math.min(B[1], y); B[2] = Math.max(B[2], x); B[3] = Math.max(B[3], y); }
    SH.set(n, { sure: G.path(dots.length ? [] : G.shapes(r, DB.grid, s => s === 2 || s === 3)), all: G.path(all), dots, box: B }); }
  return SH.get(n);
}
function fit(b, w, h, pad = 1.15) { const bw = Math.max(b[2] - b[0], 14) * pad, bh = Math.max(b[3] - b[1], 10) * pad, k = Math.min(w / bw, h / bh); return { k, x: w / 2 - (b[0] + b[2]) / 2 * k, y: h / 2 - (b[1] + b[3]) / 2 * k }; }
/* Many species at once: how many of them each spot holds, in six flat inks. */
const RS = 1.6, RW = Math.round((FULL[2] - FULL[0]) * RS), RH = Math.round((FULL[3] - FULL[1]) * RS); let CELL;
const RAMP = { light: ['#e3ecb9', '#bfd98a', '#8cbf6a', '#4f9d5d', '#23734f', '#0f4a3a'], dark: ['#274536', '#2f6a4a', '#3f8f58', '#74b45f', '#b5d56e', '#f3f0a0'] };
const isDark = () => matchMedia('(prefers-color-scheme:dark)').matches;
function tally(names) {
  const { nx, ny } = DB.grid, c = new Uint16Array(nx * ny); let max = 0;
  for (const n of names) { const a = DB.ranges.get(n); for (let i = 0; i < a.length; i += 3) if (a[i + 2] < 4 || a[i + 2] === 6) for (let k = a[i], e = k + a[i + 1]; k < e; k++) c[k]++; }
  for (const x of c) if (x > max) max = x; return { c, max, step: Math.max(1, Math.ceil(max / 6)), n: names.length };
}
function richness(t) {
  if (!CELL) { CELL = new Int32Array(RW * RH).fill(-1); const { nx, ny, w, n, d } = DB.grid; for (let y = 0, o = 0; y < RH; y++) for (let x = 0; x < RW; x++, o++) { const [a, b] = G.unproj(FULL[0] + (x + .5) / RS, FULL[1] + (y + .5) / RS), c = Math.floor((a - w) / d), q = Math.floor((n - b) / d); if (c >= 0 && c < nx && q >= 0 && q < ny) CELL[o] = q * nx + c; } }
  const cv = document.createElement('canvas'); cv.width = RW; cv.height = RH; const g = cv.getContext('2d'), im = g.createImageData(RW, RH), px = new Uint32Array(im.data.buffer), ink = RAMP[isDark() ? 'dark' : 'light'].map(h => { const v = parseInt(h.slice(1), 16); return (255 << 24 | (v & 255) << 16 | (v >> 8 & 255) << 8 | v >> 16) >>> 0; });
  for (let o = 0; o < px.length; o++) { const k = CELL[o] < 0 ? 0 : t.c[CELL[o]]; if (k) px[o] = ink[Math.min(5, Math.floor((k - 1) / t.step))]; }
  g.putImageData(im, 0, 0); return cv;
}
function paint(cv, v, L, mini, rich) {
  const r = Math.min(devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight; if (!w) return; if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
  const c = cv.getContext('2d'), dark = matchMedia('(prefers-color-scheme:dark)').matches, px = 1 / v.k, line = (p, col, lw, a = 1) => { c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = lw * px; c.stroke(p); c.globalAlpha = 1; };
  c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h); c.setTransform(r * v.k, 0, 0, r * v.k, r * v.x, r * v.y); c.lineJoin = c.lineCap = 'round'; c.fillStyle = dark ? '#1b2c25' : '#f6f8ee'; c.fill(BASE.coast, 'evenodd');
  if (rich) { c.save(); c.clip(BASE.coast, 'evenodd'); c.imageSmoothingEnabled = v.k < 3; c.drawImage(rich, FULL[0], FULL[1], FULL[2] - FULL[0], FULL[3] - FULL[1]); c.restore(); }
  if (v.k > 3.2 && !mini) line(BASE.county, dark ? '#fff' : '#14231c', 1, .16);
  c.globalCompositeOperation = dark ? 'screen' : 'multiply'; for (const { n, c: col } of L) { const s = shape(n); c.fillStyle = col; c.globalAlpha = .26; c.fill(s.all, 'evenodd'); c.globalAlpha = L.length > 1 ? .5 : .68; c.fill(s.sure, 'evenodd'); } c.globalCompositeOperation = 'source-over';
  if (!mini || v.k > 2) line(BASE.river, dark ? '#3f8ea2' : '#1f7f95', 1.1, .75); line(BASE.state, dark ? '#8fa79a' : '#14231c', mini ? .8 : 1.2); line(BASE.coast, dark ? '#8fa79a' : '#14231c', mini ? 1.2 : 2); if (!mini) for (const { n, c: col } of L) line(shape(n).sure, col, 2);
  for (const { n, c: col } of L) { const p = new Path2D(), q = (mini ? 3.4 : 5) * px; for (const [x, y] of shape(n).dots) { p.moveTo(x + q, y); p.arc(x, y, q, 0, 7); } c.fillStyle = col; c.fill(p); line(p, dark ? '#fff' : '#14231c', mini ? .8 : 1.2); }
  if (S.res) { const [x, y] = G.proj(S.res.lng, S.res.lat), dot = new Path2D(); dot.arc(x, y, (mini ? 4 : 7) * px, 0, 7); c.fillStyle = '#ffd257'; c.fill(dot); line(dot, '#14231c', mini ? 1.6 : 2.6); }
}
const names = a => a.map(x => ST[x] || x).join(', '), srcText = s => {
  const r = DB.by.get(s.n).r, old = r.o ? `No published map uses this species as it is now defined. Pale ink is the USGS map of <i>${esc(r.o)}</i> from before the split, unaltered, so it covers more than this species.` : '';
  if (r.k === 'none') return `<b>No published range map.</b>${r.st ? ` ${s.al ? 'Introduced; reported' : 'Recorded'} from ${esc(names(r.st))}.` : ''}${r.n ? ' ' + esc(r.n) : ''}`;
  const dots = r.d ? `Each solid spot is a place with a published specimen (${r.d}), from ${esc(r.s)}. The spots are records, not the edge of the range.` : '';
  return r.k === 'map' ? `Map from ${esc(r.s)}.` : [dots, old].filter(Boolean).join(' ');
};
const INKS = 8;
async function maps() {
  const M = S.maps, P = [...S.sel].map(n => DB.by.get(n)).filter(Boolean), H = local(); if (M.scope === 'all' && !H.length) M.scope = P.length ? 'picks' : 'us'; if (M.scope === 'picks' && !P.length) M.scope = H.length ? 'all' : 'us';
  const byG = (a, b) => GR.indexOf(a.g) - GR.indexOf(b.g) || a.c.localeCompare(b.c), every = { all: H, picks: P, us: DB.sp }[M.scope].slice().sort(byG), gs = GR.filter(g => every.some(s => s.g === g)); if (!gs.includes(M.g)) M.g = 'all';
  const W = every.filter(s => M.g === 'all' || s.g === M.g), R = W.filter(s => DB.ranges.has(s.n)), none = W.length - R.length, place = esc(S.loc?.label || 'your place'), few = R.length <= INKS; for (const n of M.on) if (!R.some(s => s.n === n)) M.on.delete(n);
  const shown = () => few ? R.filter(s => !M.on.has(s.n)).map(s => s.n) : [...M.on], color = new Map(), ink = n => { if (!color.has(n)) { const used = new Set(shown().filter(x => x !== n).map(x => color.get(x))); color.set(n, INK.find(c => !used.has(c)) || INK[0]); } return color.get(n); };
  const on = () => { const L = shown(); for (const n of [...color.keys()]) if (!L.includes(n)) color.delete(n); return L.map(n => ({ n, c: ink(n) })); };
  const scopes = [['all', `Everything here (${H.length})`, H.length], ['picks', `My ${P.length} pick${P.length > 1 ? 's' : ''}`, P.length], ['us', `Lower 48 (${DB.sp.length})`, 1]].filter(x => x[2]).map(([k, t]) => `<button class="chip" data-scope="${k}" aria-pressed="${M.scope === k}">${t}</button>`).join('');
  const line = s => { const m = DB.ranges.has(s.n); return `<li data-find="${esc(plain(s).toLowerCase())}"><a href="${link(s.n)}">${m ? `<canvas class="mini" data-mini="${esc(s.n)}" role="img" aria-label="Range of ${esc(plain(s))}"></canvas>` : `<span class="mini none">No published map</span>`}<span class="nm"><b>${esc(s.c)}</b><i>(${esc(s.n)})</i><small>${whereText(s)}</small></span></a>${m ? `<button class="onmap" data-m="${esc(s.n)}" aria-label="${esc(plain(s))} on the big map"><span></span></button>` : ''}</li>`; };
  const what = M.g === 'all' ? 'species' : GN[M.g].toLowerCase(), head = M.scope === 'us' ? `${W.length} ${what} of the lower 48` : M.scope === 'picks' ? `Where your ${W.length > 1 ? `${W.length} picks live` : 'pick lives'}` : `Where all ${W.length} ${what} here live`;
  V.maps.innerHTML = `<div class="mapbox"><canvas id="map" role="img" aria-label="Range map of ${R.length} species"></canvas><div class="mc"><button data-z="1.6" aria-label="Zoom in">+</button><button data-z=".625" aria-label="Zoom out">−</button><button data-fit aria-label="Fit the ranges">${icon('maps')}</button>${S.res ? `<button data-me aria-label="Go to ${place}">${icon('gps')}</button>` : ''}</div></div><div class="legend" id="legend" role="status"></div>
<div class="body pad"><div class="sec"><h1 style="font-size:32px">${head}</h1><div class="seg">${scopes}</div>${gs.length > 1 ? `<div class="chips">${[['all', 'All'], ...gs.map(g => [g, GN[g]])].map(([g, t]) => `<button class="chip" data-mg="${g}" aria-pressed="${M.g === g}">${g === 'all' ? '' : animal(g)}${t}</button>`).join('')}</div>` : ''}<p class="soft" style="margin-top:10px">Tap the square beside a species to ${few ? 'hide or show it' : 'draw it alone in color'}. Yellow dot: ${place}. Pale ink: a map older than the species’ split.${none ? ` ${none} of these ${none > 1 ? 'have' : 'has'} no published map.` : ''}</p>${W.length > 14 ? `<label class="sift">${icon('find')}<span class="vh">Find a species in this list</span><input id="sift" type="search" placeholder="Find a species in this list" autocomplete="off"></label>` : ''}</div>
${gs.filter(g => M.g === 'all' || g === M.g).map(g => { const a = W.filter(s => s.g === g); return `<section class="far"><div class="gh">${animal(g)}<h2>${GN[g]} <small>${a.length}</small></h2></div><ul class="rows maprows">${a.map(line).join('')}</ul></section>`; }).join('')}</div>`;
  await base(); const cv = $('#map'); if (!cv || route()[0] !== 'maps') return; let v, raf, rich, T; const mid = () => [cv.clientWidth / 2, cv.clientHeight / 2];
  const uni = () => { const q = on().map(x => shape(x.n).box).filter(b => b[2] > b[0]); return q.length ? q.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]) : FULL; };
  const marks = extra => {
    const L = on(); $$('.onmap', V.maps).forEach(b => { const x = L.find(o => o.n === b.dataset.m); b.setAttribute('aria-pressed', !!x); b.firstElementChild.style.background = x ? x.c : ''; });
    $('#legend').innerHTML = extra || (L.length ? `${L.map(x => `<span><i class="ink" style="background:${x.c}"></i><span>${brief(DB.by.get(x.n))}</span></span>`).join('')}${few ? '' : '<button class="btn" data-every>Show all together</button>'}` : few ? '<span>Nothing drawn. Tap a square below.</span>' : `<span>Species at each spot:</span>${RAMP[isDark() ? 'dark' : 'light'].map((c, i) => [c, i * T.step + 1, Math.min(T.max, (i + 1) * T.step)]).filter(x => x[1] <= T.max).map(([c, a, b]) => `<span><i class="ink" style="background:${c}"></i>${a === b ? a : `${a}–${b}`}</span>`).join('')}`);
  };
  const draw = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => paint(cv, v, on(), false, !few && !M.on.size ? rich ??= richness(T) : null)); }, all = () => { v = fit(uni(), cv.clientWidth, cv.clientHeight, on().length ? 1.3 : 1.02); draw(); };
  const zoom = (f, x, y) => { const k = Math.min(60, Math.max(.35, v.k * f)); f = k / v.k; v = { k, x: x - (x - v.x) * f, y: y - (y - v.y) * f }; draw(); };
  const me = () => { const [x, y] = G.proj(S.res.lng, S.res.lat), [a, b] = mid(), k = 5; v = { k, x: a - x * k, y: b - y * k }; draw(); };
  if (!few) T = tally(R.map(s => s.n)); marks(); all();
  const spot = (x, y) => { // tap a place on the shared map: how many of these species, and a way to go there
    const [lng, lat] = G.unproj((x - v.x) / v.k, (y - v.y) / v.k), u = D.unitNear(DB.county, lat, lng); if (u < 0) return marks(); const { nx, w, n, d } = DB.grid, k = T.c[Math.floor((n - lat) / d) * nx + Math.floor((lng - w) / d)] || 0, c = near(lat, lng);
    marks(`<span><span><b>${k}</b> of these ${T.n} near ${esc(c[0])}, ${esc(c[1])}</span></span><button class="btn" data-there="${lat.toFixed(4)},${lng.toFixed(4)}">List this place</button>`);
  };
  V.maps.onclick = e => {
    const t = e.target.closest('[data-z],[data-fit],[data-me],[data-m],[data-scope],[data-mg],[data-every],[data-there]'); if (!t) return; const d = t.dataset;
    if (d.z) zoom(+d.z, ...mid()); else if ('fit' in d) all(); else if ('me' in d) me(); else if (d.scope) { S.maps = { scope: d.scope, g: 'all', on: new Set() }; maps(); } else if (d.mg) { M.g = d.mg; M.on.clear(); maps(); }
    else if (d.there) { const [lat, lng] = d.there.split(',').map(Number), c = near(lat, lng); locate({ lat, lng, label: `Near ${c[0]}, ${c[1]}` }); location.hash = 'here'; }
    else if ('every' in d) { M.on.clear(); marks(); all(); } else { if (M.on.has(d.m)) M.on.delete(d.m); else { if (!few && M.on.size >= INKS) M.on.delete([...M.on][0]); M.on.add(d.m); } marks(); if (few) draw(); else { all(); if (M.on.size === 1) V.maps.scrollTo({ top: 0, behavior: 'smooth' }); } }
  };
  const Q = $('#sift'); if (Q) Q.oninput = () => { const w = Q.value.trim().toLowerCase().split(/\s+/); $$('.maprows', V.maps).forEach(u => { let n = 0; for (const li of u.children) { const ok = w.every(x => li.dataset.find.includes(x)); li.hidden = !ok; n += ok; } u.parentElement.hidden = !n; }); };
  const F = new Map(); let down; cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); F.set(e.pointerId, [e.offsetX, e.offsetY]); down = F.size === 1 ? [e.offsetX, e.offsetY] : null; }; cv.onpointercancel = e => F.delete(e.pointerId);
  cv.onpointerup = e => { F.delete(e.pointerId); if (down && Math.hypot(e.offsetX - down[0], e.offsetY - down[1]) < 6 && !few && !M.on.size) spot(e.offsetX, e.offsetY); };
  cv.onpointermove = e => { const a = F.get(e.pointerId); if (!a) return; const b = [e.offsetX, e.offsetY]; if (F.size === 1) { v.x += b[0] - a[0]; v.y += b[1] - a[1]; draw(); } else { const q = [...F].find(([k]) => k !== e.pointerId)[1], d0 = Math.hypot(a[0] - q[0], a[1] - q[1]), d1 = Math.hypot(b[0] - q[0], b[1] - q[1]); if (d0 > 5) zoom(d1 / d0, (b[0] + q[0]) / 2, (b[1] + q[1]) / 2); } F.set(e.pointerId, b); };
  cv.onwheel = e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .0016), e.offsetX, e.offsetY); };
  minis(V.maps);
}
function minis(root) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; const t = e.target; io.unobserve(t); const L = [{ n: t.dataset.mini, c: INK[0] }], b = shape(L[0].n).box; paint(t, fit(b[2] > b[0] && b[2] - b[0] < 260 ? [b[0] - 25, b[1] - 18, b[2] + 25, b[3] + 18] : FULL, t.clientWidth, t.clientHeight, 1.08), L, true); }), { root, rootMargin: '200px' });
  $$('[data-mini]', root).forEach(c => io.observe(c));
}

/* ---------- species page ---------- */
const sizeText = s => { const [a, b] = s.s, what = { frog: 'body', lizard: 'snout to vent', turtle: 'shell' }[s.g] || 'total length'; return `${inches(a)}–${inches(b)} in (${a}–${b} cm) ${what}`; };
function doubles(s) {
  const o = DB.sp.filter(x => x.g === s.g && x.x === s.x && x.n !== s.n), pt = S.res; if (!o.length) return '';
  const L = o.map(x => ({ x, d: pt ? D.nearestRange(x.n, pt.lat, pt.lng) : null })).sort((a, b) => (a.d?.km ?? 1e9) - (b.d?.km ?? 1e9) || a.x.n.localeCompare(b.x.n));
  const li = z => `<li>${thumb(z.x)}<div><a href="${link(z.x.n)}">${full(z.x)}</a><p>${whereText(z.x)} Split ${D.ageText(D.mrca([s.n, z.x.n]))}.</p><p class="soft">${esc(z.x.d)}</p></div></li>`;
  return `<div class="sec"><h2>Doubles you separate by range</h2><p class="soft">Not reliably told apart by eye.${pt ? ` Distances are from ${esc(S.loc.label)}.` : ''}</p><ul class="alike">${L.slice(0, 5).map(li).join('')}</ul>${L.length > 5 ? `<details><summary>${L.length - 5} more</summary><ul class="alike">${L.slice(5).map(li).join('')}</ul></details>` : ''}</div>`;
}
function similar(s) {
  const def = Object.entries(DB.chars[s.g].chars).filter(([, d]) => d.w && !d.soft), gen = n => n.split(' ')[0], pool = (S.res ? local() : DB.sp).filter(x => x.g === s.g && x.n !== s.n && !(s.x && x.x === s.x));
  const sc = pool.map(x => { const df = def.filter(([c, d]) => { const a = K.states(d, s, c), b = K.states(d, x, c); return a && b && !a.some(q => b.includes(q)); }).sort((a, b) => b[1].w - a[1].w); return { x, df, v: df.reduce((t, [, d]) => t + d.w, 0) + (gen(x.n) === gen(s.n) ? 0 : 2.5) }; }).sort((a, b) => a.v - b.v).slice(0, 4); if (!sc.length) return '';
  const say1 = (x, [c, d]) => { const f = o => K.states(d, o, c).map(q => K.label(d, q).toLowerCase()).join(' or '); return `<b>${esc(d.q.replace(/\?.*/, ''))}:</b> ${esc(f(x))}, not ${esc(f(s))}`; };
  return `<div class="sec"><h2>Easily confused${S.res ? ' here' : ''}</h2><ul class="alike">${sc.map(({ x, df }) => `<li>${thumb(x)}<div><a href="${link(x.n)}">${full(x)}</a><p>${df.length ? df.slice(0, 3).map(q => say1(x, q)).join('. ') + '.' : 'No clear difference in the character table. Compare the notes and the maps.'} Split ${D.ageText(D.mrca([s.n, x.n]))}.</p><p class="soft">${esc(x.d)}</p></div></li>`).join('')}</ul></div>`;
}
function kin(s) {
  const T = DB.tree, under = (k, p) => { while (k >= 0 && k !== p) k = T[k][0]; return k === p; }; let p = T[DB.tip.get(s.n)]?.[0] ?? -1, sis = [];
  while (p >= 0 && !(sis = DB.sp.filter(o => o.n !== s.n && under(DB.tip.get(o.n), p))).length) p = T[p][0]; if (!sis.length) return '';
  const a = o => `<a href="${link(o.n)}">${full(o)}</a>`; return `<div class="sec"><h2>Closest relatives</h2><p>${sis.length <= 4 ? sis.map(a).join(', ') : `A group of ${sis.length} species that includes ${a(sis[0])}`}. Split ${D.ageText({ i: p, age: T[p][1], flag: T[p][2] })}. Only species of the lower 48 are counted.</p></div>`;
}
function voice(s) {
  if (s.g !== 'frog') return ''; const call = DB.calls[s.n] || [];
  return `<div class="sec"><h2>Voice</h2><p>${esc(s.call ? s.call[0].toUpperCase() + s.call.slice(1) + '.' : 'No call is described.')}</p>${call.map(c => `<audio controls preload="none" src="${esc(c[0])}"></audio><p class="small soft">Recorded by <a href="https://www.inaturalist.org/observations/${c[3]}" target="_blank" rel="noopener">${esc(c[2])}</a>, ${D.LIC[c[1]] || esc(c[1])}</p>`).join('')}<p style="margin-top:12px"><a class="btn" href="https://www.pwrc.usgs.gov/frogquiz/index.cfm?fuseaction=main.lookup" target="_blank" rel="noopener">${icon('play')} USGS call lookup</a></p><p class="soft small" style="margin-top:6px">USGS recordings belong to their recordists, so they play on the USGS site. It covers mostly eastern species.</p></div>`;
}
function facts(s) {
  const def = DB.chars[s.g].chars, one = (q, a) => `<div><dt>${esc(q)}</dt><dd>${esc(a)}</dd></div>`;
  return `<dl class="facts">${one('Size', sizeText(s))}${Object.entries(s.t).filter(([c]) => def[c] && c !== 'hab' && c !== 'venom').map(([c, v]) => one(def[c].q.replace(/ \(.*\)/, ''), c === 'rows' ? v.join('/') : v.map(x => K.label(def[c], x)).join(' or '))).join('')}${s.t.hab ? one('Habitat', s.t.hab.map(x => def.hab.states[x]).join(', ')) : ''}</dl>`;
}
const cited = (s, k) => (s.src || []).filter(x => x[2].includes(k)).map(x => `<a href="${esc(x[1])}" target="_blank" rel="noopener">${esc(x[0])}</a>`).join('; ');
function young(s) {
  const own = s.es || s.ls, src = [...new Set([cited(s, 'e'), cited(s, 'l')].filter(Boolean))].join('; ');
  return `<p>${prose(s.e, s.n.split(' ')[0])}</p><p style="margin-top:6px">${prose(s.l, s.n.split(' ')[0])}</p><p class="soft small" style="margin-top:6px">${own ? `${s.es && s.ls ? 'From' : s.ls ? 'Young from' : 'Eggs from'} ${src}.${s.es && s.ls ? '' : ' The rest is typical of the genus, not checked for this species.'}` : `Typical of ${esc(s.n.split(' ')[0])} as a genus, not checked for this species.`}</p>`;
}
const LK = u => u.startsWith('d:') ? 'https://doi.org/' + encodeURI(u.slice(2)) : u, out = (u, t) => u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>` : t;
/* quoted descriptions: public-domain originals and open (CC0) treatments */
function quoted(s, q) {
  const kind = { o: 'The original description', e: 'An early account, not the original description', n: 'The original description', m: 'A later description, from an open paper' }[q.k], g = s.n.split(' ')[0], cut = q.q.length > 760 ? q.q.lastIndexOf('. ', 700) + 1 || 700 : 0;
  const who = [q.by, q.y].filter(Boolean).map(esc).join(', '), a = esc(cut ? q.q.slice(0, cut) : q.q), b = cut ? esc(q.q.slice(cut).trim()) : '';
  return `<div class="quote"><h3>${kind}</h3><p class="paper">${who ? who + '. ' : ''}${out(q.u, `<cite>${esc(q.t)}</cite>`)}${q.j ? '. ' + esc(q.j) : ''}.${q.n ? ' ' + esc(q.n) : ''}</p><blockquote${q.lang ? ` lang="${q.lang === 'French' ? 'fr' : 'la'}"` : ''}>“${a}${cut ? `<span class="more" hidden> ${b}</span>` : ''}<span class="end">${cut ? ' …' : ''}</span>”</blockquote>${cut ? '<button class="btn sm" data-more aria-expanded="false">Read all of it</button>' : ''}<p class="soft small">${q.lic ? `Quoted from the open paper, ${q.lic}. Headings and layout simplified.` : 'mn'.includes(q.k) ? 'Quoted from the open copy at Plazi and GBIF (CC0).' : `${q.lang ? `Partly in ${q.lang}. ` : ''}${q.bad ? 'This scan was hard to read by machine and has many errors, so read the page itself.' : 'Read by machine from the scan, so check spellings and numbers against the page.'}`}</p></div>`;
}
const revised = r => `<div class="rev"><h3>${esc(r.status)}</h3><p>${prose(r.says)}</p><p class="small">${esc(r.who)}, ${r.year}. ${out(r.doi ? 'https://doi.org/' + r.doi : r.url, `<cite>${esc(r.title)}</cite>`)}. ${esc(r.journal)}${r.free ? '. Free to read' : ''}.</p></div>`;
const article = a => `<li>${out(LK(a[4]), esc(a[0]))}<span class="small soft">${[a[1], a[2], a[3]].filter(Boolean).map(x => esc(String(x))).join(', ')}${a[5] ? ' · <b>Free to read</b>' : ''}</span></li>`;
async function literature(s, id) {
  const d = await D.need(`lit/${slug(s.n)}.json`).catch(() => ({ q: [], r: [], a: [] })), e = $('#lit'), f = $('#arts'); if (!e || route()[1] !== id) return;
  const y = +(s.a.match(/\d{4}/) || [0])[0];
  e.innerHTML = `${d.r.length ? `<div class="sec"><h2>Newer revisions</h2>${d.r.map(revised).join('')}<p class="soft small">The app keeps the SSAR name until the checklist changes.</p></div>` : ''}<div class="sec"><h2>In the describers’ words</h2>${d.q.map(q => quoted(s, q)).join('') || `<p class="soft">${y > 1930 ? 'The app found no openly licensed copy of the original description, so it is not quoted here. Look for the paper in the list at the bottom of this page.' : 'No readable scan of the original description was found yet.'}</p>`}</div>`;
  const n = 12, free = d.a.filter(a => a[5]).length; f.innerHTML = `<h2>Research articles</h2>${d.a.length ? `<p class="soft small">${d.a.length} ${d.a.length === 1 ? 'article' : 'articles'}${free === d.a.length ? ', free to read.' : `${free ? `, ${free} marked free to read. The others` : '. The links'} open the publisher’s page, which may show only the summary.`}</p><ol class="arts">${d.a.slice(0, n).map(article).join('')}</ol>${d.a.length > n ? `<button class="btn" data-arts>Show all ${d.a.length}</button>` : ''}` : '<p class="soft">No article with this name in its title was found.</p>'}<p style="margin-top:12px">${out('https://scholar.google.com/scholar?q=' + encodeURIComponent(`"${s.n}"`), 'Search Google Scholar for more')}</p>`;
  const b = $('[data-arts]', f); if (b) b.onclick = () => { $('.arts', f).insertAdjacentHTML('beforeend', d.a.slice(n).map(article).join('')); b.remove(); };
}
async function species(id) {
  const n = id.replace('_', ' '), s = DB.by.get(n), back = `<button class="btn" data-back>${icon('back')} Back</button>`; if (!s) { V.sp.innerHTML = `<div class="bar">${back}</div>${nothing('show')}`; return; }
  const P = DB.photos.p[n] || {}, kinds = [['a', 'Adults'], ['j', 'Young'], ['l', s.g === 'frog' ? 'Tadpoles' : 'Larvae'], ['e', 'Eggs']].filter(([k]) => P[k]?.length), has = DB.ranges.has(n);
  V.sp.innerHTML = `<div class="bar">${back}<button class="btn" data-pick="${esc(n)}" aria-pressed="${S.sel.has(n)}">${S.sel.has(n) ? 'Picked' : 'Pick'}</button></div><div class="body"><div id="slides">${show(s, 24, kinds[0]?.[0] || 'a')}</div><div class="pad">${kinds.length > 1 ? `<div class="kinds">${kinds.map(([k, t], i) => `<button class="chip" data-kind="${k}" aria-pressed="${!i}">${t} (${P[k].length})</button>`).join('')}</div>` : ''}
<div class="names"><h1>${esc(s.c)}</h1><p class="sci">(${esc(s.n)})</p><p class="soft">${esc(s.a)}. ${esc(s.f)}${s.t.venom ? '. <b>Venomous</b>' : ''}</p></div><p class="lead">${prose(s.d, s.n.split(' ')[0])}</p>${S.res ? `<p class="flag"><b>${esc(S.loc.label)}:</b> ${whereText(s)}</p>` : ''}
<div class="duo"><div><div class="sec"><h2>How to identify it</h2>${facts(s)}<p class="soft small" style="margin-top:12px">${cited(s, 'd') ? `Summary at the top from ${cited(s, 'd')}. The table was compiled for this app, so treat it as a guide.` : 'Characters compiled for this app and not yet checked against specimens. Treat them as a guide.'}</p></div>${s.x ? doubles(s) : ''}${similar(s)}</div>
<div><div class="sec"><h2>Range</h2>${has ? `<canvas class="mini" data-mini="${esc(n)}" role="img" aria-label="Range map" style="margin-top:10px"></canvas>` : ''}<p class="soft small" style="margin-top:8px">${srcText(s)}</p></div>${voice(s)}<div class="sec"><h2>${s.g === 'frog' ? 'Eggs and tadpoles' : s.g === 'salamander' ? 'Eggs and larvae' : 'Eggs and young'}</h2>${young(s)}</div>${kin(s)}</div></div>
<div id="lit" class="txt"></div><div class="sec txt" id="bg"></div><div class="sec"><h2>Name and sources</h2><p>Named by ${esc(s.a)}. Names follow the SSAR checklist.</p>${s.ref?.length ? `<ul class="ref">${s.ref.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div><div class="sec txt" id="arts"></div></div></div>`;
  literature(s, id); V.sp.scrollTop = 0; if (has) base().then(() => minis(V.sp));
  const w = (await D.need('background.json').catch(() => ({})))[n], e = $('#bg'); if (!w || !e || route()[1] !== id) return;
  e.innerHTML = `<h2>Background</h2><p>${esc(w.lead)}</p>${[['desc', 'Description'], ['hab', 'Habitat'], ['rep', 'Breeding'], ['ety', 'Name']].filter(([k]) => w[k]).map(([k, t]) => `<details><summary>${t}</summary><p>${esc(w[k])}</p></details>`).join('')}<p class="soft small">Shortened from <a href="${esc(w.u)}" target="_blank" rel="noopener">Wikipedia</a>, CC BY-SA 4.0.</p>`;
}
document.addEventListener('click', e => {
  const k = e.target.closest('[data-kind]'); if (k) { $('#slides').innerHTML = show(DB.by.get(route()[1].replace('_', ' ')), 24, k.dataset.kind); $$('[data-kind]', V.sp).forEach(b => b.setAttribute('aria-pressed', b === k)); }
  const m = e.target.closest('[data-more]'); if (m) { const q = m.parentNode, on = m.getAttribute('aria-expanded') === 'false'; $('.more', q).hidden = !on; $('.end', q).hidden = on; m.setAttribute('aria-expanded', on); m.textContent = on ? 'Show less' : 'Read all of it'; }
  if (e.target.closest('[data-back]')) { if (history.length > 1) history.back(); else location.hash = 'here'; }
});

function about() {
  const n = Object.values(DB.photos.p).reduce((t, p) => t + Object.values(p).reduce((a, b) => a + b.length, 0), 0);
  V.about.innerHTML = `<div class="bar"><button class="btn" data-back>${icon('back')} Back</button></div><div class="body pad txt"><div class="sec"><h1>Sources and limits</h1><p>Herpidex is a free, non-commercial field aid. It narrows down what an animal can be. It does not replace a permit, a voucher, a tissue sample or an expert.</p></div>
<div class="sec"><h2>What to trust, and how far</h2><p><b>Range maps</b> are published maps, redrawn on a grid of about 3 miles and not trimmed or modeled by this app. None comes from iNaturalist. Many USGS maps date from 2001 to 2013, so they can miss places or include places where the species is gone.</p><p><b>Recently split species</b> often have no map of their own. They show spots for specimens in published papers, the older map in pale ink, or a plain note that no published map exists. Lists then use state records from NatureServe, and records within 15 miles.</p><p><b>Characters and sizes</b> were compiled for this app. Where a page names a source for its summary, eggs or young, those facts come from that source. The rest is general knowledge and needs checking.</p><p><b>Dates</b> come from published trees and carry wide error. Dashed joints have no date.</p><p><b>PARCAs</b> shown are only those cleared for public release.</p></div>
<div class="sec"><h2>Data credits</h2><ul class="ref"><li>Names: SSAR, Scientific and Standard English Names of Amphibians and Reptiles of North America North of Mexico</li><li>${[...new Set(DB.sp.map(s => s.r.k === 'map' && s.r.s).filter(Boolean))].map(x => 'Ranges: ' + esc(x)).join('</li><li>')}</li><li>Specimens: tables in Pyron and Beamer 2022 and 2023; specimens cited in papers and type specimens, through GBIF</li><li>State records: NatureServe Explorer</li><li>Eggs and larvae: USGS guides by Gregoire (2005) and by Parmelee, Knutson and Lyon (2002)</li><li>Species descriptions: open papers and Plazi treatments, linked on each species page</li><li>Quoted descriptions: public-domain books and journals scanned by the Internet Archive, and Plazi treatments through GBIF (CC0)</li><li>Research articles: the public links in the Amphibian and Reptile Conservancy document library, Crossref and Europe PMC</li><li>Trees: Portik, Streicher and Wiens 2023, doi 10.1016/j.ympev.2023.107907; Stewart and Wiens 2025; Title and others 2024; Thomson, Spinks and Shaffer 2021; TimeTree</li><li>Ecoregions: US EPA. Watersheds: USGS Watershed Boundary Dataset. Counties and places: US Census Bureau. Rivers: Natural Earth</li><li>PARCAs: Amphibian and Reptile Conservancy</li><li>Geology: Macrostrat, CC BY 4.0</li><li>Photos and calls: iNaturalist observers, each credited on the picture, under the Creative Commons license shown</li><li>Background text: Wikipedia, CC BY-SA 4.0</li></ul><p>${DB.sp.length} species, ${n.toLocaleString('en-US')} photos.</p></div>
<div class="sec"><h2>Look, don’t take</h2><p>Leave rocks and logs as you found them, clean boots and nets between sites, and keep exact spots of rare species to yourself.</p></div></div>`;
}

/* ---------- shell ---------- */
function route() { const [a, b] = location.hash.slice(1).split('/'); return [V[a] ? a : 'here', decodeURIComponent(b || '')]; }
const TABS = [['here', 'Here'], ['key', 'Key'], ['tree', 'Tree'], ['maps', 'Maps']]; let tab = 'here';
function tabs() { const n = S.sel.size; $('#tabs').innerHTML = TABS.map(([k, t]) => `<a href="#${k}" ${tab === k ? 'aria-current="page"' : ''}>${icon(k)}${t}${k === 'key' && n ? `<b aria-label="${n} picked">${n}</b>` : ''}</a>`).join(''); }
function render() {
  const [r, id] = route(); if (TABS.some(t => t[0] === r)) tab = r; for (const k in V) V[k].hidden = k !== r;
  if (r === 'here') { if (!V.here.innerHTML) here(); } else ({ key, tree, maps, sp: () => species(id), about })[r](); bar();
}
let seen = ''; // closing the photo viewer restores the same address: do not redraw then
addEventListener('hashchange', () => { if (location.hash !== seen) { seen = location.hash; render(); } });
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (['tree', 'maps'].includes(route()[0])) render(); }, 200); });
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => { if (['maps', 'sp'].includes(route()[0])) render(); });
V.here.innerHTML = `<div id="boot"><div>${animal('salamander')}<p>Unrolling the maps…</p></div></div>`; tabs();
D.load().then(() => {
  V.here.innerHTML = ''; if (S.loc) locate(S.loc, false); seen = location.hash; render(); window.HX = { S, DB, D, K, locate };
  if (window.Capacitor?.isNativePlatform?.()) import('@capacitor/app').then(({ App }) => App.addListener('backButton', ({ canGoBack }) => { if (canGoBack) history.back(); else App.exitApp(); }));
}).catch(e => { V.here.innerHTML = `<div id="boot"><div><h2>The maps did not load</h2><p>${esc(e.message)}. Close Herpidex and open it again.</p></div></div>`; });
