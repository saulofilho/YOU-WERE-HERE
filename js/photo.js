// A photo becomes pixel art right here in the browser. Copied from globo/moodboard/fotos.js.
import { tela, BAYER } from './px.js';
// ---------- photo -> pixel art ----------
function paletaDa(d, n) { // median cut
  let caixas = [[]]; for (let i = 0; i < d.length; i += 4) caixas[0].push([d[i], d[i + 1], d[i + 2]]);
  const faixa = c => [0, 1, 2].map(k => { let a = 255, b = 0; for (const p of c) { if (p[k] < a) a = p[k]; if (p[k] > b) b = p[k]; } return b - a; });
  while (caixas.length < n) { let m = -1, q = -1, e = 0; caixas.forEach((c, i) => { const f = faixa(c), v = Math.max(...f) * c.length ** .28; if (c.length > 1 && v > m) { m = v; q = i; e = f.indexOf(Math.max(...f)); } }); if (q < 0 || m <= 0) break; const c = caixas[q].sort((a, b) => a[e] - b[e]); caixas.splice(q, 1, c.slice(0, c.length >> 1), c.slice(c.length >> 1)); }
  return caixas.map(c => [0, 1, 2].map(k => c.reduce((s, p) => s + p[k], 0) / c.length));
}
// crops to fill w x h, scales down and keeps only 16 colours taken from the photo itself
export function pixelar(fonte, w, h) {
  const g = tela(w, h), fw = fonte.width, fh = fonte.height, k = Math.max(w / fw, h / fh); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(fonte, (w - fw * k) / 2, (h - fh * k) / 2, fw * k, fh * k);
  const im = g.getImageData(0, 0, w, h), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const m = (d[i] + d[i + 1] + d[i + 2]) / 3; for (let c = 0; c < 3; c++) d[i + c] = Math.max(0, Math.min(255, (m + (d[i + c] - m) * 1.2 - 128) * 1.1 + 128)); d[i + 3] = 255; }
  const pal = paletaDa(d, 16);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = (j * w + i) * 4, b = (BAYER[(j & 3) * 4 + (i & 3)] - .5) * 26; let m = 1e9, r; for (const p of pal) { const e = (d[o] + b - p[0]) ** 2 * .3 + (d[o + 1] + b - p[1]) ** 2 * .59 + (d[o + 2] + b - p[2]) ** 2 * .2; if (e < m) { m = e; r = p; } } d[o] = r[0]; d[o + 1] = r[1]; d[o + 2] = r[2]; }
  g.putImageData(im, 0, 0); return g.canvas;
}
const LADO = 192;
// arte keeps the photo's proportions; mini is the one on the pin
export function converte(fonte) { const k = LADO / Math.max(fonte.width, fonte.height), w = Math.max(24, Math.round(fonte.width * k)), h = Math.max(24, Math.round(fonte.height * k)); return { arte: pixelar(fonte, w, h), mini: pixelar(fonte, 15, 11) }; }
// ---------- where the photo was taken (JPEG EXIF) ----------
export async function exif(arq) {
  const v = new DataView(await arq.slice(0, 262144).arrayBuffer()), r = {}; if (v.byteLength < 12 || v.getUint16(0) !== 0xffd8) return r;
  try { for (let p = 2; p < v.byteLength - 10;) { const m = v.getUint16(p); if (m >> 8 !== 0xff) break; if (m === 0xffe1 && v.getUint32(p + 4) === 0x45786966) {
    const b = p + 10, L = v.getUint16(b) === 0x4949, u16 = o => v.getUint16(b + o, L), u32 = o => v.getUint32(b + o, L), ifd = o => { const q = {}; for (let i = 0, n = u16(o); i < n; i++) { const e = o + 2 + i * 12; q[u16(e)] = { n: u32(e + 4), o: e + 8 }; } return q; }, raiz = ifd(u32(4));
    if (raiz[0x8825]) { const g = ifd(u32(raiz[0x8825].o)), grau = t => [0, 1, 2].reduce((s, i) => { const o = u32(t.o) + i * 8, q = u32(o + 4); return s + (q ? u32(o) / q : 0) / 60 ** i; }, 0), letra = t => String.fromCharCode(v.getUint8(b + t.o)); if (g[2] && g[4]) { const la = grau(g[2]) * (letra(g[1]) === 'S' ? -1 : 1), lo = grau(g[4]) * (letra(g[3]) === 'W' ? -1 : 1); if (la || lo) Object.assign(r, { la, lo }); } }
    if (raiz[0x8769]) { const t = ifd(u32(raiz[0x8769].o))[0x9003]; if (t) { let s = ''; for (let i = 0; i < 10; i++) s += String.fromCharCode(v.getUint8(b + u32(t.o) + i)); const [a, m2, d] = s.split(':'); if (d) r.data = `${a}-${m2}-${d}`; } } break; } p += 2 + v.getUint16(p + 2); } } catch { /* broken EXIF: carry on without a place */ } return r;
}
