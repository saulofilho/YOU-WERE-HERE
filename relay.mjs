// Local relay for Google Photos images. Usage: node relay.mjs
// Only takes requests from this machine, sent by the page on :9703, and only fetches from lh3.googleusercontent.com.
// Stores and logs nothing: not the photo, not the address, not the token.
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
export function createRelay({ porta = 9704, destino = 'https://lh3.googleusercontent.com', origens = ['http://localhost:9703', 'http://127.0.0.1:9703'], busca = fetch } = {}) {
  return createServer(async (q, r) => {
    const fim = (n, t = '') => { r.writeHead(n, { 'Content-Type': 'text/plain; charset=utf-8' }); r.end(t); }, o = q.headers.origin;
    if (![`127.0.0.1:${porta}`, `localhost:${porta}`].includes(q.headers.host) || !origens.includes(o)) return fim(403, 'origin refused');
    r.setHeader('Access-Control-Allow-Origin', o); r.setHeader('Vary', 'Origin'); r.setHeader('Cache-Control', 'no-store');
    if (q.method === 'OPTIONS') { r.setHeader('Access-Control-Allow-Methods', 'POST'); r.setHeader('Access-Control-Allow-Headers', 'authorization, content-type'); return fim(204); }
    if (q.method !== 'POST' || q.url !== '/image') return fim(404);
    try {
      let s = ''; for await (const p of q) { s += p; if (s.length > 8192) return fim(413); }
      let u; try { u = new URL(JSON.parse(s).url); } catch { return fim(400, 'bad request'); }
      if (u.origin !== destino || u.username || u.password) return fim(400, 'address refused');
      if (!/^Bearer [\w.~+/=-]+$/.test(q.headers.authorization || '')) return fim(401);
      const c = new AbortController(); r.on('close', () => c.abort());
      const v = await busca(u, { headers: { Authorization: q.headers.authorization }, redirect: 'manual', signal: AbortSignal.any([c.signal, AbortSignal.timeout(30000)]) }), tipo = v.headers.get('content-type') || '';
      if (!v.ok) { await v.body?.cancel(); return fim(v.status >= 400 ? v.status : 502); }
      if (!tipo.startsWith('image/')) { await v.body?.cancel(); return fim(502, 'not an image'); }
      const b = Buffer.from(await v.arrayBuffer()); r.writeHead(200, { 'Content-Type': tipo, 'Content-Length': b.length, 'X-Content-Type-Options': 'nosniff' }); r.end(b);
    } catch { if (!r.headersSent && !r.destroyed) fim(502, 'Google did not answer'); }
  }).listen(porta, '127.0.0.1');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) createRelay().on('listening', () => console.log('Relay running at http://127.0.0.1:9704. Keep this window open. Ctrl+C stops it.')).on('error', e => { console.error(e.code === 'EADDRINUSE' ? 'Port 9704 is already in use. The relay may already be running.' : e.message); process.exit(1); });
