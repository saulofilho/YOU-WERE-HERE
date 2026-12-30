// The only place that downloads a Google photo's bytes. To publish the site with another relay, replace this function alone.
// Tries directly first. If the browser blocks it (CORS), uses the local relay.
let direto = true;
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
export async function baixarImagem(baseUrl, token, { repasse, sinal }) {
  const url = `${baseUrl}=w960-h960-no`, cab = { Authorization: `Bearer ${token}` }; let r;
  if (direto) try { r = await fetch(url, { headers: cab, signal: sinal }); } catch (e) { if (sinal.aborted) throw e; }
  if (!r) {
    if (!local) throw Object.assign(new Error('no relay'), { tipo: 'sem-ponte' });
    try { r = await fetch(repasse, { method: 'POST', headers: { ...cab, 'Content-Type': 'application/json' }, body: JSON.stringify({ url }), signal: sinal }); } catch (e) { if (sinal.aborted) throw e; throw Object.assign(new Error('relay is off'), { tipo: 'repassador' }); }
    if (direto) console.info('[you-were-here] the browser blocked the direct download; using the relay');
    direto = false;
  } else console.info('[you-were-here] the direct download answered', r.status);
  if (r.status === 401) throw Object.assign(new Error('token'), { tipo: 'token' });
  if (!r.ok) throw Object.assign(new Error(`imagem ${r.status}`), { tipo: 'imagem' });
  return r.blob();
}
