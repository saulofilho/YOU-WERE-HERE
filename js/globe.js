// The globe: orthographic sphere, Bayer dither, five map styles. Classic, Orbit, Engraving and Poster come from HELLO WORLD.
// It zooms from the whole Milky Way (space.js) down to a few hundred metres per texel (ground.js, tiles.js).
import { ZONAS, CIDADE } from './zones.js'; import { hex, rnd, BAYER } from './px.js'; import { sol } from './sun.js'; import { estrelas, galaxia } from './space.js';
import { pinta, mundo, vetor, ruido, RUDES, BW, BH, LADO, K0, NIVEIS, COSTA, FRONTEIRA, LUZ, LUZ2, SOMBRA, SOMBRA2 } from './ground.js';
const RAD = Math.PI / 180, lim = (v, a, b) => Math.max(a, Math.min(b, v)), suave = (a, b, v) => { v = lim((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export const PERTO = 130, LONGE = .0042, GALAXIA = .05; // closest zoom, farthest zoom, and where the Milky Way takes over
export const nomeZona = z => { const c = z.split('/').pop().replace(/_/g, ' '); return CIDADE[c] || c; };
const km = (v, u) => Math.acos(Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2])) * 6371;
export const cidades = []; // [name, lon, lat, thousands of people, map zoom it appears at, capital], filled by carrega()
export function perto(lo, la, nivel = 99) { // nearest place among those big enough for this map zoom
  const v = vetor(lo, la); let m = 1e9, r = '';
  if (cidades.length) for (const c of cidades) { if (c[4] > nivel) break; if (Math.abs(c[2] - la) * 111 > m) continue; const d = km(v, c.v ||= vetor(c[1], c[2])); if (d < m) { m = d; r = c[0]; } }
  else for (const [z, p] of ZONAS) { const d = km(v, vetor(p.lo, p.la)); if (d < m) { m = d; r = nomeZona(z); } }
  return { nome: r, km: m };
}
const BASE = pinta(2, 0, 0, BW, BH, RUDES, mundo()), nuvem = new Uint8Array(BW * BH);
{ // city lights for the first frames, and the clouds of Orbit
  const acende = (lo, la, n, f) => { for (let g = 0; g < n; g++) { const k = lim((90 - la + (rnd(g, lo * 9) + rnd(g + 50, la * 9) - 1) * f) * 2 | 0, 0, BH - 1) * BW + (((lo + (rnd(g, lo * 7) + rnd(g + 70, la * 7) - 1) * f + 540) % 360) * 2 | 0) % BW; if ((BASE[k] & 15) > 2 && (BASE[k] & 15) !== 7) BASE[k] |= LUZ; } }; for (const p of ZONAS.values()) acende(p.lo, p.la, 5, 1);
}
let nuvens = false; function fazNuvens() { if (nuvens) return; nuvens = true; for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) { const [a, b, c] = vetor((i + .5) / 2 - 180, 90 - (j + .5) / 2), w = ruido(a * 3 + 5, b * 6 + 5, c * 3 + 5) + ruido(a * 9 + 20 + b * 3, b * 16 + 20, c * 9 + 20) * .7 + ruido(a * 26 + 3, b * 40 + 3, c * 26 + 3) * .25; nuvem[j * BW + i] = w > .22 ? 2 : w > .14 ? 1 : 0; } }

// ---- detailed squares, painted by the worker ----
const pecas = new Map(), pedidas = new Set(), chave = (n, i, j) => (n * 512 + i) * 512 + j; let obra = null, chegou = () => {}, vez = 0, quer = [];
export function carrega(avisa) {
  chegou = avisa; if (obra) return; fetch(new URL('../assets/cities.json', import.meta.url)).then(r => r.json()).then(l => { cidades.push(...l); avisa(); }).catch(() => {});
  try { obra = new Worker(new URL('./tiles.js', import.meta.url), { type: 'module' }); } catch { return; }
  obra.onmessage = ({ data: d }) => { if (d.t) { const k = chave(d.n, d.i, d.j); pedidas.delete(k); pecas.set(k, { t: d.t, vez }); if (pecas.size > 220) for (const [q] of [...pecas].sort((a, b) => a[1].vez - b[1].vez).slice(0, 60)) if (q !== k) pecas.delete(q); } else if (d.falha) { console.warn('[you-were-here] the detailed map did not load; the rough one stays'); obra = { postMessage() {} }; } pede(); chegou(); };
}
function pede() { while (pedidas.size < 2 && quer.length) { const [n, i, j] = quer.shift(), k = chave(n, i, j); if (pecas.has(k) || pedidas.has(k)) continue; pedidas.add(k); obra?.postMessage([n, i, j]); } }
export const completo = () => !quer.length && !pedidas.size;

// ---- styles ----
const cor32 = ([r, g, b]) => (255 << 24 | b << 16 | g << 8 | r) >>> 0, H = h => cor32(hex(h)), mistura = (a, b, f) => { let r = 0xff000000; for (const s of [0, 8, 16]) r |= Math.round((a >>> s & 255) * (1 - f) + (b >>> s & 255) * f) << s; return r >>> 0; };
// for each ground: light, middle, shade. In this order: deep sea, sea, shallows, forest, grass, sand, taiga, ice, mountains, peaks, river, town, surf
const C = l => l.map(t => t.split(' ').map(H));
export const ESTILOS = {
  cobalt: { nome: 'Cobalt', ceu: ['#1c2a94', '#2438b0', '#2c49c4'], canto: 1, cidade: ['#ffe08a', '#ffe08a'].map(H), ar: ['#96c8ff', '#546edc'].map(H), frente: H('#ff5a4e'), cores: C(['#3a6ae0 #2f56c8 #24409c', '#4a80ea #3a6ae0 #2a4cb0', '#8ac4f4 #62a2ee #3a62c8', '#4cae7c #35946e #246a6c', '#a6cf72 #78b46a #35806c', '#f8dc98 #e8b878 #a07888', '#74bc90 #4ca080 #2c7070', '#ffffff #dce8fa #92a8e0', '#c89078 #a87070 #645088', '#ffffff #dcc4c8 #8878a8', '#6aaef0 #4a86e4 #3058b8', '#fff0d0 #e0a890 #805878', '#c8ecff #8ac4f4 #5080d8']) },
  classic: { nome: 'Classic', ceu: ['#12323e', '#1b4350', '#285862'], cidade: ['#c98a4a', '#ffd98a'].map(H), grade: 1, frente: H('#a03c28'), cores: C(['#23889b #1c6f86 #142c50', '#2f9fae #23889b #17345c', '#5bbfbd #3fa9ad #1d4068', '#5a8c46 #45763f #1d3f4a', '#a3ab50 #7f9446 #27474d', '#e6c06a #cf9f50 #45455a', '#6f9a68 #557f5a #22444f', '#f6eed8 #dcd5c4 #5a6a8c', '#b57a45 #94603c #33364f', '#f1e2c4 #c79f73 #5b5c78', '#3fa9ad #2f8f9e #1d4068', '#f1dcae #b5603c #4a3a4c', '#a8dccc #7accc4 #2c5878']) },
  orbit: { nome: 'Orbit', ceu: ['#05060f', '#05060f', '#0b0d24'], espaco: 1, cidade: ['#b0743a', '#ffd27a'].map(H), ar: ['#68b0f0', '#24387a'].map(H), nuvem: ['#f6faff', '#beceE8', '#1a223e'].map(H), frente: H('#ffd27a'), cores: C(['#1450a0 #103c80 #060b22', '#1a66b8 #14509a #070f2b', '#38a0d0 #2680b8 #0a1838', '#2f7048 #24583e #08141f', '#66883f #4c6f3b #0b1922', '#d8a864 #b4864e #141b2c', '#4c7860 #3a6050 #0a1824', '#f4f8ff #c4d4ec #26304f', '#8c6a50 #6e5342 #0e1626', '#eef0f4 #b0a8a8 #1c2440', '#2680b8 #1f6ca4 #0a1838', '#c8c4c0 #8c8890 #20202e', '#a0dcec #60b8dc #143050']) },
  engraving: { nome: 'Engraving', ceu: ['#16276a', '#1a3078', '#1f3a8a'], traco: ['#f0ead8', '#1f3a8a'].map(H) },
  poster: { nome: 'Poster', ceu: ['#2b1a3a', '#4a2444', '#6a2c46'], canto: 1, frente: H('#7a2438'), cores: C(['#1c6a8c #17567a #123c62', '#1c6a8c #17567a #123c62', '#57b3a8 #2f8d95 #17567a', '#3f8f5a #2c7450 #1c4f52', '#f2c14e #e39b3c #a85a3c', '#ffd98a #f2b04e #b8663c', '#6aa66a #3f8f5a #1c5a58', '#fff4dc #f6d9b8 #b88a98', '#d95d39 #b4452f #6e2f44', '#fff4dc #e8a878 #94485a', '#2f8d95 #1c6a8c #17567a', '#fff4dc #d95d39 #6e2f44', '#fff4dc #a8dcc4 #3f8d95']) },
};
for (const p of Object.values(ESTILOS)) if (p.cores) { // the rim is a tone darker, or tinted by the air. Tone 3 is the darkest relief in daylight
  for (const l of p.cores) l.push(mistura(l[1], l[2], .45)); p.borda = p.cores.map(l => l.map((c, n) => p.ar ? mistura(c, p.ar[n === 2 ? 1 : 0], .3) : mistura(c, 0xff281000, .22))); }
const calmo = matchMedia('(prefers-reduced-motion: reduce)');
export class Globo {
  lon = -46; lat = -12; zoom = 1; base = 100; vai = null; zvai = 0; solta = -9e9; puxa = false; sujo = true; w = 0; h = 0; cx = 0; cy = 0; pele = ESTILOS.cobalt; gal = { yaw: -1.5, pitch: .95 }; nomes = []; t = 0;
  get R() { return this.base * this.zoom; }
  // zoom level as web maps count it, for one pixel of the page
  escala = 3; get nivel() { return Math.log2(this.R * this.escala * RAD / .711); }
  // fundo: ImageData the size of the canvas
  mede(w, h, cx, cy, base, fundo) { const img = new ImageData(w, h); Object.assign(this, { w, h, cx, cy, base, img, px: new Uint32Array(img.data.buffer), fundo: new Uint32Array(fundo.data.buffer), extra: new Uint32Array(w * h), sujo: true }); }
  estilo(nome) { this.pele = ESTILOS[nome] || ESTILOS.cobalt; if (this.pele.nuvem) fazNuvens(); this.sujo = true; }
  passo(dt, t, anda) {
    const a = this.lon, b = this.lat; this.t = t / 1000;
    if (this.zvai) { const f = calmo.matches ? 1 : 1 - Math.exp(-dt / 130), z = this.zoom * (this.zvai / this.zoom) ** f; this.zoom = Math.abs(Math.log(this.zvai / z)) < .004 ? this.zvai : z; if (this.zoom === this.zvai) this.zvai = 0; this.sujo = true; }
    if (this.vai) { const dl = ((this.vai[0] - this.lon + 540) % 360) - 180, da = this.vai[1] - this.lat, f = calmo.matches ? 1 : 1 - Math.exp(-dt / 260); this.lon += dl * f; this.lat += da * f; if (Math.abs(dl) + Math.abs(da) < .2 / Math.max(1, this.zoom)) this.vai = null; this.sujo = true; }
    else if (anda && !this.puxa && !calmo.matches && t - this.solta > 7000 && this.zoom < 1.6) this.lon += dt * .003;
    if (this.zoom < GALAXIA && !calmo.matches) this.sujo = true;
    this.lon = (this.lon + 540) % 360 - 180; if (a !== this.lon || b !== this.lat) this.sujo = true;
  }
  para(lo, la) { this.vai = [lo, lim(la, -80, 80)]; if (this.zoom < .9) this.zvai = 1; this.solta = performance.now(); this.sujo = true; }
  gira(lon, lat) { this.vai = null; this.lon = (lon + 900) % 360 - 180; this.lat = lim(lat, -80, 80); this.solta = performance.now(); this.sujo = true; }
  zoomPara(z) { this.zvai = lim(z, LONGE, PERTO); this.solta = performance.now(); }
  // k: how much. With a point on the canvas, the place under it stays under it.
  aproxima(k, px, py) {
    const antes = px === undefined || this.zoom * k < 1 ? null : this.inverso(px, py); this.zvai = 0; this.zoom = lim(this.zoom * k, LONGE, PERTO); this.solta = performance.now(); this.sujo = true;
    if (antes) for (let v = 0; v < 3; v++) { const d = this.inverso(px, py); if (!d) break; this.vai = null; this.lon = (this.lon + lim((antes[0] - d[0] + 540) % 360 - 180, -40, 40) + 540) % 360 - 180; this.lat = lim(this.lat + lim(antes[1] - d[1], -30, 30), -80, 80); }
  }
  // place on the canvas; the third number is depth (> 0 is visible). alto: pixels above the ground
  ponto(lo, la, alto = 0) { const [x, y, z] = vetor(lo - this.lon, la), s = Math.sin(this.lat * RAD), c = Math.cos(this.lat * RAD), r = this.R; return [this.cx + x * r + x * alto * Math.min(1, 1.5 / this.zoom), this.cy - (y * c - z * s) * r - (y * c - z * s) * alto * Math.min(1, 1.5 / this.zoom) - alto * lim(this.zoom - 1.5, 0, 1), y * s + z * c]; }
  inverso(px, py) { const x = (px - this.cx) / this.R, y = (this.cy - py) / this.R, q = x * x + y * y; if (q >= 1) return null; const z = Math.sqrt(1 - q), s = Math.sin(this.lat * RAD), c = Math.cos(this.lat * RAD); return [((Math.atan2(x, z * c - y * s) / RAD + this.lon + 540) % 360) - 180, Math.asin(lim(y * c + z * s, -1, 1)) / RAD]; }
  // asks the worker for the squares in view; returns the levels to look at, finest first
  pecas() {
    if (!obra || this.zoom < .5) { quer = []; return []; } const { w, h } = this, n = lim(Math.round(Math.log2(this.R * RAD / K0) + .15), 0, NIVEIS - 1), vistas = new Map(); vez++;
    const passo = Math.max(6, Math.min(w, h) / 24); for (let y = 0; y <= h + passo; y += passo) for (let x = 0; x <= w + passo; x += passo) { const v = this.inverso(Math.min(x, w), Math.min(y, h)); if (!v) continue; const K = K0 << n, i = Math.floor((v[0] + 180) * K / LADO), j = Math.min((180 * K / LADO) - 1, Math.floor((90 - v[1]) * K / LADO)), d = Math.hypot(x - this.cx, y - this.cy), k = chave(n, i, j); if (!vistas.has(k) || vistas.get(k)[3] > d) vistas.set(k, [n, i, j, d]); }
    quer = []; for (const [k, v] of vistas) { const p = pecas.get(k); if (p) p.vez = vez; else if (!pedidas.has(k)) quer.push(v); } quer.sort((a, b) => a[3] - b[3]); quer.length = Math.min(quer.length, 60); pede();
    const niveis = []; for (let m = Math.min(NIVEIS - 1, n + 1); m >= 0; m--) { const K = K0 << m, L = 360 * K / LADO, g = new Array(L * L / 2); let tem = false; if (L > 64) { const mapa = new Map(); for (const [k, p] of pecas) if (Math.floor(k / 262144) === m) { mapa.set(k - m * 262144, p.t); p.vez = Math.max(p.vez, vez - 40); tem = true; } if (tem) niveis.push({ K, mapa }); } else { for (let i = 0; i < L; i++) for (let j = 0; j < L / 2; j++) { const p = pecas.get(chave(m, i, j)); if (p) { g[i * (L / 2) + j] = p.t; tem = true; } } if (tem) niveis.push({ K, g, L2: L / 2 }); } }
    const i = niveis.findIndex(q => q.K === K0 << n); if (i > 0 && !quer.length && !pedidas.size) niveis.splice(0, i); else if (i > 0) niveis.push(...niveis.splice(0, i)); return niveis;
  }
  desenha(g) {
    const { w, h, cx, cy, R, px, lon, zoom, pele: p, fundo } = this, s = Math.sin(this.lat * RAD), c = Math.cos(this.lat * RAD); this.nomes = [];
    const fora = p.espaco ? 1 : suave(1, .5, zoom), gx = suave(GALAXIA * 1.5, GALAXIA * .75, zoom); // how much space shows; how much galaxy
    if (cx - R > 0 || cy - R > 0 || cx + R < w || cy + R < h) { if (fora > 0 && gx < 1) { estrelas(w, h, lon, this.lat, this.t, this.extra); for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) px[k] = fora > BAYER[(j & 3) * 4 + (i & 3)] ? this.extra[k] : fundo[k]; } else px.set(fundo); }
    if (gx < 1) this.esfera(R, s, c);
    if (gx > 0) { const z = 9 * (zoom / GALAXIA); this.nomes = galaxia(w, h, { ...this.gal, zoom: lim(z, .75, 14), cx, cy }, this.t, this.extra); if (gx < .6) this.nomes = []; for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) if (gx > BAYER[(j & 3) * 4 + (i & 3)]) px[k] = this.extra[k]; }
    g.putImageData(this.img, 0, 0);
  }
  lua(R, S) { // the Moon, much closer than it is
    const { cx, cy, w, h, px } = this, a = this.lon * RAD + 1, r = R * .27, X = cx + Math.cos(a) * Math.min(R * 4.2, cx - r * 2), Y = cy - R * .9 + Math.sin(a) * R * .5; if (Math.sin(a) > 0 && Math.abs(X - cx) < R * 1.4) return;
    for (let j = Math.max(0, Math.floor(Y - r)); j < Math.min(h, Y + r); j++) for (let i = Math.max(0, Math.floor(X - r)); i < Math.min(w, X + r); i++) { const x = (i + .5 - X) / r, y = (Y - j - .5) / r, q = x * x + y * y; if (q >= 1) continue; const l = (x * S[0] + y * S[1] + Math.sqrt(1 - q) * Math.max(.35, S[2])) * 1.6 + (rnd(x * 4 + 9, y * 4 + 9) > .7 ? -.35 : 0), b = BAYER[(j & 3) * 4 + (i & 3)]; px[j * w + i] = [0xff36241e, 0xff74706e, 0xffb0b6b6, 0xffdee8ee][lim(Math.floor(l * 2.4 + b), 0, 3)]; }
  }
  esfera(R, s, c) {
    const { w, h, cx, cy, px, lon, zoom, pele: p } = this, F = Math.ceil(this.base * .1 * Math.min(1, zoom)), fr = p.ar ? (1 + F / R) ** 2 : 1, niveis = this.pecas(), nn = niveis.length;
    const [sx, sy] = sol(), S = vetor(sx - lon, sy), dia = suave(2, 4.5, zoom), vento = this.t * .3 | 0, G = 90 / Math.PI / R, passoG = zoom < 3 ? 30 : zoom < 9 ? 10 : zoom < 28 ? 5 : zoom < 70 ? 2 : 1, muitas = dia < 1 && p.nuvem;
    if (zoom < .7) this.lua(R, [S[0], c * S[1] - s * S[2], s * S[1] + c * S[2]]);
    for (let j = Math.max(0, Math.floor(cy - R - F)), J = Math.min(h, Math.ceil(cy + R + F)); j < J; j++) for (let i = Math.max(0, Math.floor(cx - R - F)), I = Math.min(w, Math.ceil(cx + R + F)); i < I; i++) {
      const x = (i + .5 - cx) / R, y = (cy - j - .5) / R, q = x * x + y * y; if (q >= 1 && q >= fr) continue; const b = BAYER[(j & 3) * 4 + (i & 3)], o = j * w + i;
      if (q >= 1) { if ((fr - q) / (fr - 1) > b * 1.25) px[o] = p.ar[(p.canto ? y - x > -.5 : x * S[0] + y * (c * S[1] - s * S[2]) > -.1) ? 0 : 1]; continue; }
      const z = Math.sqrt(1 - q), Y = y * c + z * s, Z = z * c - y * s, la = Math.asin(Y > 1 ? 1 : Y < -1 ? -1 : Y) / RAD, lo = (Math.atan2(x, Z) / RAD + lon + 540) % 360, sul = 90 - la; let v = -1;
      for (let e = 0; e < nn && v < 0; e++) { const { K, g, L2, mapa } = niveis[e], u = Math.min(360 * K - 1, lo * K | 0), t = Math.min(180 * K - 1, sul * K | 0), a = u / LADO | 0, d = t / LADO | 0, peca = mapa ? mapa.get(a * 512 + d) : g[a * L2 + d]; if (peca) v = peca[(t - d * LADO) * LADO + u - a * LADO]; }
      const kb = Math.min(BH - 1, sul * 2 | 0) * BW + (lo * 2 | 0) % BW; if (v < 0) v = BASE[kb];
      const k = v & 15, escuro = v & SOMBRA2 ? 2 : v & SOMBRA ? 1 : 0; let luz = x * S[0] + Y * S[1] + Z * S[2], cor; luz += (1 - luz) * dia; // the night fades out as you come closer
      if (p.traco) { // two inks: sea in lines, night in solid ink with the coast in white
        const som = (.3 - luz) / .4, terra = k > 2 && k !== 10 && k !== 12; let tinta;
        if (som > .72 && v & COSTA) tinta = 0; else if (som >= 1) tinta = !(v & (LUZ | LUZ2)); else if (v & (COSTA | FRONTEIRA) || k === 10) tinta = 1; else if (k === 11) tinta = escuro !== 1;
        else if (!terra) tinta = k !== 12 && (k === 2 ? j % (zoom > 3 ? 4 : 2) === 0 && (zoom < 3 || (i + j) % 5 > 0) : j % 3 === 0 && (k === 1 || (i + j) % 7 > 0)) || som > b;
        else tinta = (k > 7 ? (i + j) % 3 === 0 : k === 3 ? i % 3 === 0 && j % 3 === (i / 3 & 1) : k === 5 ? i % 5 === 0 && j % 5 === 0 : false) || (zoom > 3 && escuro && (i + j) % (4 - escuro) === 0) || som > b;
        cor = p.traco[tinta || q > 1 - 3 / R ? 1 : 0];
      } else {
        let n; if (p.canto) { const l = (-x * .5 + y * .5 + z * .72) * 2.5 + .5; n = 2 - lim(Math.floor(l + b), 0, 2); if (n === 2 && l < .2 && p.cidade && v & (LUZ | LUZ2)) n = 9; } else { n = luz < 0 ? (1 + luz / .105 > b ? 1 : 2) : luz / .3 > b ? 0 : 1; if (n === 2 && v & (LUZ | LUZ2)) n = v & LUZ2 ? 9 : 8; }
        if (escuro && n < 2) n = escuro === 1 ? 1 : 3; const paleta = q > .88 && (q - .88) / .14 > b ? p.borda : p.cores; cor = n > 7 ? p.cidade[n - 8] : paleta[k][n];
        if (p.grade && k < 3) { const e = G / (z > .3 ? z : .3), l1 = lo % passoG, l2 = (la + 180) % passoG, gl = Math.min(l1, passoG - l1) * Math.cos(la * RAD), ga = Math.min(l2, passoG - l2); if ((gl < e && Math.abs(la) < 76) || ga < e) cor = paleta[2][n > 7 ? 2 : n]; }
        if (v & FRONTEIRA) cor = n === 2 ? mistura(cor, p.frente, .5) : p.frente;
        if (muitas) { const u = nuvem[kb - kb % BW + (kb % BW + vento) % BW]; if (u && (u === 2 || b > .5) && b >= dia) cor = p.nuvem[n > 2 ? 2 : n]; }
      }
      px[o] = cor;
    }
  }
}
// drag turns, pinch or wheel zooms, click points, arrow keys turn
export function mao(cv, gl, { clique, passa }) {
  const dedos = new Map(); let p = null, pinca = 0;
  const aqui = e => { const r = cv.getBoundingClientRect(), k = cv.width / r.width; return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; };
  const larga = e => { dedos.delete(e.pointerId); if (dedos.size < 2) pinca = 0; if (!dedos.size) { p = null; gl.puxa = false; gl.solta = performance.now(); } };
  cv.addEventListener('pointerdown', e => { if (e.button) return; const [x, y] = aqui(e); dedos.set(e.pointerId, [x, y]); cv.setPointerCapture(e.pointerId); gl.puxa = true; gl.vai = null; p = { x, y, lon: gl.lon, lat: gl.lat, ...gl.gal, foi: dedos.size > 1 ? 99 : 0 }; });
  cv.addEventListener('pointermove', e => {
    const [x, y] = aqui(e); if (!dedos.has(e.pointerId)) { passa(x, y); return; } dedos.set(e.pointerId, [x, y]);
    if (dedos.size > 1) { const [a, b] = [...dedos.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinca) gl.aproxima(q / pinca, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinca = q; p = null; return; }
    if (!p) { p = { x, y, lon: gl.lon, lat: gl.lat, ...gl.gal, foi: 99 }; return; }
    const dx = x - p.x, dy = y - p.y, k = 60 / gl.R; p.foi = Math.max(p.foi, Math.hypot(dx, dy)); if (p.foi < 3) return; if (gl.zoom < GALAXIA) { gl.gal = { yaw: p.yaw - dx * .012, pitch: lim(p.pitch + dy * .012, .1, 1.52) }; gl.sujo = true; return; } const G = gl.zoom < .8 ? k * gl.zoom : k; gl.gira(p.lon - dx * G / Math.max(.4, Math.cos(p.lat * RAD)), p.lat + dy * G);
  });
  cv.addEventListener('pointerup', e => { const q = p; larga(e); if (q && q.foi < 3) clique(q.x, q.y); });
  cv.addEventListener('pointercancel', larga); cv.addEventListener('pointerleave', () => passa(null));
  cv.addEventListener('wheel', e => { e.preventDefault(); gl.aproxima(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0024)), ...aqui(e)); }, { passive: false });
  cv.addEventListener('keydown', e => { const k = 12 / Math.max(1, gl.zoom), m = { ArrowLeft: [-k, 0], ArrowRight: [k, 0], ArrowUp: [0, k], ArrowDown: [0, -k] }[e.key]; if (m && gl.zoom < GALAXIA) { e.preventDefault(); gl.gal = { yaw: gl.gal.yaw + Math.sign(m[0]) * .1, pitch: lim(gl.gal.pitch + Math.sign(m[1]) * .1, .1, 1.52) }; gl.sujo = true; } else if (m) { e.preventDefault(); gl.gira(gl.lon + m[0], gl.lat + m[1]); } else if (e.key === '+' || e.key === '=') gl.zoomPara((gl.zvai || gl.zoom) * 1.6); else if (e.key === '-') gl.zoomPara((gl.zvai || gl.zoom) / 1.6); });
}
