// A fake Google, for testing only. Usage: node tests/fake-google.mjs, then http://localhost:9703/?fake
// Another port: node tests/fake-google.mjs 9725, then ?fake=9725 (the relay takes the next port).
// 9705: sign-in, Picker API, picking window and images. 9706: the real relay, pointed here.
// Control: http://localhost:9705/controle?token=vence | imagens=direto | imagens=barra | falha=api|sem-fotos|nenhuma | ruins=2
import { createServer } from 'node:http';
import { deflateSync, crc32 } from 'node:zlib';
import { createRelay } from '../relay.mjs';
const PORTA = Number(process.argv[2]) || 9705, B = `http://localhost:${PORTA}`, tokens = new Set(), sessoes = new Map(), c = { imagens: 'barra', falha: 'nenhuma', ruins: 0, log: [] };
const FOTOS = Array.from({ length: 9 }, (_, i) => ({ id: `sim-${i}`, createTime: `2024-0${1 + (i / 3 | 0)}-1${i / 3 | 0}T15:0${i}:00Z`, type: i === 8 ? 'VIDEO' : 'PHOTO', mediaFile: { baseUrl: `${B}/lh3/foto-${i}`, mimeType: 'image/jpeg', filename: `IMG_00${i}.JPG` } }));
function png(i) { // made-up landscape, one in three is portrait
  const [w, h] = i % 3 === 2 ? [360, 480] : [480, 360], d = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3, m = h * (.55 + .12 * Math.sin(x / 50 + i)), s = Math.hypot(x - 90 - i * 30, y - 80) < 36, k = s ? [255, 236, 170] : y < m ? [60 + i * 20 + y * .3, 130 + y * .25, 220 - i * 12] : [40 + i * 18, 150 - (y - m) * .5, 70 + (i * 37) % 90]; k.forEach((v, e) => { d[o + e] = Math.max(0, Math.min(255, v)); }); }
  const parte = (t, b) => { const q = Buffer.concat([Buffer.from(t), b]), r = Buffer.alloc(b.length + 12); r.writeUInt32BE(b.length); q.copy(r, 4); r.writeUInt32BE(crc32(q), b.length + 8); return r; }, H = Buffer.alloc(13); H.writeUInt32BE(w); H.writeUInt32BE(h, 4); H[8] = 8; H[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), parte('IHDR', H), parte('IDAT', deflateSync(d)), parte('IEND', Buffer.alloc(0))]);
}
const GSI = `window.google={accounts:{oauth2:{hasGrantedAllScopes:(r,...s)=>s.every(x=>r.scope.split(' ').includes(x)),revoke:(t,f)=>fetch('${B}/revoga?t='+t).then(()=>f({successful:true})),
initTokenClient:o=>({requestAccessToken(){const j=window.open('${B}/login','_blank','popup,width=420,height=420');if(!j)return o.error_callback({type:'popup_failed_to_open'});let fim=0;
const ouve=e=>{if(e.origin!=='${B}'||e.source!==j)return;fim=1;removeEventListener('message',ouve);j.close();o.callback(e.data)};addEventListener('message',ouve);const t=setInterval(()=>{if(fim)clearInterval(t);else if(j.closed){clearInterval(t);removeEventListener('message',ouve);o.error_callback({type:'popup_closed'})}},300)}})}}};`;
const pag = (t, b) => `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><title>${t}</title><style>body{font:16px sans-serif;padding:20px}button{padding:12px;margin:4px}label{display:inline-block;margin:4px}img{width:110px;display:block}</style><h1>${t}</h1>${b}`;
createServer(async (q, r) => {
  const u = new URL(q.url, B), p = u.pathname, api = p.startsWith('/v1/'), manda = (n, x, tipo = 'application/json') => { r.writeHead(n, { 'Content-Type': tipo }); r.end(tipo === 'application/json' ? JSON.stringify(x) : x); }, erro = (n, st, m = st) => manda(n, { error: { code: n, status: st, message: m } });
  c.log.push(`${q.method} ${q.url}`);
  if (api) { r.setHeader('Access-Control-Allow-Origin', q.headers.origin || '*'); if (q.method === 'OPTIONS') { r.setHeader('Access-Control-Allow-Headers', 'authorization,content-type'); r.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE'); return manda(200, {}); } }
  if (p === '/gsi/client') return manda(200, GSI, 'text/javascript');
  if (p === '/login') return manda(200, pag('Fake sign-in', `<button onclick="v('ok')">Allow</button><button onclick="v('nao')">Deny</button><script>const v=async x=>opener.postMessage(x==='ok'?await(await fetch('/token')).json():{error:'access_denied'},'*')</script>`), 'text/html');
  if (p === '/token') { const t = `sim.${Math.random().toString(36).slice(2)}`; tokens.add(t); return manda(200, { access_token: t, expires_in: 3599, token_type: 'Bearer', scope: 'https://www.googleapis.com/auth/photospicker.mediaitems.readonly' }); }
  if (p === '/controle') { for (const [k, v] of u.searchParams) if (k === 'token') tokens.clear(); else c[k] = k === 'ruins' ? +v : v; return manda(200, { ...c, log: c.log.splice(0), sessoes: sessoes.size }); }
  if (p === '/revoga') { tokens.delete(u.searchParams.get('t')); r.setHeader('Access-Control-Allow-Origin', '*'); return manda(200, {}); }
  if (p.startsWith('/escolha/')) { // the real Google Photos sends this COOP
    r.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups'); const s = sessoes.get(p.split('/')[2]); if (!s) return manda(404, 'unknown session', 'text/html');
    if (q.method === 'POST') { let b = ''; for await (const x of q) b += x; s.itens = JSON.parse(b); return manda(200, {}); }
    return manda(200, pag('Fake Google Photos', `${FOTOS.map((f, i) => `<label><img src="/lh3/foto-${i}?ver"><input type=checkbox value=${i} checked> ${f.mediaFile.filename}</label>`).join('')}<p><button onclick="fetch(location.pathname,{method:'POST',body:JSON.stringify([...document.querySelectorAll(':checked')].map(x=>+x.value))}).then(()=>close())">Done</button>`), 'text/html');
  }
  const ok = tokens.has((q.headers.authorization || '').replace('Bearer ', ''));
  if (p.startsWith('/lh3/')) {
    if (q.method === 'OPTIONS') { if (c.imagens !== 'direto') return manda(400, '', 'text/plain'); r.setHeader('Access-Control-Allow-Headers', 'authorization'); r.setHeader('Access-Control-Allow-Origin', '*'); return manda(200, {}); }
    if (c.imagens === 'direto') r.setHeader('Access-Control-Allow-Origin', '*');
    if (!u.searchParams.has('ver')) { if (!ok) return manda(403, '', 'text/plain'); if (!p.includes('=w960-h960')) return manda(400, '', 'text/plain'); if (c.ruins > 0) { c.ruins--; return manda(500, '', 'text/plain'); } }
    return manda(200, png(+p.match(/foto-(\d)/)[1]), 'image/png');
  }
  if (!api) return manda(404, {}); if (!ok) return erro(401, 'UNAUTHENTICATED');
  if (c.falha === 'api') return erro(403, 'PERMISSION_DENIED', 'Photos Picker API has not been used in project 1 before or it is disabled.');
  if (p === '/v1/sessions' && q.method === 'POST') { if (c.falha === 'sem-fotos') return erro(400, 'FAILED_PRECONDITION'); const id = crypto.randomUUID(); sessoes.set(id, {}); return manda(200, { id, pickerUri: `${B}/escolha/${id}`, pollingConfig: { pollInterval: '1s', timeoutIn: '1799.5s' }, mediaItemsSet: false }); }
  if (p.startsWith('/v1/sessions/')) { const id = p.split('/')[3], s = sessoes.get(id); if (!s) return erro(404, 'NOT_FOUND'); if (q.method === 'DELETE') { sessoes.delete(id); return manda(200, {}); } return manda(200, { id, mediaItemsSet: !!s.itens, ...(!s.itens && { pollingConfig: { pollInterval: '1s', timeoutIn: '1700s' } }) }); }
  if (p === '/v1/mediaItems') { const s = sessoes.get(u.searchParams.get('sessionId')); if (!s?.itens) return erro(400, 'FAILED_PRECONDITION'); const a = +(u.searchParams.get('pageToken') || 0), l = s.itens.slice(a, a + 5); return manda(200, { mediaItems: l.map(i => FOTOS[i]), ...(a + 5 < s.itens.length && { nextPageToken: String(a + 5) }) }); } // pages of 5, to test paging
  manda(404, {});
}).listen(PORTA);
createRelay({ porta: PORTA + 1, destino: B });
console.log(`Fake Google on ${PORTA}`);
