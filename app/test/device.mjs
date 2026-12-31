// Drives the installed app on an emulator: node test/device.mjs herpidex.apk shots
import { _android } from 'playwright-core'; import { execFileSync } from 'node:child_process'; import { mkdirSync } from 'node:fs'; import assert from 'node:assert/strict';
const [apk, out] = process.argv.slice(2), adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', timeout: 90000 }), wait = ms => new Promise(r => setTimeout(r, ms)), PK = 'org.herpidex.app'; mkdirSync(out, { recursive: true });
const shot = n => execFileSync('sh', ['-c', `adb exec-out screencap -p > "${out}/${n}.png"`]);
const t0 = Date.now(), step = s => console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s: ${s}`), tryAdb = (...a) => { try { return adb(...a); } catch (e) { return String(e.message).slice(0, 300); } };
setTimeout(() => { console.error('gave up after 9 minutes'); try { shot('x-timeout'); } catch { } console.error(tryAdb('logcat', '-d', '-t', '150', '*:W')); process.exit(1); }, 540000).unref();
// Say why the app went away: its own errors, and what the system did to it
const why = e => { console.error(e); try { shot('x-failed'); } catch { } console.error(tryAdb('logcat', '-d', '-t', '6000').split('\n').filter(l => /AndroidRuntime|Fatal|ActivityManager: (Killing|Process|Force)|herpidex.*(relaunch|died)|WebViewUpdate|RenderProcess|Config changes/i.test(l)).slice(-60).map(l => l.slice(0, 260)).join('\n')); process.exit(1); };
process.on('uncaughtException', why); process.on('unhandledRejection', why);
const engine = tryAdb('shell', 'dumpsys', 'webviewupdate').match(/Current WebView package.*?([\d.]+)\)/)?.[1]; step('web view: ' + engine);
adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1'); // the emulator's own "isn't responding" boxes would swallow key presses
adb('install', '-r', '-g', apk); step('installed');
// On its first start Android 12 and later restarts every open screen once, when it applies the wallpaper colors
for (let i = 0; i < 20 && engine && parseInt(engine) >= 108 && !tryAdb('shell', 'cmd', 'overlay', 'list').includes('[x] com.android.systemui:accent'); i++) await wait(2000); step('settled');
// A new emulator also updates Google Play services once, and Android then closes every app whose web view has used its fonts. Start after that.
{ let pid = '', same = 0; for (let i = 0; i < 50 && same < 10; i++) { const now = tryAdb('shell', 'pidof', 'com.google.android.gms.persistent').trim(); same = now && now === pid ? same + 1 : 0; pid = now; await wait(3000); } step(`Play services steady: ${same >= 10}`); }
 adb('shell', 'settings', 'put', 'secure', 'location_mode', '3'); adb('emu', 'geo', 'fix', '-83.197', '35.053'); adb('shell', 'am', 'start', '-W', '-n', `${PK}/.MainActivity`);
step('started');
if (parseInt(engine) < 108) { // too old to run the app: it must say so instead of showing a blank page
  let ui = ''; for (let i = 0; i < 12 && !ui.includes('Android System WebView'); i++) { await wait(3000); tryAdb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml'); ui = tryAdb('shell', 'cat', '/sdcard/ui.xml'); }
  shot('1-update-needed'); assert.ok(ui.includes('Android System WebView'), 'no update message on an old web view'); step('update message shown'); process.exit(0);
}
const [d] = await _android.devices(); step('connected'); d.setDefaultTimeout(60000); const view = await d.webView({ pkg: PK }), p = await view.page(), errs = []; step('attached'); p.on('pageerror', e => errs.push(String(e)));
// Which programs hold the Play services font provider: Android closes them when Play services restarts
const holders = () => { const L = tryAdb('shell', 'dumpsys', 'activity', 'providers').split('\n'), i = L.findIndex(l => /ContentProviderRecord.*FontsProvider/.test(l)); if (i < 0) return []; const E = L.findIndex((l, j) => j > i && /^\s*\* ContentProviderRecord/.test(l)); return L.slice(i, E < 0 ? i + 60 : E).filter(l => /->|proc|Connection/.test(l)).map(l => l.trim()); };
console.log('font provider at start:', holders().join(' | '));
const go = async h => { await p.evaluate(x => { location.hash = x; }, h); await wait(2500); };
await p.waitForFunction(() => window.HX && document.querySelector('#demo')); await wait(1500); shot('1-start');
const fix = setInterval(() => { try { adb('emu', 'geo', 'fix', '-83.197', '35.053'); } catch { } }, 2000);
await p.evaluate(() => document.querySelector('#gps').click());
const located = await p.waitForFunction(() => HX.S.res?.list?.length > 50, null, { timeout: 60000 }).then(() => true, () => false); clearInterval(fix); console.log('device location worked:', located);
if (!located) { shot('x-no-location'); await p.evaluate(() => document.querySelector('#demo').click()); await p.waitForFunction(() => HX.S.res?.list?.length > 50); }
await wait(5000); shot('2-here'); const n = await p.evaluate(() => HX.S.res.list.length); console.log('species here:', n);
for (const s of ['Desmognathus ocoee', 'Desmognathus aeneus', 'Desmognathus monticola', 'Plethodon metcalfi']) await p.evaluate(x => document.querySelector(`[data-pick="${x}"]`).click(), s);
await p.evaluate(() => document.querySelector('#rows').scrollIntoView()); await wait(1500); shot('3-list');
for (const [h, s] of [['key', '4-key'], ['tree', '5-tree'], ['maps', '6-maps'], ['sp/Desmognathus_ocoee', '7-species'], ['place', '9-place']]) { await go(h); shot(s); }
// Life list, and an editor note with the phone's own screenshot
await go('sp/Desmognathus_ocoee'); await p.evaluate(() => { const f = document.querySelector('.lifeform'); f.closest('details').open = true; f.querySelector('[name=who]').value = 'Test'; f.requestSubmit(); }); assert.equal(await p.evaluate(() => HX.Life.all().length), 1); await go('life'); shot('10-life');
await p.evaluate(() => document.querySelector('#ed .tab').click()); await p.waitForFunction(() => document.querySelector('#ed .r2 img')?.naturalWidth > 100, null, { timeout: 20000 }); await wait(500); shot('11-note');
await p.evaluate(() => { document.querySelector('#ed textarea').value = 'Test'; document.querySelector('#ed [data-save]').click(); }); await p.waitForFunction(() => document.querySelector('#ed .tab b')?.textContent === '1'); step('note saved');
// The table of missing photos: add one from the phone, then find it in the key
await go('key'); await p.evaluate(() => { document.querySelector('[data-needs]').open = true; }); await wait(800); await p.evaluate(() => { document.querySelector('[data-needs] details[data-key]').open = true; }); await wait(500);
await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 800; c.height = 600; c.getContext('2d').fillRect(0, 0, 400, 600); const b = await new Promise(r => c.toBlob(r, 'image/jpeg')), t = new DataTransfer(); t.items.add(new File([b], 'a.jpg', { type: 'image/jpeg' })); const i = document.querySelector('[data-needs] details[data-key] input[type=file]'); i.files = t.files; i.dispatchEvent(new Event('change', { bubbles: true })); });
await p.waitForFunction(() => HX.Pics.added().length === 1, null, { timeout: 15000 }).catch(async () => { throw new Error('photo not added: ' + await p.evaluate(() => document.querySelector('#say').textContent)); }); await wait(500); await p.evaluate(() => document.querySelector('[data-needs] details[data-key]').scrollIntoView()); await wait(500); shot('14-pics-needed'); step('photo added to the table');
await p.evaluate(() => { HX.S.base = 'topo'; HX.S.mview = 'area'; }); await go('maps'); await wait(4000); shot('12-map-area');
// Back must leave the key. The app counts the presses that reach it, which tells a press the emulator lost from one the app ignored
await go('here'); await go('key'); await p.evaluate(() => { window.backs = 0; document.addEventListener('backbutton', () => { window.backs++; }); }); let back = '#key';
for (let k = 1; k <= 3 && back === '#key'; k++) {
  // Another app's "isn't responding" box, opened before those boxes were turned off, holds the focus and takes the key press: close that app
  const stuck = tryAdb('shell', 'dumpsys', 'window').match(/mCurrentFocus=.*Application Not Responding: ([\w.]+)/)?.[1]; if (stuck) { console.log('not responding:', stuck); assert.notEqual(stuck, PK); adb('shell', 'am', 'force-stop', stuck); await wait(2000); }
  const t1 = Date.now(); adb('shell', 'input', 'keyevent', '4'); while (back === '#key' && Date.now() - t1 < 6000) { await wait(250); back = await p.evaluate(() => location.hash); }
  const got = await p.evaluate(() => window.backs); console.log(`Back press ${k}: ${back}, ${Date.now() - t1} ms, presses that reached the app: ${got}`); if (back !== '#key') break;
  shot(`x-back-${k}`); console.log(tryAdb('shell', 'dumpsys', 'window').split('\n').filter(l => /mCurrentFocus|mFocusedApp|mInputMethodTarget/.test(l)).join('\n'), '\n' + tryAdb('logcat', '-d', '-t', '400').split('\n').filter(l => /ANR|InputDispatcher|OnBack|BackNav|Capacitor|WindowManager/.test(l)).slice(-25).map(l => l.slice(0, 220)).join('\n')); if (got) break; // it arrived and nothing happened: a fault of the app
}
adb('shell', 'svc', 'wifi', 'disable'); adb('shell', 'svc', 'data', 'disable'); await wait(2000); adb('shell', 'am', 'force-stop', PK); adb('shell', 'am', 'start', '-W', '-n', `${PK}/.MainActivity`); await wait(6000); shot('8-offline');
const q = await (await d.webView({ pkg: PK })).page(); await q.waitForFunction(() => window.HX?.S?.res?.list?.length > 50); const off = await q.evaluate(() => HX.S.res.list.length); console.log('species offline:', off);
adb('shell', 'svc', 'wifi', 'enable'); adb('shell', 'svc', 'data', 'enable'); await d.close();
console.log('font provider at the end:', holders().join(' | '));
// Restart Play services while a note and a life list entry are half written: nothing typed may be lost
const e = await _android.devices().then(x => x[0]); const r = await (await e.webView({ pkg: PK })).page(); await r.evaluate(() => { location.hash = 'sp/Desmognathus_monticola'; }); await wait(2500);
await r.evaluate(() => { const f = document.querySelector('.lifeform'); f.elements.note.value = 'half entry'; f.elements.note.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('#ed .tab').click(); });
await r.waitForFunction(() => document.querySelector('#ed textarea'), null, { timeout: 20000 }); await r.evaluate(() => { const t = document.querySelector('#ed textarea'); t.value = 'half note'; t.dispatchEvent(new Event('input')); }); await wait(1500);
// Google does not know this build's key, so sign-in must fail with a message and leave the app running, tied to nothing
console.log('sign-in with an unknown key:', await r.evaluate(() => Promise.race([Capacitor.Plugins.Google.token({ ask: false, old: '' }).then(() => 'gave a token', e => `refused, ${e.code}: ${e.message}`), new Promise(k => setTimeout(() => k('no answer in 20 s'), 20000))])));
const pid = () => tryAdb('shell', 'pidof', PK).trim(), before = pid(); await e.close().catch(() => { });
tryAdb('root'); await wait(4000); adb('wait-for-device'); const gms = tryAdb('shell', 'pidof', 'com.google.android.gms.persistent').trim(); console.log('restart Play services:', gms, tryAdb('shell', 'kill', '-9', gms)); await wait(6000);
const after = pid(); console.log(`app before ${before}, after ${after}: ${before === after ? 'stayed open' : 'was closed by Android'}`);
if (before === after) tryAdb('shell', 'am', 'force-stop', PK); // close it the hard way, so what was typed is tested either way
adb('shell', 'am', 'start', '-W', '-n', `${PK}/.MainActivity`); await wait(6000);
const z = await _android.devices().then(x => x[0]), u = await (await z.webView({ pkg: PK })).page(); await u.waitForFunction(() => window.HX && document.querySelector('#ed textarea'), null, { timeout: 30000 }); shot('13-restored');
assert.equal(await u.evaluate(() => document.querySelector('#ed textarea').value), 'half note'); await u.evaluate(() => { location.hash = 'sp/Desmognathus_monticola'; }); await wait(2500);
assert.equal(await u.evaluate(() => document.querySelector('.lifeform').elements.note.value), 'half entry'); assert.equal(await u.evaluate(() => HX.Life.all().length), 1); assert.equal(await u.evaluate(() => HX.Pics.added().length), 1); step('nothing typed was lost'); await z.close();
// Is it the app or the phone's own web view that ties to Play services? Android's plain HTML viewer has a web view and none of this app's code.
for (const [name, target] of [['plain web view', 'com.android.htmlviewer/.HTMLViewerActivity'], ['Herpidex', `${PK}/.MainActivity`]]) {
  const pk = target.split('/')[0]; tryAdb('shell', 'am', 'force-stop', PK); tryAdb('shell', 'am', 'force-stop', 'com.android.htmlviewer'); tryAdb('shell', 'sh', '-c', `'echo "<p>Test</p>" > /data/local/tmp/t.html; chmod 644 /data/local/tmp/t.html'`); await wait(12000);
  const t0 = Date.now(); console.log(`${name}: ${tryAdb('shell', 'am', 'start', '-n', target, '-a', 'android.intent.action.VIEW', '-d', 'file:///data/local/tmp/t.html', '-t', 'text/html').trim().split('\n').pop()}`);
  for (let i = 0; i < 5; i++) { console.log(`  after ${((Date.now() - t0) / 1000).toFixed(1)} s, tied to Play fonts: ${holders().some(l => l.includes(pk)) ? 'yes' : 'no'}`); await wait(700); }
  const id = () => tryAdb('shell', 'pidof', pk).trim(), a = id(), g = tryAdb('shell', 'pidof', 'com.google.android.gms.persistent').trim(); tryAdb('shell', 'kill', '-9', g); await wait(6000); const b = id(); console.log(`  process ${a} then ${b}: ${!a ? 'never started' : a === b ? 'stayed open' : 'was closed'} when Play services restarted`);
}
assert.deepEqual(errs, []); assert.equal(off, n); assert.ok(back !== '#key'); assert.ok(located, 'the phone location button did not work');
