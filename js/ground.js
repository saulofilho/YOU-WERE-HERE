// The ground: turns outlines into a grid of texels. The page paints the whole world once, roughly;
// the worker (tiles.js) paints small squares with the detailed outlines as you zoom in.
import { TERRAS, LAGOS, GELOS } from './earth.js'; import { ZONAS } from './zones.js'; import { rnd } from './px.js';
export const LADO = 180, K0 = 4, NIVEIS = 7; // a tile is LADO texels wide; level n has K0 * 2^n texels per degree
// a texel: ground kind in the low 4 bits, then flags
// 0 deep sea, 1 sea, 2 shallows, 3 forest, 4 grass, 5 sand, 6 taiga, 7 ice, 8 mountains, 9 peaks, 10 river or lake, 11 town, 12 surf
export const COSTA = 16, FRONTEIRA = 32, LUZ = 64, LUZ2 = 128, SOMBRA = 256, SOMBRA2 = 512;
const RAD = Math.PI / 180, lim = (v, a, b) => Math.max(a, Math.min(b, v)), suave = t => t * t * (3 - 2 * t);
export const vetor = (lo, la) => { const a = lo * RAD, b = la * RAD; return [Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)]; };
export function ruido(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = suave(x - X), v = suave(y - Y), w = suave(z - Z), a = X + Z * 57, b = Y + Z * 131, m = (p, q, t) => p + (q - p) * t;
  return m(m(m(rnd(a, b), rnd(a + 1, b), u), m(rnd(a, b + 1), rnd(a + 1, b + 1), u), v), m(m(rnd(a + 57, b + 131), rnd(a + 58, b + 131), u), m(rnd(a + 57, b + 132), rnd(a + 58, b + 132), u), v), w) - .5;
}
const SECA = [[-17, 35, 14, 32], [35, 60, 13, 35], [60, 75, 24, 45], [75, 110, 36, 47], [115, 142, -31, -20], [13, 25, -30, -18], [-116, -102, 24, 40], [-71, -67, -30, -18]];
const MATA = [[-78, -48, -14, 6], [9, 30, -6, 6], [95, 150, -10, 20], [-54, -39, -30, -14], [-92, -77, 8, 18]];
const SERRAS = [[-78, 5, -77, -10, 3], [-77, -10, -68, -18, 3.4], [-68, -18, -71, -40, 2.4], [-71, -40, -73, -52, 1.6], [-150, 63, -125, 55, 2.6], [-125, 55, -106, 38, 3.4], [-106, 38, -100, 20, 2.2], [6.8, 44.2, 7.3, 45.9, .8], [7.3, 45.9, 13.6, 47.2, .85], [36, 38, 50, 34, 2], [70, 36, 80, 32, 3.6], [80, 32, 98, 28, 4], [70, 40, 95, 48, 2.4], [58, 52, 62, 67, 1.6], [36, 10, 38, 0, 2], [28, -29, 30, -26, 1.4], [138, 35, 140, 38, 1], [168, -45, 172, -42, 1], [-8, 31, 2, 34, 1.4], [138, -5, 145, -6, 1.6], [147, -37, 149, -30, 1]];
const dentro = (l, x, y) => { for (const b of l) if (x > b[0] && x < b[1] && y > b[2] && y < b[3]) return true; return false; };
function serra(x, y) { let m = -9; for (const [a, b, c, d, r] of SERRAS) { const e = c - a, f = d - b, t = lim(((x - a) * e + (y - b) * f) / (e * e + f * f), 0, 1), p = x - a - e * t, q = y - b - f * t; m = Math.max(m, 1 - Math.sqrt(p * p + q * q) / r); } return m; }

// lines: { t: kind, z: zoom it appears at, p: [lon, lat, ...], b: [west, east, south, north] }
export function linha(t, z, p) { const b = [999, -999, 999, -999]; for (let i = 0; i < p.length; i += 2) { b[0] = Math.min(b[0], p[i]); b[1] = Math.max(b[1], p[i]); b[2] = Math.min(b[2], p[i + 1]); b[3] = Math.max(b[3], p[i + 1]); } return { t, z, p, b }; }
export const RUDES = [...TERRAS.map(p => linha(0, 0, p)), ...LAGOS.map(p => linha(1, 0, p)), ...GELOS.map(p => linha(4, 0, p))];
export function abreMapa(buf) { // assets/map.bin, written by tools/map.mjs
  const a = new Uint8Array(buf), l = []; let o = 0; const v = () => { let r = 0, s = 0, b; do { b = a[o++]; r |= (b & 127) << s; s += 7; } while (b > 127); return r; }, zz = () => { const r = v(); return r & 1 ? -(r + 1) / 2 : r / 2; };
  while (o < a.length) { const t = a[o++], z = a[o++] / 10, n = v(), p = new Float32Array(n * 2); let x = 0, y = 0; for (let i = 0; i < n; i++) { p[i * 2] = (x += zz()) / 1000; p[i * 2 + 1] = (y += zz()) / 1000; } l.push(linha(t, z, p)); } return l;
}

function enche(m, W, H, K, i0, j0, lista, bit) { // even-odd fill, row by row
  const cortes = Array.from({ length: H }, () => []);
  for (const { p, b } of lista) {
    const by = (90 - b[3]) * K - j0, cy = (90 - b[2]) * K - j0, ax = (b[0] + 180) * K - i0, bx = (b[1] + 180) * K - i0; if (by > H || cy < 0 || ax > W || bx < 0) continue;
    if (K > 30 && bx - ax < 1.5 && cy - by < 1.5) { const i = Math.floor(ax), j = Math.floor(by); if (i >= 0 && j >= 0 && i < W && j < H) m[j * W + i] |= bit; continue; } // an islet still gets one texel
    for (let i = 0, q = p.length - 2; i < p.length; q = i, i += 2) {
      const y0 = (90 - p[q + 1]) * K - j0 - .5, y1 = (90 - p[i + 1]) * K - j0 - .5; if (y0 === y1 || (y0 < 0 && y1 < 0) || (y0 >= H && y1 >= H)) continue;
      const x0 = (p[q] + 180) * K - i0 - .5, x1 = (p[i] + 180) * K - i0 - .5; if (x0 > W && x1 > W) continue; const f = (x1 - x0) / (y1 - y0);
      for (let j = Math.max(0, Math.ceil(Math.min(y0, y1))), J = Math.min(H, Math.ceil(Math.max(y0, y1))); j < J; j++) cortes[j].push(x0 + (j - y0) * f);
    }
  }
  cortes.forEach((c, j) => { if (c.length & 1) c.push(W); c.sort((a, b) => a - b); for (let e = 0; e < c.length; e += 2) for (let i = Math.max(0, Math.ceil(c[e])), I = Math.min(W, Math.ceil(c[e + 1])); i < I; i++) m[j * W + i] |= bit; });
}
function risca(W, H, K, i0, j0, { p, b }, f) {
  if ((90 - b[3]) * K - j0 > H || (90 - b[2]) * K - j0 < 0 || (b[0] + 180) * K - i0 > W || (b[1] + 180) * K - i0 < 0) return; let ant = -1;
  for (let e = 2; e < p.length; e += 2) {
    const x0 = (p[e - 2] + 180) * K - i0, y0 = (90 - p[e - 1]) * K - j0, x1 = (p[e] + 180) * K - i0, y1 = (90 - p[e + 1]) * K - j0; if (Math.min(x0, x1) > W || Math.max(x0, x1) < 0 || Math.min(y0, y1) > H || Math.max(y0, y1) < 0) continue;
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1)); for (let s = 0; s <= n; s++) { const x = Math.floor(x0 + (x1 - x0) * s / n), y = Math.floor(y0 + (y1 - y0) * s / n), k = y * W + x; if (k !== ant && x >= 0 && y >= 0 && x < W && y < H) { f(k, x, y); ant = k; } }
  }
}

// Paints W x H texels from column i0, row j0, at K texels per degree. mar(lon, lat): distance to land in half degrees.
export function pinta(K, i0, j0, W, H, linhas, mar, cidades = []) {
  const M = 2, w = W + M * 2, h = H + M * 2, a0 = i0 - M, b0 = j0 - M, m = new Uint8Array(w * h), sai = new Uint16Array(W * H), alt = new Float32Array(w * h), nivel = Math.log2(K / K0), z = nivel + 2.5, oit = Math.max(1, Math.round(nivel) + 2);
  enche(m, w, h, K, a0, b0, linhas.filter(l => l.t === 0), 1);
  if (K <= 16) for (const p of ZONAS.values()) { // a zone city on an island too small for this grid: it gets an island
    const ci = Math.floor((p.lo + 180) * K) - a0, cj = Math.floor((90 - p.la) * K) - b0; if (ci < 1 || cj < 1 || ci > w - 3 || cj > h - 3) continue; let tem = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) tem |= m[(cj + y) * w + ci + x]; if (!tem) m[cj * w + ci] = m[cj * w + ci + 1] = 1; }
  enche(m, w, h, K, a0, b0, linhas.filter(l => l.t === 1 && l.z <= z + 2), 2); enche(m, w, h, K, a0, b0, linhas.filter(l => l.t === 4 && l.z <= z + 4), 4);
  for (let j = 0; j < h; j++) { const e = Math.max(0, -a0), d = Math.min(w - 1, 360 * K - 1 - a0); for (let i = 0; i < e; i++) m[j * w + i] = m[j * w + e]; for (let i = d + 1; i < w; i++) m[j * w + i] = m[j * w + d]; } // the date line is not a coast
  const chao = new Uint8Array(w * h), serraEm = new Float32Array(w * h);
  for (let j = 0; j < h; j++) { const y = 90 - (b0 + j + .5) / K, sb = Math.sin(y * RAD), cb = Math.cos(y * RAD); for (let i = 0; i < w; i++) {
    const k = j * w + i, x = (a0 + i + .5) / K - 180, a = cb * Math.sin(x * RAD), c = cb * Math.cos(x * RAD), r = rnd(a0 + i, b0 + j), n0 = ruido(a * 8 + 9, sb * 8 + 9, c * 8 + 9) * 14;
    if (!(m[k] & 1)) { const q = n0 + (r - .5) * 2, d = mar(x, y) + (r - .5) * .7; chao[k] = Math.abs(y + q * .4) > 82 ? 7 : d < 4 + n0 * .12 ? 2 : d < 9 ? 1 : 0; continue; }
    if (m[k] & 2) { chao[k] = 10; continue; } if (m[k] & 4 || y < -62) { chao[k] = 7; alt[k] = ruido(a * 300, sb * 300, c * 300); continue; }
    let f = 60, g = .5, al = 0, fino = 0; for (let o = 0; o < oit; o++, f *= 2.1, g *= .62) { const v = ruido(a * f + 60, sb * f + 60, c * f + 60); al += v * g; if (o) fino += v; }
    const q = n0 + (r - .5) * 2 + fino * 3, s = serra(x + q * .3, y + q * .22) + ruido(a * 34 + 60, sb * 34 + 60, c * 34 + 60) * 1.1 + al * .5; alt[k] = al; serraEm[k] = s;
    chao[k] = y + q * .5 > 76 ? 7 : s > .7 ? 9 : s > .2 ? 8 : dentro(SECA, x + q, y + q * .6) ? 5 : dentro(MATA, x + q, y + q * .6) ? (fino * 2 + n0 * .1 > 1.1 ? 4 : 3) : y + q * .5 > 54 ? 6 : n0 + fino * 7 + (r - .5) * 3 > 1 ? 3 : 4;
  } }
  const fim = .5 * .62 ** (oit - 1), marca = (k, f) => { const i = k % w - M, j = (k / w | 0) - M; if (i >= 0 && j >= 0 && i < W && j < H) f(j * W + i, i, j); };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = (j + M) * w + i + M, o = j * W + i, terra = m[k] & 1 && !(m[k] & 2), agua = e => !(m[e] & 1), beira = agua(k - 1) || agua(k + 1) || agua(k - w) || agua(k + w); let c = chao[k];
    if (terra) {
      if (beira) { c |= COSTA; if (nivel >= 3 && chao[k] !== 7 && Math.abs(90 - (j0 + j) / K) < 58 && rnd(i0 + i >> 2, j0 + j >> 2) > .3) c = 5 | COSTA; }
      const v = (alt[k] - alt[k + w + 1]) / fim, dura = chao[k] === 8 || chao[k] === 9 ? 2.2 : chao[k] === 3 || chao[k] === 6 ? 1.35 : 1; if (nivel >= 0 && v * dura > .62) c |= v * dura > 1.1 ? SOMBRA2 : SOMBRA;
    } else if (m[k] & 1) { if (nivel >= 2 && (!(m[k - w] & 2) || !(m[k - 1] & 2))) c |= SOMBRA; }
    else if (chao[k] !== 7) {
      if (nivel >= 1) { const t = e => m[e] & 1; if (t(k - 1) || t(k + 1) || t(k - w) || t(k + w)) c = 12; }
      if (nivel >= 2 && c !== 12) { const I = i0 + i, J = j0 + j, b = I + (rnd(J, 7) * 40 | 0); if (rnd(b / 5 | 0, J) > .986 && b % 5 < 3) c |= SOMBRA; } // short waves
    }
    sai[o] = c;
  }
  if (nivel >= .5) for (const l of linhas) if (l.t === 2 && l.z <= z + .6) risca(w, h, K, a0, b0, l, k => marca(k, o => { const c = sai[o] & 15; if (c > 2 && c < 10 && c !== 7) sai[o] = 10; }));
  for (const [, lo, la, pop] of cidades) { // towns grow with their population; their lights show from far away at night
    const x = (lo + 180) * K - i0, y = (90 - la) * K - j0, cos = Math.max(.2, Math.cos(la * RAD)), r = Math.sqrt(Math.max(pop, 4)) * .0018 * K; if (x < -r / cos - 2 || y < -r - 2 || x > W + r / cos + 2 || y > H + r + 2) continue;
    if (nivel < 3) { if (pop < (nivel < 1 ? 900 : 250)) continue; const g = Math.min(16, 2 + Math.sqrt(pop) / 9 | 0); for (let q = 0; q < g; q++) { const u = rnd(q, lo * 9) * K * Math.min(1.6, .3 + pop / 9000), v = rnd(q + 50, la * 9) * 6.283, i = Math.floor(x + Math.cos(v) * u / cos), j = Math.floor(y + Math.sin(v) * u); if (i >= 0 && j >= 0 && i < W && j < H && (sai[j * W + i] & 15) > 2) sai[j * W + i] |= u < K * .3 ? LUZ2 : LUZ; } }
    if (nivel < 2 || r < .5) continue;
    for (let j = Math.max(0, Math.floor(y - r * 1.5)); j < Math.min(H, y + r * 1.5); j++) for (let i = Math.max(0, Math.floor(x - r * 1.5 / cos)); i < Math.min(W, x + r * 1.5 / cos); i++) {
      const o = j * W + i, c = sai[o] & 15; if (c < 3 || c === 7 || c === 10 || c === 12) continue; const dx = (i + .5 - x) * cos, dy = j + .5 - y, d = Math.hypot(dx, dy) / r + ruido((i0 + i) * .22, (j0 + j) * .22, 3) * .9 + ruido((i0 + i) * .6, (j0 + j) * .6, 8) * .5;
      if (d < 1) sai[o] = 11 | sai[o] & COSTA | ((i0 + i) % 3 === 0 || (j0 + j) % 3 === 0 ? SOMBRA : rnd(i0 + i, j0 + j) > .82 ? SOMBRA2 : 0) | LUZ2;
    }
  }
  if (nivel >= 1.5) for (const l of linhas) if (l.t === 3 && l.z <= z + 2) risca(w, h, K, a0, b0, l, k => marca(k, (o, i, j) => { if ((i0 + i + j0 + j) % 4 < 2 && (sai[o] & 15) !== 12) sai[o] |= FRONTEIRA; }));
  return sai;
}
// the whole world, two texels per degree, with the distance from every sea texel to land
export const BW = 720, BH = 360;
export function mundo() {
  const m = new Uint8Array(BW * BH), d = new Uint8Array(BW * BH); enche(m, BW, BH, 2, 0, 0, RUDES.filter(l => l.t === 0), 1); for (let k = 0; k < d.length; k++) d[k] = m[k] ? 0 : 12;
  for (let r = 1; r < 12; r++) for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) { const k = j * BW + i; if (d[k] === 12 && (d[j * BW + (i + 1) % BW] === r - 1 || d[j * BW + (i + BW - 1) % BW] === r - 1 || (j && d[k - BW] === r - 1) || (j < BH - 1 && d[k + BW] === r - 1) || (r % 2 && j && j < BH - 1 && (d[k - BW - 1] === r - 1 || d[k - BW + 1] === r - 1 || d[k + BW - 1] === r - 1 || d[k + BW + 1] === r - 1)))) d[k] = r; }
  const em = (i, j) => d[lim(j, 0, BH - 1) * BW + (i + BW) % BW];
  return (lo, la) => { const x = (lo + 180) * 2 - .5, y = (90 - la) * 2 - .5, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j; return (em(i, j) * (1 - u) + em(i + 1, j) * u) * (1 - v) + (em(i, j + 1) * (1 - u) + em(i + 1, j + 1) * u) * v; };
}
