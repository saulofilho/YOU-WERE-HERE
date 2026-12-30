// The globe: orthographic sphere, Bayer dither. Copied from globo/moodboard, photo skin only,
// drawn straight onto the full canvas so it can zoom.
import { isLand } from './earth.js'; import { ZONAS, CIDADE } from './zones.js'; import { hex, rnd, BAYER } from './px.js';
const RAD = Math.PI / 180, MW = 720, MH = 360, lim = (v, a, b) => Math.max(a, Math.min(b, v));
const chao = new Uint8Array(MW * MH); const luzes = new Uint8Array(MW * MH);
// 0 deep sea, 1 sea, 2 shallows, 3 forest, 4 grass, 5 desert, 6 taiga, 7 ice, 8 mountains, 9 peaks
const suave = t => t * t * (3 - 2 * t);
function ruido(x, y, z) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = suave(x - X), v = suave(y - Y), w = suave(z - Z), h = (a, b, c) => rnd(X + a + (Z + c) * 57, Y + b + (Z + c) * 131), m = (a, b, t) => a + (b - a) * t; return m(m(m(h(0, 0, 0), h(1, 0, 0), u), m(h(0, 1, 0), h(1, 1, 0), u), v), m(m(h(0, 0, 1), h(1, 0, 1), u), m(h(0, 1, 1), h(1, 1, 1), u), v), w) - .5; }
const seca = [[-17, 35, 14, 32], [35, 60, 13, 35], [60, 75, 24, 45], [75, 110, 36, 47], [115, 142, -31, -20], [13, 25, -30, -18], [-116, -102, 24, 40], [-71, -67, -30, -18]], mata = [[-78, -48, -14, 6], [9, 30, -6, 6], [95, 150, -10, 20], [-54, -39, -30, -14], [-92, -77, 8, 18]], dentro = (l, x, y) => l.some(b => x > b[0] && x < b[1] && y > b[2] && y < b[3]);
const SERRAS = [[-78, 5, -77, -10, 3], [-77, -10, -68, -18, 3.4], [-68, -18, -71, -40, 2.4], [-71, -40, -73, -52, 1.6], [-150, 63, -125, 55, 2.6], [-125, 55, -106, 38, 3.4], [-106, 38, -100, 20, 2.2], [6, 45, 15, 47, 1.6], [36, 38, 50, 34, 2], [70, 36, 80, 32, 3.6], [80, 32, 98, 28, 4], [70, 40, 95, 48, 2.4], [58, 52, 62, 67, 1.6], [36, 10, 38, 0, 2], [28, -29, 30, -26, 1.4], [138, 35, 140, 38, 1], [168, -45, 172, -42, 1], [-8, 31, 2, 34, 1.4], [138, -5, 145, -6, 1.6], [147, -37, 149, -30, 1]];
const serra = (x, y) => Math.max(...SERRAS.map(([a, b, c, d, r]) => { const t = lim(((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2), 0, 1); return 1 - Math.hypot(x - a - (c - a) * t, y - b - (d - b) * t) / r; }));
export const nomeZona = z => { const c = z.split('/').pop().replace(/_/g, ' '); return CIDADE[c] || c; };
const vetor = (lo, la) => { const a = lo * RAD, b = la * RAD; return [Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)]; };
export function perto(lo, la) { const v = vetor(lo, la); let m = -2, r; for (const [z, p] of ZONAS) { const u = vetor(p.lo, p.la), d = u[0] * v[0] + u[1] * v[1] + u[2] * v[2]; if (d > m) { m = d; r = z; } } return { zona: r, nome: nomeZona(r), ...ZONAS.get(r), km: Math.acos(Math.min(1, m)) * 6371 }; }
(function pinta() {
  const terra = new Uint8Array(MW * MH);
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) {
    const x = (i + .5) / 2 - 180, y = 90 - (j + .5) / 2, [a, b, c] = vetor(x, y), n1 = ruido(a * 14 + 40, b * 14 + 40, c * 14 + 40), n2 = ruido(a * 34 + 90, b * 34 + 90, c * 34 + 90), n3 = ruido(a * 14 + 70, b * 14 + 10, c * 14 + 25);
    const k = j * MW + i; terra[k] = isLand(x + (n1 * 2.2 + n2 * 1.6) / Math.max(.35, Math.cos(y * RAD)), y + n3 * 2.2 + n2 * 1.4) ? 1 : 0;
  }
  let d = Uint8Array.from(terra, v => v ? 0 : 99);
  for (let r = 1; r < 9; r++) { const e = d.slice(); for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) { const k = j * MW + i; if (d[k] === 99 && (d[j * MW + (i + 1) % MW] < 99 || d[j * MW + (i + MW - 1) % MW] < 99 || (j && d[k - MW] < 99) || (j < MH - 1 && d[k + MW] < 99))) e[k] = r; } d = e; }
  const n2 = (a, b, c) => ruido(a * 30 + 60, b * 30 + 60, c * 30 + 60);
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) {
    const k = j * MW + i, x = (i + .5) / 2 - 180, y = 90 - (j + .5) / 2, r = rnd(i, j), [a, b, c] = vetor(x, y), n = ruido(a * 8 + 9, b * 8 + 9, c * 8 + 9) * 14, q = n + (r - .5) * 2;
    if (!terra[k]) { chao[k] = Math.abs(y + q * .4) > 82 ? 7 : d[k] < 4 + n * .12 ? 2 : d[k] < 9 ? 1 : 0; continue; }
    const s = serra(x + q * .3, y + q * .22) + n2(a, b, c) * 1.1;
    chao[k] = y < -62 || y + q * .5 > 73 || (x > -56 && x < -20 && y > 61 + q * .2) ? 7 : s > .68 ? 9 : s > .2 ? 8 : dentro(seca, x + q, y + q * .6) ? 5 : dentro(mata, x + q, y + q * .6) ? 3 : y + q * .5 > 54 ? 6 : n + (r - .5) * 3 > 1 ? 3 : 4;
  }
  const extra = [[116, 40], [121, 31], [113, 23], [104, 30], [77, 28], [73, 19], [80, 13], [88, 22], [135, 35], [-74, 41], [-87, 42], [-118, 34], [-95, 30], [-84, 34], [-122, 37], [-46, -23], [-43, -23], [-51, -30], [-49, -25], [-38, -13], [-35, -8], [-48, -16], [7, 51], [9, 45], [2, 49], [-1, 52], [31, 30], [3, 6], [28, -26], [107, -6], [151, -34], [145, -38], [55, 25], [51, 36]];
  for (const [n, p] of [...[...ZONAS.values()].map(p => [5, [p.lo, p.la]]), ...extra.map(p => [26, p])]) for (let g = 0; g < n; g++) { const f = n / 9, i = ((p[0] + (rnd(g, p[0] * 9) + rnd(g + 50, p[1] * 9) - 1) * f + 540) % 360) * 2 | 0, j = lim((90 - p[1] + (rnd(g + 9, p[1] * 7) + rnd(g + 70, p[0] * 7) - 1) * f) * 2 | 0, 0, MH - 1), k = j * MW + i; if (chao[k] > 2 && chao[k] !== 7) luzes[k] = 1; }
})();
const P = l => l.map(t => t.split(' ').map(hex)); // each ground: light, middle, shade
const CIDADES = hex('#ffe08a'), AR = [[150, 200, 255], [84, 110, 220]], CORES = P(['#3a6ae0 #2f56c8 #24409c', '#4a80ea #3a6ae0 #2a4cb0', '#8ac4f4 #62a2ee #3a62c8', '#4cae7c #35946e #246a6c', '#a6cf72 #78b46a #35806c', '#f8dc98 #e8b878 #a07888', '#74bc90 #4ca080 #2c7070', '#ffffff #dce8fa #92a8e0', '#c89078 #a87070 #645088', '#ffffff #dcc4c8 #8878a8']);
const calmo = matchMedia('(prefers-reduced-motion: reduce)');
export class Globo {
  lon = -46; lat = -12; zoom = 1; base = 100; vai = null; solta = -9e9; puxa = false; sujo = true; w = 0; h = 0; cx = 0; cy = 0;
  get R() { return this.base * this.zoom; }
  // fundo: ImageData the size of the canvas
  mede(w, h, cx, cy, base, fundo) { Object.assign(this, { w, h, cx, cy, base, fundo, img: new ImageData(w, h), sujo: true }); }
  passo(dt, t, anda) {
    const a = this.lon, b = this.lat;
    if (this.vai) { const dl = ((this.vai[0] - this.lon + 540) % 360) - 180, da = this.vai[1] - this.lat, f = calmo.matches ? 1 : 1 - Math.exp(-dt / 260); this.lon += dl * f; this.lat += da * f; if (Math.abs(dl) + Math.abs(da) < .2) this.vai = null; }
    else if (anda && !this.puxa && !calmo.matches && t - this.solta > 7000) this.lon += dt * .003;
    this.lon = (this.lon + 540) % 360 - 180; if (a !== this.lon || b !== this.lat) this.sujo = true;
  }
  para(lo, la) { this.vai = [lo, lim(la, -70, 70)]; this.solta = performance.now(); this.sujo = true; }
  gira(lon, lat) { this.vai = null; this.lon = (lon + 900) % 360 - 180; this.lat = lim(lat, -80, 80); this.solta = performance.now(); this.sujo = true; }
  aproxima(k) { this.zoom = lim(this.zoom * k, 1, 6); this.solta = performance.now(); this.sujo = true; }
  // place on the canvas; the third number is depth (> 0 is visible). alto: pixels above the ground
  ponto(lo, la, alto = 0) { const [x, y, z] = vetor(lo - this.lon, la), s = Math.sin(this.lat * RAD), c = Math.cos(this.lat * RAD), r = this.R + alto; return [this.cx + x * r, this.cy - (y * c - z * s) * r, y * s + z * c]; }
  inverso(px, py) { const x = (px - this.cx) / this.R, y = (this.cy - py) / this.R, q = x * x + y * y; if (q >= 1) return null; const z = Math.sqrt(1 - q), s = Math.sin(this.lat * RAD), c = Math.cos(this.lat * RAD); return [((Math.atan2(x, z * c - y * s) / RAD + this.lon + 540) % 360) - 180, Math.asin(lim(y * c + z * s, -1, 1)) / RAD]; }
  desenha(g) {
    const { w, h, cx, cy, R, img, lon } = this, d = img.data, s = Math.sin(this.lat * RAD), c = Math.cos(this.lat * RAD), F = Math.ceil(this.base * .1), fr = (1 + F / R) ** 2;
    d.set(this.fundo.data);
    for (let j = Math.max(0, Math.floor(cy - R - F)), J = Math.min(h, Math.ceil(cy + R + F)); j < J; j++) for (let i = Math.max(0, Math.floor(cx - R - F)), I = Math.min(w, Math.ceil(cx + R + F)); i < I; i++) {
      const x = (i + .5 - cx) / R, y = (cy - j - .5) / R, q = x * x + y * y; if (q >= fr) continue;
      const b = BAYER[(j & 3) * 4 + (i & 3)], o = (j * w + i) * 4; let cor;
      if (q < 1) {
        const z = Math.sqrt(1 - q), Y = y * c + z * s, Z = z * c - y * s, la = Math.asin(lim(Y, -1, 1)) / RAD, lo = Math.atan2(x, Z) / RAD + lon, k = Math.min(MH - 1, (90 - la) * 2 | 0) * MW + ((lo + 540) % 360 * 2 | 0) % MW;
        const l = (-x * .5 + y * .5 + z * .72) * 2.5 + .5, n = lim(Math.floor(l + b), 0, 2); cor = CORES[chao[k]][2 - n]; // n: 0 shade, 2 light
        if (n === 0 && l < .2 && luzes[k]) cor = CIDADES;
        if (q > .88 && (q - .88) / .14 > b) { const a = AR[l > .6 ? 0 : 1]; cor = [0, 1, 2].map(e => cor[e] * .7 + a[e] * .3); }
      } else if ((fr - q) / (fr - 1) > b * 1.25) cor = AR[y - x > -.5 ? 0 : 1];
      if (cor) { d[o] = cor[0]; d[o + 1] = cor[1]; d[o + 2] = cor[2]; }
    }
    g.putImageData(img, 0, 0);
  }
}
// drag turns, pinch or wheel zooms, click points, arrow keys turn
export function mao(cv, gl, { clique, passa }) {
  const dedos = new Map(); let p = null, pinca = 0;
  const aqui = e => { const r = cv.getBoundingClientRect(), k = cv.width / r.width; return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; };
  const larga = e => { dedos.delete(e.pointerId); if (dedos.size < 2) pinca = 0; if (!dedos.size) { p = null; gl.puxa = false; gl.solta = performance.now(); } };
  cv.addEventListener('pointerdown', e => { if (e.button) return; const [x, y] = aqui(e); dedos.set(e.pointerId, [x, y]); cv.setPointerCapture(e.pointerId); gl.puxa = true; gl.vai = null; p = { x, y, lon: gl.lon, lat: gl.lat, foi: dedos.size > 1 ? 99 : 0 }; });
  cv.addEventListener('pointermove', e => {
    const [x, y] = aqui(e); if (!dedos.has(e.pointerId)) { passa(x, y); return; } dedos.set(e.pointerId, [x, y]);
    if (dedos.size > 1) { const [a, b] = [...dedos.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinca) gl.aproxima(q / pinca); pinca = q; p = null; return; }
    if (!p) { p = { x, y, lon: gl.lon, lat: gl.lat, foi: 99 }; return; }
    const dx = x - p.x, dy = y - p.y, k = 60 / gl.R; p.foi = Math.max(p.foi, Math.hypot(dx, dy)); if (p.foi < 3) return; gl.gira(p.lon - dx * k / Math.max(.4, Math.cos(p.lat * RAD)), p.lat + dy * k);
  });
  cv.addEventListener('pointerup', e => { const q = p; larga(e); if (q && q.foi < 3) clique(q.x, q.y); });
  cv.addEventListener('pointercancel', larga); cv.addEventListener('pointerleave', () => passa(null));
  cv.addEventListener('wheel', e => { e.preventDefault(); gl.aproxima(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0018))); }, { passive: false });
  cv.addEventListener('keydown', e => { const k = 12 / gl.zoom, m = { ArrowLeft: [-k, 0], ArrowRight: [k, 0], ArrowUp: [0, k], ArrowDown: [0, -k] }[e.key]; if (m) { e.preventDefault(); gl.gira(gl.lon + m[0], gl.lat + m[1]); } else if (e.key === '+' || e.key === '=') gl.aproxima(1.4); else if (e.key === '-') gl.aproxima(1 / 1.4); });
}
