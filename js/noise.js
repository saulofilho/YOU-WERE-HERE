export function rng(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const T = new Float32Array(4096), Q = new Uint16Array(8192), r0 = rng(1993);
for (let i = 0; i < 4096; i++) { T[i] = r0(); Q[i] = i; }
for (let i = 4095; i; i--) { const j = r0() * (i + 1) | 0;[Q[i], Q[j]] = [Q[j], Q[i]]; }
for (let i = 0; i < 4096; i++) Q[i + 4096] = Q[i];
const h = (x, y, z) => T[Q[Q[Q[x & 4095] + (y & 4095)] + (z & 4095)]];
export function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  x -= X; y -= Y; z -= Z; x *= x * (3 - 2 * x); y *= y * (3 - 2 * y); z *= z * (3 - 2 * z);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h(X, Y, Z), h(X + 1, Y, Z), x), l(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), x), y), l(l(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), x), l(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), x), y), z);
}
export function fbm(x, y, z, o = 4) { let s = 0, a = .5, n = 0; for (; o--; a /= 2) { s += a * noise(x, y, z); n += a; x = x * 2.03 + 7; y = y * 2.03 + 3; z = z * 2.03 + 11; } return s / n; }
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export function ramp(stops, v) { v = clamp(v) * (stops.length - 1); const i = Math.min(stops.length - 2, v | 0); return mix(stops[i], stops[i + 1], v - i); }
