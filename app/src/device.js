// The few things a web page cannot do alone: a true screenshot, a file handed to another app, and an email with an attachment.
import { Capacitor, registerPlugin } from '@capacitor/core';
const native = () => Capacitor.isNativePlatform(); let plug; const tools = () => plug ??= registerPlugin('Tools');
const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
export const isNative = native;
/** Hands a file to the person: Android's share sheet, or a download in a browser. */
export async function give(name, blob) {
  if (native()) return tools().share({ name, mime: blob.type.split(';')[0], data: await b64(blob) });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
/** Opens an email with the file attached. A browser cannot attach files, so there the file is downloaded and the email says to add it. */
export async function mail(to, subject, text, name, blob) {
  if (native()) return tools().mail({ to, subject, text, name, mime: blob.type, data: await b64(blob) });
  await give(name, blob); setTimeout(() => { location.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`${text}\n\nAttach the downloaded file: ${name}`)}`; }, 600);
}
/** A picture of the screen as it is now, or null. */
export async function shot() {
  try {
    if (native()) { const r = await tools().shot(); return await (await fetch('data:image/jpeg;base64,' + r.data)).blob(); }
    const { domToBlob } = await import('modern-screenshot'), hide = n => !(n.id === 'ed' || n.id === 'cite' || n.hidden || n.getBoundingClientRect && n.tagName !== 'OPTION' && n.getBoundingClientRect().top > innerHeight + 5);
    return await Promise.race([domToBlob(document.body, { type: 'image/jpeg', quality: .82, width: innerWidth, height: innerHeight, scale: Math.min(2, devicePixelRatio || 1), backgroundColor: getComputedStyle(document.body).backgroundColor, filter: hide, timeout: 3000, onCloneNode: c => { document.querySelectorAll('.view').forEach(v => { const k = c.querySelector?.('#' + v.id); if (k && !v.hidden) for (const e of k.children) e.style.translate = `0 ${-v.scrollTop}px`; }); } }), new Promise(ok => setTimeout(() => ok(null), 12000))]);
  } catch (e) { console.warn('no screenshot', e); return null; }
}
/* A plain zip without compression: pictures and sound are already compressed. */
const T = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
export async function zip(files) {
  const parts = [], dir = [], enc = new TextEncoder(); let at = 0; const now = new Date(), tm = now.getHours() << 11 | now.getMinutes() << 5, dt = now.getFullYear() - 1980 << 9 | now.getMonth() + 1 << 5 | now.getDate();
  for (const [name, data] of files) {
    const u = data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : enc.encode(data), n = enc.encode(name); let c = ~0; for (const x of u) c = T[(c ^ x) & 255] ^ c >>> 8; c = ~c >>> 0;
    const head = (sig, more) => { const b = new DataView(new ArrayBuffer(more ? 46 : 30)); let p = 0; const s = v => { b.setUint16(p, v, true); p += 2; }, l = v => { b.setUint32(p, v, true); p += 4; }; l(sig); if (more) s(20); s(20); s(0x800); s(0); s(tm); s(dt); l(c); l(u.length); l(u.length); s(n.length); s(0); if (more) { s(0); s(0); s(0); l(0); l(at); } return new Uint8Array(b.buffer); };
    dir.push(head(0x02014b50, true), n); const h = head(0x04034b50); parts.push(h, n, u); at += h.length + n.length + u.length;
  }
  const size = dir.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
  return new Blob([...parts, ...dir, e.buffer], { type: 'application/zip' });
}
