// Reduces Natural Earth 1:10m (public domain) to the three files the globe reads.
//   node tools/map.mjs <folder with the .geojson files>
// js/earth.js: rough outlines, there from the first frame. assets/map.bin: detail. assets/cities.json: names.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const D = process.argv[2]; if (!D) { console.error('Which folder has the .geojson files?'); process.exit(1); }
const le = f => JSON.parse(readFileSync(join(D, f + '.geojson'), 'utf8')).features;
const linhas = g => !g ? [] : g.type === 'LineString' ? [g.coordinates] : g.type === 'Polygon' || g.type === 'MultiLineString' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : [];
function simplifica(p, tol) { // Douglas-Peucker, longitude shrunk by latitude
  const fica = new Uint8Array(p.length), pilha = [[0, p.length - 1]]; fica[0] = fica[p.length - 1] = 1;
  while (pilha.length) {
    const [a, b] = pilha.pop(); if (b - a < 2) continue; let m = -1, q = 0; const c = Math.max(.15, Math.cos(p[a][1] * Math.PI / 180)), dx = (p[b][0] - p[a][0]) * c, dy = p[b][1] - p[a][1], n = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) { const x = (p[i][0] - p[a][0]) * c, y = p[i][1] - p[a][1], t = n ? Math.max(0, Math.min(1, (x * dx + y * dy) / n)) : 0, d = Math.hypot(x - t * dx, y - t * dy); if (d > m) { m = d; q = i; } }
    if (m > tol) { fica[q] = 1; pilha.push([a, q], [q, b]); }
  }
  return p.filter((_, i) => fica[i]);
}
const tam = p => { let a = 999, b = -999, c = 999, d = -999; for (const [x, y] of p) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); } return Math.max((b - a) * Math.cos((c + d) / 360 * Math.PI), d - c); };
// kinds: 0 land, 1 lake, 2 river, 3 border, 4 ice
const fontes = [[0, 'land'], [0, 'minor_islands'], [1, 'lakes'], [2, 'rivers_lake_centerlines'], [3, 'admin_0_boundary_lines_land'], [4, 'glaciated_areas']], bytes = [], rudes = [[], [], []];
const varint = v => { while (v > 127) { bytes.push(v & 127 | 128); v >>>= 7; } bytes.push(v); }, zz = v => varint(v < 0 ? -v * 2 - 1 : v * 2); let pontos = 0, aneis = 0;
for (const [t, f] of fontes) for (const { geometry, properties: p } of le(f)) for (const l of linhas(geometry)) {
  const z = Math.round((p.min_zoom ?? p.MIN_ZOOM ?? 0) * 10), s = simplifica(l, .004); if (s.length < (t === 2 || t === 3 ? 2 : 4)) continue;
  bytes.push(t, Math.min(255, Math.max(0, z))); varint(s.length); let x = 0, y = 0; aneis++; pontos += s.length;
  for (const [a, b] of s) { const X = Math.round(a * 1000), Y = Math.round(b * 1000); zz(X - x); zz(Y - y); x = X; y = Y; }
  if (t !== 2 && t !== 3 && tam(l) > (t ? 1.4 : .5)) { const r = simplifica(l, .12); if (r.length > 3) rudes[t === 4 ? 2 : t].push(r.map(q => q.map(v => +v.toFixed(1))).flat()); }
}
writeFileSync('assets/map.bin', Uint8Array.from(bytes));
writeFileSync('js/earth.js', `// Rough outlines of the Earth, from Natural Earth (public domain), made by tools/map.mjs: longitude, latitude, longitude...\nexport const [TERRAS, LAGOS, GELOS] = ${JSON.stringify(rudes)};\n`);
const simples = s => /^[\x20-\x7e\u00c0-\u00ff’]*$/.test(s), cid = le('populated_places_simple').map(({ properties: p }) => [simples(p.name) ? p.name : p.nameascii, +p.longitude.toFixed(3), +p.latitude.toFixed(3), Math.round(p.pop_max / 1000), p.min_zoom, p.adm0cap ? 1 : 0]).sort((a, b) => a[4] - b[4] || b[3] - a[3]);
writeFileSync('assets/cities.json', JSON.stringify(cid));
console.log({ aneis, pontos, mapKB: bytes.length >> 10, cidades: cid.length, rudes: rudes.map(r => r.length) });
