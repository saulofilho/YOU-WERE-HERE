// What is behind and beyond the globe: stars, the Moon and the Milky Way. From WEB-GALAXY (js/scenes.js, js/draw.js).
import { P, RGBA, frame, quantize, mirror, clear } from './sky-palette.js'; import { rng, noise, clamp, smooth } from './noise.js';
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function basis(yaw, pitch) { const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pitch), s = Math.sin(pitch); return { f: [c * a, c * b, s], r: [-b, a, 0], u: [-s * a, -s * b, c] }; }
function project(cam, p) { const q = [p[0] - cam.at[0], p[1] - cam.at[1], p[2] - cam.at[2]], d = cam.dist - dot(q, cam.f); if (d < .02) return null; const k = cam.focal / d; return [cam.cx + dot(q, cam.r) * k, cam.cy - dot(q, cam.u) * k, d, k]; }
function plot(fb, x, y, c, w = 1) { x = Math.floor(x); y = Math.floor(y); if (y < 0 || y >= fb.H) return; for (; w--; x++) if (x >= 0 && x < fb.W) fb.over[y * fb.W + x] = c; }
function sparkle(fb, x, y, c, dim, arm) { for (let i = 1; i <= arm; i++) for (const [a, b] of [[i, 0], [-i, 0], [0, i], [0, -i]]) plot(fb, x + a, y + b, i > arm / 2 ? dim : c); plot(fb, x, y, P.ice[5]); }
const SKY = (() => { const r = rng(4), l = []; for (let i = 0; i < 1500; i++) { const z = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - z * z), m = r(); l.push([[s * Math.cos(a), s * Math.sin(a), z], m > .97 ? P.ice[5] : m > .85 ? P.ice[4] : m > .7 ? P.grey[6] : m > .4 ? P.grey[4] : P.grey[3], r()]); } return l; })();
const BAND = (() => { const r = rng(12), l = [], n = [-.8676, -.1981, .4560], a = [.1981, -.8676, 0].map(v => v / .89), b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]]; for (let i = 0; i < 15000; i++) { const q = r() * 6.2832, h = (r() + r() + r() - 1.5) * .3, c = Math.cos(q), s = Math.sin(q), p = [0, 1, 2].map(k => a[k] * c + b[k] * s + n[k] * h), d = noise(p[0] * 5 + 9, p[1] * 5 + 9, p[2] * 5 + 9); if (d > .4) l.push([p, d > .72 ? P.rose[1] : d > .6 ? P.night[6] : d > .5 ? P.night[5] : P.night[4], .5]); } return l; })();
function sky(fb, b, t, band) { const k = Math.max(fb.W, fb.H) * .9; for (const list of band ? [BAND, SKY] : [SKY]) for (const [p, col, q] of list) { const d = -dot(p, b.f); if (d < .3) continue; plot(fb, fb.W / 2 + dot(p, b.r) * k / d, fb.H / 2 - dot(p, b.u) * k / d, (t * .4 + q * 9) % 9 < .15 ? P.grey[2] : col); } }

const SUN_AT = [0, -.53, 0], TURN = .02, ARM = -.064, WIND = 4, armAngle = (r, k) => ARM + k * Math.PI / 2 + Math.log(r / .2) * WIND;
const GALAXY = (() => {
  const r = rng(26), g = () => (r() + r() + r() + r() - 2) * .87, L = [], add = (x, y, z, c, glow, q) => L.push([x, y, z, c, glow, q ?? r()]), pick = (...a) => a[r() * a.length | 0];
  for (let i = 0; i < 2300; i++) { const a = g() * .13, b = g() * .062; add(a, b, g() * .042, pick(P.gold[4], P.gold[4], P.gold[5], P.gold[5], P.gold[6], P.sand[4]), 2); }
  for (let i = 0; i < 11500; i++) {
    const k = r() < .8 ? pick(0, 2) : pick(1, 3), R = .19 + .85 * r() ** .8, major = k % 2 === 0, a = armAngle(R, k), w = (major ? .062 : .034) * (.6 + R), n = noise(Math.cos(a) * R * 9 + 20, Math.sin(a) * R * 9 + 20, k * 7);
    if (n < .3 && r() < .75) continue;
    const q = R + g() * w, d = g() * .05, x = Math.cos(a + d) * q, y = Math.sin(a + d) * q, core = Math.abs(q - R) < w * .45;
    const c = n > .62 && core ? pick(P.rose[4], P.rose[5], P.rose[4], P.rose[3]) : core ? pick(P.ice[1], P.ice[2], P.ice[3], P.ice[3], P.ice[4], P.ice[5]) : R > .8 && r() < .2 ? pick(P.gold[5], P.gold[6]) : pick(P.ice[0], P.ice[0], P.ice[1], P.ice[1], P.night[7], P.night[6]);
    add(x, y, g() * .012, c, n > .62 && core ? 3 : 1);
  }
  for (let i = 0; i < 420; i++) { const t = g(), a = -Math.PI / 2 + t * .42, q = .53 + t * .05 + g() * .018; add(Math.cos(a) * q, Math.sin(a) * q, g() * .01, pick(P.ice[1], P.ice[2], P.ice[3]), 1); }
  for (let i = 0; i < 1500; i++) { const R = .1 + r() * 1.05, a = r() * 6.283; add(Math.cos(a) * R, Math.sin(a) * R, g() * .03, pick(P.night[6], P.night[7], P.ice[0], P.gold[4], P.sand[4]), .3); }
  for (let i = 0; i < 260; i++) { const R = .2 + r() * .9, a = r() * 6.283, z = g(); add(Math.cos(a) * R * .7, Math.sin(a) * R * .7, z * .5, pick(P.sand[3], P.gold[3], P.grey[4]), 0); }
  return L;
})();
const GLOW = [null, [52, 58, 190], [96, 62, 150], [120, 62, 170]], spin = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]; };
let fb = null; const quadro = (W, H) => { if (!fb || fb.W !== W || fb.H !== H) fb = frame(W, H); clear(fb); return fb; };
const cores = (out, k0 = 0) => { for (let k = 0; k < out.length; k++) out[k] = RGBA[fb.idx[k]]; };

// The sky around the Earth. lon and lat are where the globe looks from.
export function estrelas(W, H, lon, lat, t, out) { const f = quadro(W, H); sky(f, basis(-lon * Math.PI / 180, lat * Math.PI / 180), t, true); for (let k = 0; k < out.length; k++) out[k] = RGBA[f.over[k]]; }
// The Milky Way. v: { yaw, pitch, zoom, cx, cy }. Close up it is centred on the Sun, far away on the whole galaxy. Returns the names to write.
export function galaxia(W, H, v, t, out) {
  const f = quadro(W, H), flat = smooth(.62, .3, v.pitch), a = -t * TURN, perto = smooth(1.2, 5, v.zoom), dist = 2.6, cam = { ...basis(v.yaw, v.pitch), at: spin(SUN_AT, a).map(q => q * perto), dist: dist / v.zoom, focal: Math.min(v.cx, H * .98) / 1.1 * dist, cx: v.cx, cy: v.cy - flat * .1 * H };
  sky(f, cam, t, false);
  const gw = Math.ceil(W / 4), gh = Math.ceil(H / 4), A = new Float32Array(gw * gh * 3), ca = Math.cos(a), sa = Math.sin(a), px = [];
  for (const [x, y, z, c, glow, q] of GALAXY) {
    const s = project(cam, [x * ca - y * sa, x * sa + y * ca, z]); if (!s) continue; const X = s[0] | 0, Y = s[1] | 0; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
    if (glow) { const k = ((Y >> 2) * gw + (X >> 2)) * 3, G = GLOW[Math.max(1, glow | 0)], e = Math.min(4, v.zoom * v.zoom) * .055 * (glow < 1 ? .4 : 1); A[k] += G[0] * e; A[k + 1] += G[1] * e; A[k + 2] += G[2] * e; }
    if ((t * .5 + q * 7) % 7 > .2 && q < .42 + v.zoom * .22) px.push(X, Y, c, s[2] < cam.dist && q < .3 ? 2 : 1);
  }
  let S = A; for (let n = 0; n < 3; n++) { const D = new Float32Array(A.length); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) for (let c = 0; c < 3; c++) { let s = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) s += S[(clamp(y + j, 0, gh - 1) * gw + clamp(x + i, 0, gw - 1)) * 3 + c]; D[(y * gw + x) * 3 + c] = s / 9; } S = D; }
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 3) { const k = ((y >> 2) * gw + (x >> 2)) * 3; for (let c = 0; c < 3; c++) { const g = S[k + c]; f.rgb[i + c] = (c === 2 ? 190 : 125) * g / (g + (c === 2 ? 130 : 170)); } }
  for (let i = 0; i < px.length; i += 4) plot(f, px[i], px[i + 1], px[i + 2], px[i + 3]);
  const sun = project(cam, spin(SUN_AT, a)); if (sun) sparkle(f, sun[0], sun[1], P.gold[6], P.gold[4], 3 + (t * 2 & 1));
  quantize(f); if (flat > 0) mirror(f, H * (.74 + (1 - flat) * .5), t); cores(out);
  const at = (r, k) => project(cam, spin([Math.cos(armAngle(r, k)) * r, Math.sin(armAngle(r, k)) * r, 0], a)), nomes = [[sun, 'You were here', 1]];
  if (v.pitch > .5 && v.zoom < 2) nomes.push([project(cam, [0, 0, 0]), 'Galactic centre'], [at(.8, 0), 'Perseus Arm'], [at(.72, 2), 'Scutum-Centaurus Arm'], [at(.5, 1), 'Sagittarius Arm'], [at(.85, 3), 'Outer Arm']);
  return nomes.filter(n => n[0]).map(([p, texto, eu]) => ({ x: p[0], y: p[1], texto, eu }));
}
