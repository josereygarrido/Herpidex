// Words that must outlive the app. Android can close it at any moment, for example when Google Play services updates, and the web view may hold
// localStorage back for some seconds. A strict IndexedDB write is on the disk when it finishes.
let db; const open = () => db ??= new Promise((ok, no) => { const r = indexedDB.open('herpidex-keep', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(r.error); }; });
const run = async (mode, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('k', mode, { durability: 'strict' }), q = f(t.objectStore('k')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };
export const keep = (k, v) => globalThis.indexedDB ? run('readwrite', s => s.put(v, k)).catch(e => console.warn('not kept', k, e)) : Promise.resolve();
export const kept = k => globalThis.indexedDB ? run('readonly', s => s.get(k)).catch(() => null) : Promise.resolve(null);
export const forget = k => globalThis.indexedDB ? run('readwrite', s => s.delete(k)).catch(() => { }) : Promise.resolve();
/* What was deleted and when, so that a backup does not bring it back. */
const GONE = 'hx.gone', read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
export const gone = () => read(GONE) || {};
export const bury = (id, t = Date.now()) => localStorage.setItem(GONE, JSON.stringify({ ...gone(), [id]: t }));
export const setGone = g => localStorage.setItem(GONE, JSON.stringify(g));
/** Says that a record changed. The backup listens when it is on. */
export const changed = () => globalThis.dispatchEvent?.(new Event('hx:changed'));
