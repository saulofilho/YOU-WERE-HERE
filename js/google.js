// Google Photos through the Photos Picker API. The token lives only in this tab's memory.
// Stages: sessao (session) -> escolha (picking) -> lista (list) -> end. If something fails, the stage is kept and can be resumed.
import { baixarImagem } from './download.js';
const ESCOPO = 'https://www.googleapis.com/auth/photospicker.mediaitems.readonly', MAXIMO = 200;
export const SIMULADO = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('fake');
const PORTA = Number(new URLSearchParams(location.search).get('fake')) || 9705, FALSO = `http://${location.hostname}:${PORTA}`;
const END = SIMULADO ? { gsi: `${FALSO}/gsi/client`, api: `${FALSO}/v1`, repasse: `http://127.0.0.1:${PORTA + 1}/image` }
  : { gsi: 'https://accounts.google.com/gsi/client', api: 'https://photospicker.googleapis.com/v1', repasse: 'http://127.0.0.1:9704/image' };
const falha = (tipo, m = tipo) => Object.assign(new Error(m), { tipo });
const segundos = (s, padrao) => { const n = parseFloat(s); return Number.isFinite(n) ? n * 1000 : padrao; };
let gsi;
export const carregaGsi = () => gsi ??= new Promise((ok, nao) => { const s = document.createElement('script'); s.src = END.gsi; s.onload = ok; s.onerror = () => { gsi = null; s.remove(); nao(falha('rede')); }; document.head.append(s); });
export class GoogleFotos {
  token = null; vence = 0; etapa = 'sessao'; sessao = null; espia = null; fase = 'livre'; ctl = null; feitos = new Set();
  // clientId(): string; jaTem(id): already here?; aoItem(item, blob): save; aoMudar(phase, data): draw
  constructor(o) { Object.assign(this, o); }
  get conectado() { return !!this.token && Date.now() < this.vence; }
  diz(fase, dados = {}) { this.fase = fase; this.dados = dados; this.aoMudar(fase, dados); }
  // always call from a click: the sign-in window needs one
  async segue() {
    if (this.ctl) return; const ctl = this.ctl = new AbortController(), s = ctl.signal;
    try {
      if (!this.conectado) { this.diz('entrando'); await carregaGsi(); await this.pedeToken(); s.throwIfAborted(); }
      if (this.etapa === 'sessao') { this.diz('preparando'); const nova = await this.api('sessions', { method: 'POST', body: JSON.stringify({ pickingConfig: { maxItemCount: String(MAXIMO) } }) }, s); this.sessao = nova; this.etapa = 'escolha'; this.abriu = false; this.feitos.clear(); }
      if (this.etapa === 'escolha') { if (!this.abriu) { this.diz('pronto'); return; } this.diz('esperando'); await this.espera(s); this.etapa = 'lista'; }
      if (this.etapa === 'lista') await this.baixa(s);
    } catch (e) {
      if (s.aborted) return;
      if (e.tipo === 'token') { this.token = null; this.diz('venceu'); }
      else if (e.tipo === 'sessao') { this.zera(); this.diz('erro', { tipo: 'sessao' }); }
      else { if (!e.tipo) console.error(e); this.diz('erro', { tipo: e.tipo || 'outro' }); }
    } finally { if (this.ctl === ctl) this.ctl = null; }
  }
  // call from a click. Google Photos isolates its window (COOP), so there is no way to know if it was closed.
  abreJanela() {
    const w = Math.min(1100, screen.availWidth), h = Math.min(820, screen.availHeight), j = window.open(`${this.sessao.pickerUri}/autoclose`, '_blank', `popup,width=${w},height=${h}`);
    if (!j) { this.diz(this.fase, { bloqueada: true }); return; } this.abriu = true; if (this.fase !== 'esperando') this.segue(); else this.diz('esperando');
  }
  cancela() { this.ctl?.abort(); this.ctl = null; this.zera(); this.diz('livre'); }
  zera() { if (this.sessao && this.conectado) fetch(`${END.api}/sessions/${encodeURIComponent(this.sessao.id)}`, { method: 'DELETE', headers: { Authorization: `Bearer ${this.token}` } }).catch(() => {}); this.sessao = null; this.etapa = 'sessao'; this.abriu = false; }
  sai() { const t = this.token; this.cancela(); this.token = null; if (t) window.google?.accounts.oauth2.revoke(t, () => {}); this.diz('livre'); }
  pedeToken() {
    return new Promise((ok, nao) => {
      const o = window.google.accounts.oauth2, c = o.initTokenClient({ client_id: this.clientId(), scope: ESCOPO,
        callback: r => { if (r.error || !o.hasGrantedAllScopes(r, ESCOPO)) return nao(falha(!r.error || r.error === 'access_denied' ? 'recusou' : 'login', r.error)); this.token = r.access_token; this.vence = Date.now() + (Number(r.expires_in) - 60) * 1000; ok(); },
        error_callback: e => nao(falha({ popup_closed: 'fechou-login', popup_failed_to_open: 'bloqueou-login' }[e.type] || 'login', e.type)) });
      this.ctl.signal.addEventListener('abort', () => nao(falha('cancelou'))); c.requestAccessToken();
    });
  }
  async api(caminho, o = {}, sinal) {
    let r; try { r = await fetch(`${END.api}/${caminho}`, { ...o, signal: sinal, headers: { Authorization: `Bearer ${this.token}`, ...(o.body && { 'Content-Type': 'application/json' }) } }); } catch (e) { if (sinal?.aborted) throw e; throw falha('rede'); }
    const j = await r.json().catch(() => ({})); if (r.ok) return j;
    const st = j.error?.status, m = j.error?.message || `HTTP ${r.status}`;
    if (r.status === 401) throw falha('token', m);
    if (/SERVICE_DISABLED|has not been used|is disabled/.test(JSON.stringify(j))) throw falha('api-desligada', m);
    if (r.status === 429) throw falha('muitas', m); if (r.status >= 500) throw falha('rede', m);
    if (o.method === 'POST' && st === 'FAILED_PRECONDITION') throw falha('sem-fotos', m);
    if (o.method !== 'POST' && (r.status === 404 || r.status === 403)) throw falha('sessao', m);
    throw falha('outro', m);
  }
  async espera(s) {
    const id = encodeURIComponent(this.sessao.id), fim = Date.now() + segundos(this.sessao.pollingConfig?.timeoutIn, 18e5); let tropeco = 0, pausa = segundos(this.sessao.pollingConfig?.pollInterval, 5000);
    for (;;) {
      await new Promise((ok, nao) => { const t = setTimeout(ok, Math.max(500, pausa)); s.addEventListener('abort', () => { clearTimeout(t); nao(falha('cancelou')); }, { once: true }); });
      try { const j = await this.api(`sessions/${id}`, {}, s); tropeco = 0; if (j.mediaItemsSet) return; pausa = segundos(j.pollingConfig?.pollInterval, pausa); if (segundos(j.pollingConfig?.timeoutIn, 1) === 0) throw falha('sessao'); }
      catch (e) { if (e.tipo !== 'rede' || ++tropeco > 3) throw e; }
      if (Date.now() > fim) throw falha('sessao');
    }
  }
  // the list is asked for again on every try, because image addresses last 60 minutes
  async baixa(s) {
    this.diz('listando'); const itens = []; let pagina = '';
    do { const j = await this.api(`mediaItems?${new URLSearchParams({ sessionId: this.sessao.id, pageSize: '100', ...(pagina && { pageToken: pagina }) })}`, {}, s); itens.push(...(j.mediaItems || [])); pagina = j.nextPageToken; } while (pagina);
    const fila = itens.filter(i => !this.feitos.has(i.id) && !this.jaTem(i.id)), repetidas = itens.filter(i => !this.feitos.has(i.id) && this.jaTem(i.id)).length, total = fila.length; let n = 0, ruins = 0, parou = null;
    this.diz('baixando', { n, total });
    const braco = async () => { for (let i; !parou && (i = fila.shift());) {
      try { const b = await baixarImagem(i.mediaFile.baseUrl, this.token, { repasse: END.repasse, sinal: s }); await this.aoItem(i, b); this.feitos.add(i.id); n++; }
      catch (e) { if (s.aborted) throw e; if (['token', 'repassador', 'sem-ponte', 'banco'].includes(e.tipo)) { parou ??= e; return; } ruins++; }
      if (!s.aborted) this.diz('baixando', { n: n + ruins, total }); } };
    await Promise.all([1, 2, 3, 4].map(braco)); if (parou) throw parou;
    if (ruins) { this.diz('parcial', { ruins, n }); return; }
    const fim = { n: this.feitos.size, repetidas }; this.zera(); this.diz('livre', { fim });
  }
}
