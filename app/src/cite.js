// Citations: which paper supports a character, shown on hover with a mouse and on tap with a finger.
import { DB } from './data.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const TREES = {
  frog: ['Portik, Streicher and Wiens 2023', 'Frog phylogeny: A time-calibrated, species-level tree based on hundreds of loci and 5,242 species', 'Molecular Phylogenetics and Evolution 188', 'https://doi.org/10.1016/j.ympev.2023.107907'],
  salamander: ['Stewart and Wiens 2025', 'A time-calibrated salamander phylogeny including 765 species and 503 genes', 'Molecular Phylogenetics and Evolution', 'https://doi.org/10.1016/j.ympev.2024.108272'],
  squamate: ['Title and others 2024', 'The macroevolutionary singularity of snakes', 'Science 383', 'https://doi.org/10.1126/science.adh2449'],
  turtle: ['Thomson, Spinks and Shaffer 2021', 'A global phylogeny of turtles reveals a burst of climate-associated diversification on continental margins', 'PNAS 118', 'https://doi.org/10.1073/pnas.2012215118'],
  time: ['Kumar and others 2022', 'TimeTree 5: an expanded resource for species divergence times', 'Molecular Biology and Evolution 39', 'https://doi.org/10.1093/molbev/msac174'],
};
const TREE_OF = { frog: 'frog', salamander: 'salamander', lizard: 'squamate', snake: 'squamate', turtle: 'turtle', crocodilian: 'time', caecilian: 'time' };
export const treeFor = (...g) => TREES[new Set(g.map(x => TREE_OF[x])).size > 1 ? 'time' : TREE_OF[g[0]]];
const a = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`;
/** Reference line: linked title, plus the DOI and a search for free copies when the link is a publisher's page. */
export function refLine([who, title, where, url]) {
  const doi = url.match(/doi\.org\/(.+)$/)?.[1], t = title || who; return `${title && who ? esc(who) + '. ' : ''}${url ? a(url, `<cite>${esc(t)}</cite>`) : `<cite>${esc(t)}</cite>`}${where ? `. ${esc(where)}` : ''}${doi ? `. ${a(url, 'doi:' + esc(decodeURIComponent(doi)))}${/zenodo|journal\.pone|peerj|zookeys/.test(doi) ? '' : ` · ${a('https://scholar.google.com/scholar?q=' + encodeURIComponent(title ? `"${title}"` : who), 'Find a free copy')}`}` : ''}`;
}
/** Species accounts to check against, for characters no paper is tied to yet. */
export function accounts(s) {
  const [g, e] = s.n.split(' '), amph = ['frog', 'salamander', 'caecilian'].includes(s.g), o = [amph ? ['AmphibiaWeb', `https://amphibiaweb.org/cgi/amphib_query?where-genus=${g}&where-species=${e}`] : ['Reptile Database', `https://reptile-database.reptarium.cz/species?genus=${g}&species=${e}`]];
  const u = DB.status?.sp[s.n]?.u; if (u) o.push(['NatureServe Explorer', 'https://explorer.natureserve.org' + u]); return o.map(([t, l]) => a(l, t)).join(', ');
}
export const proof = (n, ch, st) => (DB.cite.sp[n]?.[ch] || []).filter(e => st == null || e[0] === st);
const said = (n, ch, st) => { const d = DB.chars[DB.by.get(n).g].chars[ch]; return `${d.q.replace(/\s*\(.*?\)|\?.*$/g, '')}: ${d.states?.[st] ?? st}`; };
const entry = (n, e, ch) => {
  const s = DB.by.get(n), [st, i, words, kind, of] = e, w = words ? esc(words) : esc(said(n, ch, st)), as = of ? `, as <i>${esc(of)}</i>` : '';
  const how = kind === 3 ? `${as}: ${w}. The account describes the whole animal and says nothing against it.` : kind === 2 ? `, for ${esc(of || 'its family')}: ${words ? `“${w}”` : w}` : kind ? `${as}: “${w}”` : `${as}: ${w}`;
  return `<li><b>${esc(s.c)}</b> (<i>${esc(n)}</i>)${how}<br>${refLine(DB.cite.src[i])}</li>`;
};
/** Body of the citation card for one answer: papers for up to four species in play, or where to check. */
export function body(ch, st, list, label) {
  const got = list.flatMap(n => proof(n, ch, st).map(e => [n, e])), shown = got.slice(0, 4), s = DB.by.get(list[0]);
  return `<p class="ct">${esc(label)}</p>${shown.length ? `<ul>${shown.map(x => entry(...x, ch)).join('')}</ul>${got.length > 4 ? `<p class="soft">Papers cover ${got.length} of the ${list.length} species.</p>` : ''}` : `<p><b>No source found.</b> The papers, books and species accounts searched in December 2026 do not state it, so treat it as unconfirmed.</p>${s ? `<p>Check ${accounts(s)}</p>` : ''}`}`;
}
/** The paper behind a species the published tree leaves out. */
export const placed = n => { const r = DB.cite.rel?.[n], s = DB.by.get(n); return r == null ? '' : `<p class="cites">${esc(s.c)} (<i>${esc(n)}</i>): ${r ? `“${esc(r[1])}” ${refLine(DB.cite.src[r[0]])}` : 'no paper was found that settles its place. Searched December 2026.'}</p>`; };
const CARDS = []; export const clearCards = () => { CARDS.length = 0; };
/** Attributes that make any element show a citation card; `make` builds the HTML when it opens. */
export const card = make => `data-cite="${CARDS.push(make) - 1}"`;
export const mark = (make, has) => `<button class="src${has ? '' : ' un'}" ${card(make)} aria-label="${has ? 'Source' : 'No source found'}">${has ? 'Source' : 'No source found'}</button>`;
let box, tm, from;
const shut = () => { clearTimeout(tm); if (box) box.hidden = true; from = null; };
function open(el) {
  const make = CARDS[+el.dataset.cite]; if (!make) return; if (!box) { box = document.createElement('div'); box.id = 'cite'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Source'); document.body.append(box); box.onpointerenter = () => clearTimeout(tm); box.onpointerleave = e => { if (e.pointerType === 'mouse') tm = setTimeout(shut, 250); }; }
  (document.querySelector('dialog[open]') || document.body).append(box); from = el; box.innerHTML = make(); box.hidden = false; const r = el.getBoundingClientRect(), w = Math.min(380, innerWidth - 20); box.style.width = w + 'px'; const h = box.offsetHeight, below = r.bottom + h + 12 < innerHeight;
  box.style.left = Math.max(10, Math.min(innerWidth - w - 10, r.left)) + 'px'; box.style.top = Math.max(10, below ? r.bottom + 6 : r.top - h - 6) + 'px';
}
document.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const t = e.target.closest?.('[data-cite]'); if (t) { clearTimeout(tm); if (t !== from) tm = setTimeout(() => open(t), 180); } else if (from && !e.target.closest?.('#cite')) { clearTimeout(tm); tm = setTimeout(shut, 250); } });
document.addEventListener('click', e => { const tap = e.target.closest('[data-tap]'); if (tap && (from !== tap || box.hidden)) { e.preventDefault(); e.stopPropagation(); open(tap); return; } const b = e.target.closest('button[data-cite]'); if (b) { e.preventDefault(); e.stopPropagation(); if (from === b && !box.hidden && e.detail && matchMedia('(hover:none)').matches) shut(); else open(b); } else if (!e.target.closest('#cite')) shut(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') shut(); }); addEventListener('hashchange', shut); document.addEventListener('scroll', e => { if (box && !box.hidden && !box.contains(e.target)) shut(); }, true);
