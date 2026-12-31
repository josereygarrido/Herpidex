// Sign in with Google, for a backup in the person's own Drive. The app does the same without it.
import { registerPlugin } from '@capacitor/core';
import { drive, sync, wipe } from './sync.js';
import { isNative } from './device.js';
/** The button shows only in builds signed with the key that Google knows. */
export const MODE = import.meta.env?.VITE_GOOGLE || '';
export const offered = () => MODE === 'test' || MODE === '1' && isNative();
const KEY = 'hx.acct', get = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, set = o => localStorage.setItem(KEY, JSON.stringify({ ...get(), ...o }));
export const on = () => offered() && get().on === true;
let plug, busy = null, again = false, note = '', ui = { say() { }, done() { } };
const google = () => plug ??= registerPlugin('Google');
const token = ask => async old => { if (MODE === 'test') return globalThis.hxToken({ ask, old }); return (await google().token({ ask, old: old || '' })).token; };
const paint = () => document.querySelectorAll('[data-backup]').forEach(e => { e.innerHTML = inner(); });
async function go(ask) {
  if (busy) { again = true; return busy; }
  busy = (async () => {
    const D = drive(token(ask)); note = 'Backing up…'; paint();
    try {
      const r = await sync(D, get().linked); if (ask) set({ on: true, who: await D.who().catch(() => '') }); if (!get().on) return; set({ linked: r.linked, at: Date.now() }); note = r.missing ? `${r.missing} ${r.missing === 1 ? 'file is' : 'files are'} missing from the backup.` : ''; ui.done(r); if (ask) ui.say('Signed in and backed up');
    } catch (e) { note = e.code === 'cancelled' ? '' : e.code === 'offline' ? 'No connection. The backup will wait.' : `${e.code === 'signin' ? 'Sign in again to go on backing up' : `Backup stopped: ${e.message}`}.`; if (e.code === 'signin' && !get().ask) { set({ ask: true }); if (!ask) hello(true); } if (ask) { ui.say(note); throw e; } }
  })().finally(() => { busy = null; paint(); if (again) { again = false; if (on()) soon(); } });
  return busy;
}
let hold; const soon = () => { if (!on() || get().ask) return; clearTimeout(hold); hold = setTimeout(() => go(false).catch(() => { }), 4000); };
const G = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
const button = `<button class="btn goog" data-bk="in">${G} Sign in with Google</button>`, what = 'Backs up your life list, picks, current place, editor notes and added photos to your own Google Drive, with exact coordinates. Only Herpidex can read that folder. Records on this phone join the ones in your backup.';
function inner() {
  const a = get(), t = a.at && new Date(a.at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
  return a.on ? `<h2>Backup</h2><p>${a.who ? `${a.who.replace(/[<>&"]/g, '')}. ` : ''}${t ? `Last backup ${t}.` : ''}</p>${note ? `<p class="small" role="status">${note.replace(/[<>&]/g, '')}</p>` : ''}<div class="chips">${a.ask ? button : `<button class="btn" data-bk="now" ${busy ? 'disabled' : ''}>Back up now</button>`}<button class="btn" data-bk="out">Sign out</button><button class="btn" data-bk="wipe" ${busy ? 'disabled' : ''}>Delete backup</button></div><p class="small soft">Records stay on this phone when you sign out.</p>`
    : `<h2>Backup</h2><p>${what}</p>${note ? `<p class="small" role="status">${note.replace(/[<>&]/g, '')}</p>` : ''}<div class="chips">${busy ? '<button class="btn" disabled>Signing in…</button>' : button}</div>`;
}
export const card = () => offered() ? `<div class="sec" data-backup>${inner()}</div>` : '';
const signIn = async () => { await go(true); set({ ask: false }); paint(); };
/** Offers sign-in on first start, and again when Google has ended it. */
function hello(back) {
  document.getElementById('hello')?.remove(); const d = document.createElement('div'); d.id = 'hello'; const t = back ? 'Sign in again' : 'Keep your records';
  d.innerHTML = `<div class="box2" role="dialog" aria-modal="true" aria-label="${t}"><h2>${t}</h2><p>${back ? 'Google ended the sign-in for your backup. Everything is still on this phone, and new records join the backup once you sign in.' : what}</p><div class="chips">${button}<button class="btn" data-bk="${back ? 'later' : 'skip'}">${back ? 'Later' : 'Continue without signing in'}</button></div><p class="small" role="status"></p></div>`; document.body.append(d); d.querySelector('button').focus();
}
export function mount(o) {
  if (!offered()) return; ui = o;
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-bk]'); if (!b) return; const k = b.dataset.bk, box = document.getElementById('hello');
    if (k === 'later') { box?.remove(); return; }
    if (k === 'skip') { set({ on: false, seen: true }); box?.remove(); return; }
    if (k === 'in') { if (box) { b.disabled = true; box.querySelector('[role=status]').textContent = 'Signing in…'; } try { await signIn(); set({ seen: true }); box?.remove(); } catch { if (box) { b.disabled = false; box.querySelector('[role=status]').textContent = note; } } }
    if (k === 'now') go(false).catch(() => { });
    if (k === 'out') { set({ on: false, linked: '', who: '', at: 0, ask: false }); note = ''; paint(); if (MODE === '1') google().forget().catch(() => { }); o.done({}); }
    if (k === 'wipe') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Really delete it?'; return; } b.disabled = true; try { await busy?.catch(() => { }); clearTimeout(hold); await wipe(drive(token(true))); set({ on: false, linked: '', who: '', at: 0 }); note = 'Backup deleted. Your records are still on this phone.'; } catch (x) { note = `Not deleted: ${x.message}.`; } paint(); o.done({}); }
  });
  addEventListener('hx:changed', soon); addEventListener('online', soon); document.addEventListener('visibilitychange', () => { if (!document.hidden) soon(); }); if (on() && !get().ask) soon();
  if (!get().seen && !get().on) hello(); else if (on() && get().ask) hello(true);
}
