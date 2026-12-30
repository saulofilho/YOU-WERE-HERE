// Pixel tools: everything in whole rectangles, no smoothing.
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
export const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const rnd = (a, b = 0) => { let n = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export function tela(w, h, cv = document.createElement('canvas')) { cv.width = w; cv.height = h; const g = cv.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; return g; }
export const ret = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
export function poli(g, p, c) {
  g.fillStyle = c; const ys = p.map(q => q[1]);
  for (let y = Math.floor(Math.min(...ys)); y < Math.max(...ys); y++) {
    const m = y + .5, xs = [];
    p.forEach((a, i) => { const b = p[(i + 1) % p.length]; if (a[1] > m !== b[1] > m) xs.push(a[0] + (b[0] - a[0]) * (m - a[1]) / (b[1] - a[1])); });
    xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) { const x = Math.round(xs[i]); g.fillRect(x, y, Math.max(1, Math.round(xs[i + 1]) - x), 1); }
  }
}
export function disco(g, cx, cy, rx, ry, c) { g.fillStyle = c; for (let y = -Math.ceil(ry); y < ry; y++) { const q = 1 - ((y + .5) / ry) ** 2; if (q <= 0) continue; const w = Math.round(rx * Math.sqrt(q)); g.fillRect(Math.round(cx) - w, Math.round(cy) + y, w * 2, 1); } }
export function linha(g, x0, y0, x1, y1, c, w = 1) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); g.fillStyle = c; for (let i = 0; i <= n; i++) g.fillRect(Math.round(x0 + (x1 - x0) * i / n - (w - 1) / 2), Math.round(y0 + (y1 - y0) * i / n - (w - 1) / 2), w, w); }
// dithered gradient, top to bottom
export function grad(g, x, y, w, h, cores) { for (let j = 0; j < h; j++) { const v = j / h * (cores.length - 1), k = Math.floor(v), f = v - k; for (let i = 0; i < w; i++) { g.fillStyle = cores[Math.min(cores.length - 1, k + (f > BAYER[(j & 3) * 4 + (i & 3)] ? 1 : 0))]; g.fillRect(x + i, y + j, 1, 1); } } }
// dithered round glow
export function brilho(g, cx, cy, r, c, forca = 1) { g.fillStyle = c; for (let j = -r; j < r; j++) for (let i = -r; i < r; i++) { const q = 1 - Math.hypot(i, j) / r; if (q > 0 && q * forca > BAYER[((j + r) & 3) * 4 + ((i + r) & 3)]) g.fillRect(cx + i, cy + j, 1, 1); } }
const guarda = new Map();
export function texto(g, s, x, y, c, px = 16, fonte = 'PRECINCT', lado = 0) { // lado: 0 left, .5 centre, 1 right
  const k = [s, c, px, fonte].join('|'); let t = guarda.get(k);
  if (!t) { const m = tela(1, 1); m.font = `${px}px ${fonte}`; const w = Math.ceil(m.measureText(s).width) + 2; t = tela(w, px * 2); t.font = m.font; t.textBaseline = 'alphabetic'; const b0 = Math.round(px * 1.4), u = px / 16;
    if (fonte !== 'MARQUEE') t.fillText(s, 0, b0); else { // MARQUEE has no accents: they are drawn by hand
      let q = 0; for (const l of s) { const [n, a] = l === 'ø' ? ['o', '/'] : l.normalize('NFD'), w = Math.round(t.measureText(n).width), alto = b0 - (Math.round(t.measureText(n).actualBoundingBoxAscent / u) + 3) * u, m = q + Math.floor(w / u / 2 - 1) * u; t.fillText(n, q, b0); const pt = (x, y, k = 1) => t.fillRect(m + x * u, alto + y * u, k * u, u); if (a === '\u0301') { pt(1, 0); pt(0, 1); } else if (a === '\u0303') { pt(-1, 0, 2); pt(-2, 1); pt(1, 1, 2); pt(3, 0); } else if (a === '\u0300') { pt(0, 0); pt(1, 1); } else if (a === '\u0308') { pt(-1, 0); pt(2, 0); } else if (a === '\u030a') { pt(0, -1, 2); pt(-1, 0); pt(2, 0); pt(0, 1, 2); } else if (a === '\u0302') { pt(0, 0); pt(-1, 1); pt(1, 1); } else if (a === '\u0327') t.fillRect(m, b0 + u, u, u * 2); else if (a === '/') for (let i = 0; i < 6; i++) t.fillRect(m + (i - 2) * u, b0 - (i + 1) * u, u, u); q += w; } } const d = t.getImageData(0, 0, w, px * 2), [r, v, b] = hex(c); for (let i = 0; i < d.data.length; i += 4) { const a = d.data[i + 3] > 120; d.data[i] = r; d.data[i + 1] = v; d.data[i + 2] = b; d.data[i + 3] = a ? 255 : 0; } t.putImageData(d, 0, 0); if (guarda.size > 300) guarda.clear(); guarda.set(k, t); }
  g.drawImage(t.canvas, Math.round(x - (t.canvas.width - 2) * lado), Math.round(y - px * 1.4)); return t.canvas.width - 2;
}
