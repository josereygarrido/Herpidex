// Editor notes: a small tab at the top of every screen. It keeps a picture of the screen with a typed or spoken note, and packs them all for one email.
import { keep, kept, forget, bury, changed } from './keep.js';
import * as Pics from './pics.js';
import { DB } from './data.js';
import { shot, zip, mail, give, isNative } from './device.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), $ = (s, r) => r.querySelector(s);
let db; const open = () => db ??= new Promise((ok, no) => { const r = indexedDB.open('herpidex-notes', 1); r.onupgradeneeded = () => r.result.createObjectStore('n', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (mode, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('n', mode, { durability: 'strict' }), q = f(t.objectStore('n')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); };
export const list = async () => (await run('readonly', s => s.getAll())).sort((a, b) => a.id - b.id);
const save = async n => { n.at = Date.now(); await run('readwrite', s => s.put(n)); changed(); }, drop = async id => { bury(`note:${id}`); await run('readwrite', s => s.delete(id)); changed(); };
/** Puts a note from the backup on this device, or takes off one that was deleted on another. */
export const take = async (n, id) => { await run('readwrite', s => n ? s.put(n) : s.delete(id)); dispatchEvent(new Event('hx:notes')); };
const to = v => { if (v == null) return localStorage.getItem('hx.noteto') || ''; localStorage.setItem('hx.noteto', v); };
export const enabled = v => { if (v == null) return localStorage.getItem('hx.ed') !== '0'; localStorage.setItem('hx.ed', v ? '1' : '0'); const e = document.getElementById('ed'); if (e) e.hidden = !v; };
const when = t => new Date(t).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }), ext = b => /mp4|m4a/.test(b.type) ? 'm4a' : /ogg/.test(b.type) ? 'ogg' : 'webm';
export async function pack(L, place) {
  const F = [], H = L.map((n, i) => { const k = String(i + 1).padStart(2, '0'); if (n.pic) F.push([`${k}-screen.jpg`, n.pic]); if (n.voice) F.push([`${k}-voice.${ext(n.voice)}`, n.voice]); return `<section><h2>${i + 1}. ${esc(n.where)}</h2><p><small>${esc(when(n.id))} · ${esc(n.hash)}</small></p>${n.text ? `<p>${esc(n.text).replace(/\n/g, '<br>')}</p>` : ''}${n.voice ? `<audio controls src="${k}-voice.${ext(n.voice)}"></audio>` : ''}${n.pic ? `<p><img src="${k}-screen.jpg"></p>` : ''}</section>`; });
  return zip([['notes.html', `<!doctype html><meta charset="utf-8"><title>Herpidex notes</title><style>body{font:17px/1.5 sans-serif;max-width:760px;margin:30px auto;padding:0 16px}img{max-width:360px;border:1px solid #999}section{border-bottom:1px solid #ccc;padding:12px 0}</style><h1>Herpidex notes (${L.length})</h1>${H.join('')}${Pics.added().length ? `<h1>Photos added (${Pics.added().length})</h1>${Pics.html()}` : ''}`], ...F, ...Pics.files(place)]);
}
export function mount({ icon, title, say, species, group }) {
  const el = document.createElement('div'); el.id = 'ed'; el.hidden = !enabled(); document.body.append(el); let pic = null, voice = null, rec = null, urls = [], draft = '', busy = null, at = null, hold;
  /* the unsaved note, rewritten as it grows, so a closed app does not lose it */
  const store = () => { clearTimeout(hold); hold = setTimeout(() => { const text = $('textarea[rows="4"]', el)?.value ?? draft; if (at && (text.trim() || voice)) keep('note', { ...at, text, voice, pic }); }, 250); }, clear = () => { clearTimeout(hold); at = null; return forget('note'); };
  const url = b => { const u = URL.createObjectURL(b); urls.push(u); return u; }, free = () => { urls.forEach(URL.revokeObjectURL); urls = []; };
  const tell = t => { const m = $('.em', el); if (m) m.textContent = t; say(t); };
  const small = async () => { busy = null; free(); const n = (await list().catch(() => [])).length; el.className = ''; el.innerHTML = `<button class="tab" aria-label="Write an editor note" aria-expanded="false">${icon('pen')}${n ? `<b>${n}</b>` : ''}</button>`; $('.tab', el).onclick = start; };
  const start = async () => {
    voice = pic = null; draft = ''; at = { where: title(), hash: location.hash || '#here' }; if (isNative()) { el.style.visibility = 'hidden'; await new Promise(r => requestAnimationFrame(() => setTimeout(r, 60))); pic = await shot(); el.style.visibility = ''; return form(); }
    busy = shot(); const me = busy; await form(); const p = await me; if (busy !== me) return; busy = null; pic = p; store(); const np = $('.nopic', el); if (np) { if (pic) { const i = new Image(); i.alt = 'Screenshot'; i.src = url(pic); np.replaceWith(i); } else np.textContent = 'No screenshot'; }
  };
  const mic = async () => {
    if (rec) { rec.stop(); return; } draft = $('textarea', el).value;
    try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }), C = []; rec = new MediaRecorder(s); const type = () => ({ type: rec?.mimeType || 'audio/webm' }); rec.ondataavailable = e => { if (e.data.size) { C.push(e.data); if (rec && at) { voice = new Blob(C, type()); store(); } } }; rec.onstop = () => { s.getTracks().forEach(t => t.stop()); draft = $('textarea', el)?.value ?? draft; voice = new Blob(C, { type: rec.mimeType || 'audio/webm' }); rec = null; store(); if (el.className) form(); }; rec.start(2000); $('[data-mic]', el).innerHTML = `${icon('stop')} Stop`; tell('Recording…'); }
    catch { rec = null; tell('The microphone is blocked. Allow it for Herpidex in settings, or type the note.'); }
  };
  async function form() {
    free(); const n = (await list().catch(() => [])).length; el.className = 'open';
    el.innerHTML = `<div class="box2" role="dialog" aria-label="Editor note"><div class="r1"><b>${esc(at?.where || title())}</b><button data-shut aria-label="Close">${icon('x')}</button></div><div class="r2">${pic ? `<img src="${url(pic)}" alt="Screenshot">` : `<span class="nopic">${busy ? 'Taking the picture…' : 'No screenshot'}</span>`}<textarea rows="4" placeholder="Your note" aria-label="Your note">${esc(draft)}</textarea></div>${voice ? `<audio controls src="${url(voice)}"></audio>` : ''}<div class="chips"><button class="btn full" data-save>Save</button><button class="btn" data-mic>${icon('mic')} ${voice ? 'Record again' : 'Voice'}</button><button class="btn" data-list>Notes (${n})</button><button class="btn" data-pics>Pics needed</button></div><p class="em small" role="status"></p></div>`;
    $('textarea', el).focus({ preventScroll: true }); $('textarea', el).oninput = store; $('[data-shut]', el).onclick = () => { clear(); rec?.stop(); small(); }; $('[data-mic]', el).onclick = mic; $('[data-list]', el).onclick = () => { rec?.stop(); all(); }; $('[data-pics]', el).onclick = () => { draft = $('textarea', el).value; rec?.stop(); pics(); };
    $('[data-save]', el).onclick = async () => { const text = $('textarea', el).value.trim(); if (rec) return tell('Stop the recording first.'); if (!text && !voice) return tell('Type or record a note first.'); if (busy) { const w = busy; tell('Taking the picture…'); pic = await w; busy = null; } try { await save({ id: Date.now(), ...at, text, voice, pic }); await clear(); say('Note saved'); small(); } catch { tell('This device has no room to save the note.'); } };
  }
  /* the table of missing photos, for the species in play or for all of them */
  function pics(every = !species().length) {
    free(); el.className = 'open'; el.innerHTML = `<div class="box2" role="dialog" aria-label="Pics needed"><div class="r1"><b>Pics needed</b><button data-shut aria-label="Close">${icon('x')}</button></div><div class="two"><button data-ev="" aria-pressed="${!every}">Species in play</button><button data-ev="1" aria-pressed="${every}">All species</button></div><div class="pt"></div><div class="chips"><button class="btn full" data-list>Export</button></div></div>`;
    Pics.table($('.pt', el), every ? DB.sp : species(), { icon, say, group }); el.querySelectorAll('[data-ev]').forEach(b => { b.onclick = () => pics(!!b.dataset.ev); }); $('[data-shut]', el).onclick = () => { clear(); small(); }; $('[data-list]', el).onclick = all;
  }
  async function all() {
    free(); const L = await list(), P = Pics.added().length; el.className = 'open';
    el.innerHTML = `<div class="box2" role="dialog" aria-label="Editor notes"><div class="r1"><b>Notes (${L.length})</b><button data-shut aria-label="Close">${icon('x')}</button></div><ul class="nl">${L.map(n => `<li>${n.pic ? `<a href="${url(n.pic)}" target="_blank"><img src="${url(n.pic)}" alt="Screenshot"></a>` : ''}<div><b>${esc(n.where)}</b><small>${esc(when(n.id))}</small><textarea rows="2" data-t="${n.id}" aria-label="Note text">${esc(n.text)}</textarea>${n.voice ? `<audio controls src="${url(n.voice)}"></audio>` : ''}</div><button data-del="${n.id}" aria-label="Delete this note">${icon('x')}</button></li>`).join('') || '<li>No notes yet.</li>'}</ul><p>${P} ${P === 1 ? 'photo' : 'photos'} added. <button class="btn" data-pics>Pics needed</button></p>${L.length || P ? `${Pics.located() ? '<label class="keep"><input type="checkbox" data-place> Keep the location stored in photos</label>' : ''}<label class="to">Send to<input type="email" value="${esc(to())}" placeholder="Email address" autocomplete="email"></label><div class="chips"><button class="btn full" data-send>Email all</button><button class="btn" data-file>Save file</button>${L.length ? '<button class="btn" data-clear2>Delete all notes</button>' : ''}</div>` : ''}<p class="em small" role="status"></p></div>`;
    $('[data-shut]', el).onclick = small; $('[data-pics]', el).onclick = () => pics(); const place = () => !!$('[data-place]', el)?.checked; el.querySelectorAll('[data-del]').forEach(b => { b.onclick = async () => { await drop(+b.dataset.del); all(); }; }); el.querySelectorAll('[data-t]').forEach(t => { t.onchange = async () => { const n = L.find(x => x.id === +t.dataset.t); n.text = t.value.trim(); await save(n); }; });
    if (!L.length && !P) return; const name = `herpidex-notes-${new Date().toISOString().slice(0, 10)}.zip`; $('[data-file]', el).onclick = async () => { try { await give(name, await pack(await list(), place())); } catch (e) { tell(`Not saved: ${e.message}`); } };
    $('[data-send]', el).onclick = async () => { const i = $('.to input', el), a = i.value.trim(); if (!a || !i.checkValidity()) return tell('Enter the email address to send to.'); to(a); try { await mail(a, `Herpidex notes (${L.length + P})`, `${L.length} notes and ${P} photos from Herpidex. Unzip the file and open notes.html.`, name, await pack(await list(), place())); tell('Your email app has the notes. Press send there.'); } catch (e) { tell(`No email app opened: ${e.message}. Use “Save file”.`); } };
    let sure = false; if (L.length) $('[data-clear2]', el).onclick = async e => { if (!sure) { sure = true; e.target.textContent = 'Really delete all?'; return; } for (const n of L) await drop(n.id); all(); };
  }
  addEventListener('hx:notes', () => { if (!el.className) small(); });
  kept('note').then(k => { if (!k || !enabled()) return small(); at = { where: k.where, hash: k.hash }; ({ text: draft, voice, pic } = k); form(); say('Your unsaved note is back'); });
}
