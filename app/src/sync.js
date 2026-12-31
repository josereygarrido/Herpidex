// The backup: one list of records and one file for each picture or recording, in the hidden Herpidex folder of the person's own Google Drive.
// Phones only ever add to it. A record leaves the backup when a person deletes it, never because a phone does not have it.
import * as Life from './life.js';
import * as Notes from './notes.js';
import * as Pics from './pics.js';
import { gone, setGone } from './keep.js';
export const INDEX = 'herpidex.json', V = 1;
const API = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files';
const raw = k => { try { return JSON.parse(localStorage.getItem('hx.' + k)); } catch { return null; } };

/* ---- merging ---- */
const same = x => JSON.stringify([x.n || x.t || '', x.w || '', x.d || '', x.lat ?? '', x.lng ?? '', x.who || '', x.note || '']);
const newest = (a, b, key) => { const m = new Map(); for (const x of [...b, ...a]) { const o = m.get(x[key]); if (!o || (x.at || 0) >= (o.at || 0)) m.set(x[key], x); } return [...m.values()].sort((p, q) => p[key] < q[key] ? -1 : 1); };
/** Joins two sets of records. `first` is true when this phone meets this backup for the first time: then the picks of both are kept. */
export function merge(a, b, first) {
  const g = { ...b.gone }; for (const [k, t] of Object.entries(a.gone || {})) g[k] = Math.max(t, g[k] || 0);
  // the same entry imported on two phones has two ids: keep one of them
  const A = new Set((a.life || []).map(x => x.id)), B = new Map((b.life || []).map(x => [x.id, x])), byText = new Map(); for (const x of B.values()) if (!A.has(x.id) && !g[`life:${x.id}`]) byText.set(same(x), x.id);
  for (const x of a.life || []) if (!B.has(x.id) && !g[`life:${x.id}`]) { const o = byText.get(same(x)); if (o) { byText.delete(same(x)); g[`life:${o < x.id ? x.id : o}`] = Date.now(); } }
  const life = newest(a.life || [], b.life || [], 'id').filter(x => !g[`life:${x.id}`]), notes = newest(a.notes || [], b.notes || [], 'id').filter(x => !g[`note:${x.id}`]), pics = newest(a.pics || [], b.pics || [], 'id').filter(x => x.at > (g[`pic:${x.id}`] || 0));
  const late = (k, t) => (a[t] || 0) >= (b[t] || 0) ? [a[k] ?? b[k] ?? null, a[t] || b[t] || 0] : [b[k], b[t]];
  let [sel, selT] = late('sel', 'selT'), [loc, locT] = late('loc', 'locT'); if (first) { sel = [...new Set([...a.sel || [], ...b.sel || []])]; if (a.loc) [loc, locT] = [a.loc, Math.max(a.locT || 0, b.locT || 0)]; }
  return { v: V, life, notes, pics, gone: g, sel: sel || [], selT, loc, locT };
}
/** The files the backup needs for these records. */
export const wants = x => new Map([...x.notes.flatMap(n => [n.pic && [`note-${n.id}-pic`, { note: n.id, part: 'pic', type: n.pic }], n.voice && [`note-${n.id}-voice`, { note: n.id, part: 'voice', type: n.voice }]]), ...x.pics.flatMap(p => [[`pic-${p.at}-${p.id}`, { pic: p.id, part: 'pic', type: 'image/jpeg' }], p.raw && [`pic-${p.at}-${p.id}-raw`, { pic: p.id, part: 'raw', type: 'image/jpeg' }]])].filter(Boolean));
/** Files of records that were deleted or replaced. Any other unknown file stays: another phone may be sending it now. */
export function stale(names, x) {
  const w = wants(x), at = new Map(x.pics.map(p => [p.id, p.at]));
  return names.filter(n => { if (w.has(n)) return false; let m = n.match(/^note-(\d+)-/); if (m) return !!x.gone[`note:${m[1]}`]; m = n.match(/^pic-(\d+)-(.+?)(-raw)?$/); return !!m && (+m[1] <= (x.gone[`pic:${m[2]}`] || 0) || +m[1] < (at.get(m[2]) || 0)); });
}
const noteMeta = n => ({ id: n.id, at: n.at || n.id, where: n.where, hash: n.hash, text: n.text, pic: n.pic?.type || (n.pic ? 'image/jpeg' : ''), voice: n.voice?.type || (n.voice ? 'audio/webm' : '') }), picMeta = p => ({ id: p.id, at: p.at, by: p.by, raw: !!p.raw });
async function here() { const notes = await Notes.list(), pics = Pics.added(); return { v: V, life: Life.all(), notes: notes.map(noteMeta), pics: pics.map(picMeta), gone: gone(), sel: raw('sel') || [], selT: raw('sel.t') || 0, loc: raw('loc'), locT: raw('loc.t') || 0, _n: new Map(notes.map(n => [n.id, n])), _p: new Map(pics.map(p => [p.id, p])) }; }
const bare = x => { const { _n, _p, ...r } = x; return JSON.stringify(r); };

/* ---- Google Drive ---- */
export class Fail extends Error { constructor(m, code) { super(m); this.code = code; } }
export function drive(token) {
  let tok;
  const call = async (url, o = {}, again = true) => {
    tok ??= await token(); let r; try { r = await fetch(url, { ...o, headers: { ...o.headers, Authorization: `Bearer ${tok}` } }); } catch { throw new Fail('No connection to Google Drive', 'offline'); }
    if (r.status === 401 && again) { const old = tok; tok = null; tok = await token(old); return call(url, o, false); }
    if (!r.ok) { const e = (await r.json().catch(() => ({}))).error || {}, why = e.errors?.[0]?.reason || ''; throw new Fail(why === 'storageQuotaExceeded' ? 'Your Google storage is full' : r.status === 401 ? 'Google asks you to sign in again' : e.message || `Google Drive answered ${r.status}`, r.status === 401 ? 'signin' : String(r.status)); }
    return r;
  };
  return {
    call,
    async list() { const F = []; let p = ''; do { const j = await (await call(`${API}?spaces=appDataFolder&pageSize=1000&orderBy=createdTime&fields=nextPageToken,files(id,name)${p && `&pageToken=${encodeURIComponent(p)}`}`)).json(); F.push(...j.files); p = j.nextPageToken || ''; } while (p); return F; },
    get: id => call(`${API}/${id}?alt=media`),
    /** Sends a file in one go, or in Google's two-step way above its 5 MB limit. */
    async put(name, blob, id) {
      const meta = JSON.stringify(id ? {} : { name, parents: ['appDataFolder'] }), url = `${UP}${id ? '/' + id : ''}`, method = id ? 'PATCH' : 'POST', type = blob.type || 'application/octet-stream';
      if (blob.size < 4e6) { const b = 'hx' + crypto.randomUUID(); return (await call(`${url}?uploadType=multipart&fields=id`, { method, headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body: new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${b}\r\nContent-Type: ${type}\r\n\r\n`, blob, `\r\n--${b}--`]) })).json(); }
      const to = (await call(`${url}?uploadType=resumable&fields=id`, { method, headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': type }, body: meta })).headers.get('Location'); if (!to) throw new Fail('Google Drive gave no place for a large file', 'large');
      return (await call(to, { method: 'PUT', headers: { 'Content-Type': type }, body: blob })).json();
    },
    del: id => call(`${API}/${id}`, { method: 'DELETE' }).catch(e => { if (e.code !== '404') throw e; }),
    who: async () => (await (await call('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)')).json()).user?.emailAddress || '',
  };
}

/** Brings this phone and the backup together. Returns what changed here and what the backup still lacks. */
export async function sync(D, linked) {
  const F = await D.list(), idx = F.filter(f => f.name === INDEX), docs = [];
  for (const f of idx) { let j; try { j = await (await D.get(f.id)).json(); } catch (e) { if (e instanceof Fail) throw e; throw new Fail('The backup is damaged, so it was left as it is', 'damaged'); } if (!(j?.v <= V) || !Array.isArray(j.life)) throw new Fail(j?.v > V ? 'The backup is from a newer Herpidex. Update the app' : 'The backup is damaged, so it was left as it is', 'damaged'); docs.push(j); }
  const there = docs.length ? docs.reduce((a, b) => merge(a, b, false)) : null, first = !!there && linked !== idx[0].id, files = new Map(F.map(f => [f.name, f.id])), at = there || { life: [], notes: [], pics: [], gone: {} };
  // fetch what this phone lacks before touching anything here
  let me = await here(), all = merge(me, at, first), missing = 0; const have = wants(me), got = new Map();
  for (const [name, w] of wants(all)) if (!have.has(name)) { const id = files.get(name); if (!id) { missing++; continue; } const b = await (await D.get(id)).blob(); got.set(name, new Blob([b], { type: w.type })); }
  // records may have changed meanwhile: read them again, then write
  me = await here(); all = merge(me, at, first); const hold = wants(me), ready = (w => n => [...wants({ notes: w === 'n' ? [n] : [], pics: w === 'p' ? [n] : [] }).keys()].every(k => got.has(k) || hold.has(k)));
  let news = 0; const mine = new Set(me.life.map(x => x.id));
  if (JSON.stringify(all.life) !== JSON.stringify(newest(me.life, [], 'id'))) { news += all.life.filter(x => !mine.has(x.id)).length; Life.set(all.life); } setGone(all.gone);
  for (const n of all.notes) { const o = me._n.get(n.id); if (o && (o.at || o.id) >= n.at || !ready('n')(n)) continue; const f = p => n[p] ? got.get(`note-${n.id}-${p}`) || o?.[p] : null; await Notes.take({ id: n.id, at: n.at, where: n.where, hash: n.hash, text: n.text, pic: f('pic'), voice: f('voice') }); news++; }
  for (const id of me._n.keys()) if (all.gone[`note:${id}`]) await Notes.take(null, id);
  for (const p of all.pics) { const o = me._p.get(p.id); if (o && o.at >= p.at || !ready('p')(p)) continue; const k = `pic-${p.at}-${p.id}`; await Pics.take({ id: p.id, at: p.at, by: p.by, pic: got.get(k), raw: got.get(k + '-raw') || null }); news++; }
  for (const p of me._p.values()) if (p.at <= (all.gone[`pic:${p.id}`] || 0)) await Pics.take(null, p.id);
  // pictures and sound first, then the list that names them
  for (const [name, w] of wants(all)) { if (files.has(name)) continue; const r = w.note ? me._n.get(w.note) : me._p.get(w.pic), b = r?.[w.part]; if (b) files.set(name, (await D.put(name, b)).id); }
  const text = bare(all); let id = idx[0]?.id; if (!there || idx.length > 1 || text !== bare(docs[0])) id = (await D.put(INDEX, new Blob([text], { type: 'application/json' }), id)).id || id;
  for (const f of idx.slice(1)) await D.del(f.id); for (const n of stale([...files.keys()], all)) await D.del(files.get(n));
  return { linked: id, news, missing, first, sel: all.sel, loc: all.loc };
}
export async function wipe(D) { for (const f of await D.list()) await D.del(f.id); }
