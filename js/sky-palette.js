// One fixed palette for the whole sky. Scenes paint in RGB; quantize() snaps every pixel to it with a 4x4 dither.
const RAMPS = {
  night: '000000 05060f 0b0d24 14143a 1e1c54 2b2a72 3a3c94 4a55b4',
  ice: '2f5fb0 4a86d6 72ace8 9accf6 c4e6fc ffffff',
  rose: '2a1a3e 45305e 684a80 9a5c98 cf6f9c f29ab4',
  gold: '2a1408 4e240c 7c3a10 b05a16 e08a26 f8b448 fcd884 fff2c8',
  sand: '3a1c14 5e2a1c 8a3e24 b05c38 cc8458 dcae84 ead0ac f4e8d0',
  fire: '5a1010 9a2418 d4442a f07850',
  grey: '101014 1e1f24 33343a 4e5056 6e7074 929492 b6b6b0 dad8ce',
  teal: '06202a 0c3c48 166470 2c9494 66c4bc b0ece0',
  leaf: '12301c 28502a 4c7a36 86a04e',
  sea: '0a2448 123c72 1c5c9c',
};
const hex = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
export const PAL = [], P = {};
for (const [k, v] of Object.entries(RAMPS)) P[k] = v.split(' ').map(h => PAL.push(hex(h)) - 1);
export const rgb = (k, i) => PAL[P[k][i]];
export const RGBA = new Uint32Array(PAL.map(([r, g, b]) => (255 << 24 | b << 16 | g << 8 | r) >>> 0));

const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
function lab([r, g, b]) {
  r = lin(r); g = lin(g); b = lin(b);
  const l = Math.cbrt(.4122 * r + .5363 * g + .0515 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b);
  return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s];
}
const LABS = PAL.map(lab);
export function nearest(c) {
  const [L, a, b] = lab(c); let best = 0, bd = 9;
  LABS.forEach((q, i) => { const d = (L - q[0]) ** 2 + 2 * ((a - q[1]) ** 2 + (b - q[2]) ** 2); if (d < bd) { bd = d; best = i; } });
  return best;
}
const LUT = new Uint8Array(32768);
for (let i = 0; i < 32768; i++) LUT[i] = nearest([(i >> 10) * 8.226, (i >> 5 & 31) * 8.226, (i & 31) * 8.226]);
LUT[0] = 0;
// For each colour, the palette colour that is the same thing seen in dark water.
export const DIM = new Uint8Array(PAL.map(([r, g, b]) => nearest([r * .5, g * .53, b * .66])));

const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x, y) => (B4[(y & 3) << 2 | x & 3] + .5) / 16;
export const bayer8 = (x, y) => (B4[(y & 3) << 2 | x & 3] + [0, 2, 3, 1][(y >> 2 & 1) << 1 | x >> 2 & 1] / 4 + .125) / 16;

export function frame(W, H) {
  return { W, H, rgb: new Float32Array(W * H * 3), over: new Uint8Array(W * H), idx: new Uint8Array(W * H) };
}
export const clear = fb => { fb.rgb.fill(0); fb.over.fill(0); };
export function quantize(fb) {
  const { W, H, rgb: c, over, idx } = fb;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    if (over[i]) { idx[i] = over[i]; continue; }
    const r = c[i * 3], g = c[i * 3 + 1], b = c[i * 3 + 2], m = Math.max(r, g, b);
    if (m < 2) { idx[i] = 0; continue; }
    const d = (bayer(x, y) - .5) * 20 * Math.min(1, m / 50);
    const q = v => v <= 0 ? 0 : v >= 251 ? 31 : (v + 4) >> 3;
    idx[i] = LUT[q(r + d) << 10 | q(g + d) << 5 | q(b + d)];
  }
}
// The still lake: rows under the horizon repeat the rows above, dimmed and broken by ripples.
export function mirror(fb, y0, t) {
  const { W, H, idx } = fb; y0 = Math.round(y0);
  if (y0 >= H || y0 < 1) return;
  for (let y = y0; y < H; y++) {
    const d = y - y0, src = y0 - 1 - Math.round(d * 1.15 + Math.sin(d * .9 - t * 2.2) * Math.min(3, d * .12));
    const s = Math.round(Math.sin(d * .55 + t * 1.7) * Math.min(3, d * .1));
    for (let x = 0; x < W; x++) {
      const sx = Math.min(W - 1, Math.max(0, x + s));
      const c = src >= 0 ? idx[src * W + sx] : 0;
      idx[y * W + x] = d < 1 ? P.night[c ? 5 : 2] : DIM[c];
    }
  }
}
