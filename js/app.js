import { tela, ret, linha, grad, texto } from './px.js';
import { Globo, mao, perto } from './globe.js';
import { converte, exif } from './photo.js';
import { FOTOS as EXEMPLOS } from './samples.js';
import * as banco from './store.js';
import { GoogleFotos, SIMULADO, carregaGsi } from './google.js';
const $ = s => document.querySelector(s), cv = $('#globo'), gl = new Globo(), largo = matchMedia('(min-width: 861px)'), calmo = matchMedia('(prefers-reduced-motion: reduce)');
await Promise.all([document.fonts.load('16px MARQUEE'), document.fonts.load('16px PRECINCT'), document.fonts.load('600 16px Plex')]);
// photo: { id, origem, nomeArq, data (YYYY-MM-DD), lo, la, lugar, arte: Blob, mini: Blob } + cvArte, cvMini, url in memory
const fotos = new Map(), marcadas = new Set(), posta = f => f.la != null; let aberta = null, movendo = null, volta = null, seta = null, grupo = null, grupos = [], g;
const n = (q, um, mais) => `${q} ${q === 1 ? um : mais}`;
const porData = (a, b) => (a.data || '9').localeCompare(b.data || '9') || a.id.localeCompare(b.id);
const noGlobo = () => [...fotos.values()].filter(posta).sort(porData), soltas = () => [...fotos.values()].filter(f => !posta(f)).sort(porData);
const dataCurta = d => d ? new Date(d + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'no date';
const dataLonga = d => d ? new Date(d + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : 'No date';
const coord = (lo, la) => `${Math.abs(la).toFixed(1)}° ${la < 0 ? 'S' : 'N'}, ${Math.abs(lo).toFixed(1)}° ${lo < 0 ? 'W' : 'E'}`;
const nomeDe = (lo, la) => { const p = perto(lo, la); return p.km < 60 ? p.nome : p.km < 700 ? `Near ${p.nome}` : coord(lo, la); };
// ---------- saving ----------
const png = c => new Promise((ok, nao) => c.toBlob(b => b ? ok(b) : nao(new Error('png')), 'image/png'));
const limpa = ({ cvArte, cvMini, url, ...f }) => f;
async function grava(l) { try { await banco.guarda(l.map(limpa)); } catch (e) { console.error(e); avisa('The browser would not save this. Your changes will be gone when you close the page.'); throw Object.assign(e, { tipo: 'banco' }); } }
const gravaLeve = l => grava(l).catch(() => {});
async function nova(d, fonte) { const { arte, mini } = converte(fonte), f = { ...d, arte: await png(arte), mini: await png(mini) }; await grava([f]); f.cvArte = arte; f.cvMini = mini; f.url = URL.createObjectURL(f.arte); fotos.set(f.id, f); return f; }
async function abreImagem(b) { const i = await createImageBitmap(b), k = Math.min(1, 960 / Math.max(i.width, i.height)), c = tela(Math.max(1, i.width * k | 0), Math.max(1, i.height * k | 0)); c.imageSmoothingEnabled = true; c.drawImage(i, 0, 0, c.canvas.width, c.canvas.height); i.close(); return c.canvas; }
const paraTela = async b => { const i = await createImageBitmap(b), c = tela(i.width, i.height); c.drawImage(i, 0, 0); i.close(); return c.canvas; };
// ---------- messages ----------
let some; function avisa(t, desfaz = null) { clearTimeout(some); volta = desfaz; $('#aviso').hidden = !t; $('#aviso p').textContent = t; $('#desfaz').hidden = !desfaz; if (t) some = setTimeout(() => avisa(''), 12000); }
$('#desfaz').onclick = async () => { const f = volta; avisa(''); await f?.(); };
const fincando = () => movendo ? [movendo] : [...marcadas].map(id => fotos.get(id)).filter(Boolean);
function dica() {
  const l = fincando(), v = seta && gl.inverso(...seta); $('#dica').hidden = !l.length; cv.classList.toggle('finca', !!l.length); if (!l.length) return;
  const t = movendo ? 'Click the photo’s new place.' : `Click the globe to pin ${n(l.length, 'photo', 'photos')}.`; $('#dica p').textContent = v ? `${t} ${nomeDe(...v)}.` : t;
}
const larga = () => { movendo = null; marcadas.clear(); pinta(); };
$('#larga').onclick = larga; addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#config').open && fincando().length) larga(); });
// ---------- pinning ----------
async function finca(lo, la, lugar = nomeDe(lo, la)) {
  const l = fincando(), antes = l.map(f => [f, f.lo, f.la, f.lugar]), movia = movendo, dia = l[0].data; l.forEach(f => Object.assign(f, { lo, la, lugar })); movendo = null; marcadas.clear();
  // when pinning in a row, move on to the next day
  const resto = soltas(); if (!movia && resto.length) resto.filter(f => f.data === (resto.find(x => (x.data || '9') >= (dia || '9')) || resto[0]).data).forEach(f => marcadas.add(f.id));
  pinta(); avisa(`${n(l.length, 'photo pinned', 'photos pinned')}: ${lugar}.`, () => { antes.forEach(([f, lo, la, lugar]) => Object.assign(f, { lo, la, lugar })); marcadas.clear(); if (!movia) l.forEach(f => marcadas.add(f.id)); if (aberta && !posta(aberta)) aberta = null; pinta(); return gravaLeve(l); });
  if (movia) gl.para(lo, la); await gravaLeve(l);
}
function abre(f, conjunto = null, foca = true) { aberta = f; grupo = conjunto?.length > 1 ? conjunto : null; movendo = null; marcadas.clear(); troca = calmo.matches ? -9e9 : performance.now(); gl.para(f.lo, f.la); $('#nome').hidden = true; pinta(); if (foca) { if (largo.matches) $('#lado').scrollTop = 0; else $('#foto').scrollIntoView({ behavior: calmo.matches ? 'auto' : 'smooth' }); } }
const vizinhas = () => (grupo = grupo?.filter(f => fotos.has(f.id) && posta(f)), grupo?.length > 1 ? grupo : noGlobo());
const passa = d => { const l = vizinhas(), eraGrupo = grupo; abre(l[(l.indexOf(aberta) + d + l.length) % l.length], eraGrupo, false); };
$('#antes').onclick = () => passa(-1); $('#depois').onclick = () => passa(1);
$('#fecha').onclick = () => { aberta = null; movendo = null; pinta(); cv.focus(); };
$('#move').onclick = () => { marcadas.clear(); movendo = aberta; pinta(); if (!largo.matches) scrollTo({ top: 0, behavior: 'smooth' }); };
$('#tira').onclick = () => { const f = aberta, a = [f.lo, f.la, f.lugar]; Object.assign(f, { lo: null, la: null, lugar: null }); aberta = movendo = null; pinta(); gravaLeve([f]); avisa('The photo is back in the tray.', () => { [f.lo, f.la, f.lugar] = a; abre(f); return gravaLeve([f]); }); };
$('#renomeia').onclick = () => { $('#nome').hidden = false; $('#campo').value = aberta.lugar; $('#campo').select(); };
$('#nome').onsubmit = e => { e.preventDefault(); const v = $('#campo').value.trim(); aberta.lugar = v || nomeDe(aberta.lo, aberta.la); $('#nome').hidden = true; pinta(); $('#renomeia').focus(); gravaLeve([aberta]); };
$('#apaga').onclick = async () => { const l = fincando(); await tiraDeVez(l); avisa(n(l.length, 'photo deleted from here.', 'photos deleted from here.'), () => poe(l)); };
async function tiraDeVez(l) { l.forEach(f => { fotos.delete(f.id); marcadas.delete(f.id); if (aberta === f) aberta = null; }); pinta(); await banco.apaga(l.map(f => f.id)).catch(() => avisa('The browser would not delete them. They will be back when the page reloads.')); }
async function poe(l) { l.forEach(f => fotos.set(f.id, f)); pinta(); await gravaLeve(l); }
// ---------- side panel ----------
function tituloPixel(h, s) { // the name in pixel type, wrapped
  const L = 190, m = tela(1, 1), mede = t => texto(m, t, 0, 0, '#ffffff', 16, 'MARQUEE'), ls = ['']; for (const p of s.split(/\s+/)) { const t = ls.at(-1) ? `${ls.at(-1)} ${p}` : p; if (ls.at(-1) && mede(t) > L) ls.push(p); else ls[ls.length - 1] = t; }
  const w = Math.max(...ls.map(mede)), c = tela(w + 2, ls.length * 22 + 2); ls.forEach((t, i) => texto(c, t, 0, 18 + i * 22, '#ffffff', 16, 'MARQUEE')); c.canvas.style.width = `${c.canvas.width * 2}px`; c.canvas.setAttribute('aria-hidden', 'true');
  const o = document.createElement('span'); o.className = 'fala'; o.textContent = s; h.replaceChildren(c.canvas, o);
}
const mini = (f, atributo, valor, rotulo, clique) => { const b = document.createElement('button'), i = document.createElement('img'); b.type = 'button'; i.src = f.url; i.alt = ''; b.append(i); b.dataset.id = f.id; b.setAttribute(atributo, valor); b.setAttribute('aria-label', rotulo); b.onclick = clique; return b; };
let espera = 0; const pinta = () => { agrupa.velho = true; gl.sujo = true; if (!espera) espera = requestAnimationFrame(() => { espera = 0; painel(); }); };
function painel() {
  const foco = document.activeElement?.dataset?.id, onde = document.activeElement?.closest?.('.grade')?.id || (document.activeElement?.closest?.('#dias') && 'dias');
  $('#foto').hidden = !aberta;
  if (aberta) { const l = vizinhas(); tituloPixel($('#lugar'), aberta.lugar); $('#arte').setAttribute('aria-label', `Photo in pixel art: ${aberta.lugar}`); $('#data').textContent = dataCurta(aberta.data); $('#conta').textContent = `${l.indexOf(aberta) + 1} of ${l.length}`; document.querySelector('.passa').hidden = l.length < 2; }
  const s = soltas(), p = noGlobo(); $('#bandeja').hidden = !s.length; $('#fincadas').hidden = !p.length;
  if (s.length) {
    $('#tb').textContent = s.length === 1 ? 'One photo without a place' : `${s.length} photos without a place`; $('#dias').replaceChildren();
    for (const [d, l] of Map.groupBy(s, f => f.data || '')) {
      const caixa = document.createElement('div'), cab = document.createElement('div'), t = document.createElement('span'), grade = document.createElement('div'), todas = l.every(f => marcadas.has(f.id)); caixa.className = 'dia'; cab.className = 'cab'; grade.className = 'grade'; t.textContent = dataLonga(d); cab.append(t);
      if (l.length > 1) { const b = document.createElement('button'); b.type = 'button'; b.dataset.id = `dia:${d}`; b.textContent = todas ? 'Deselect' : `Select ${l.length}`; b.setAttribute('aria-label', `${b.textContent}, ${t.textContent}`); b.onclick = () => { movendo = null; l.forEach(f => todas ? marcadas.delete(f.id) : marcadas.add(f.id)); pinta(); }; cab.append(b); }
      l.forEach((f, i) => grade.append(mini(f, 'aria-pressed', marcadas.has(f.id), `Select photo ${i + 1}, ${dataLonga(f.data)}`, () => { movendo = null; if (!marcadas.delete(f.id)) marcadas.add(f.id); pinta(); }))); caixa.append(cab, grade); $('#dias').append(caixa);
    }
  }
  $('#apaga').hidden = !marcadas.size; $('#apaga').textContent = `Delete ${n(marcadas.size, 'photo', 'photos')}`;
  $('#tf').textContent = p.length === 1 ? 'One photo on the globe' : `${p.length} photos on the globe`; $('#lista').replaceChildren(...p.map(f => mini(f, 'aria-current', f === aberta, `${f.lugar}, ${dataLonga(f.data)}`, () => abre(f))));
  $('#exemplos').textContent = [...fotos.values()].some(f => f.origem === 'exemplo') ? 'Remove the samples' : 'Try the sample photos'; dica(); gl.sujo = true;
  if (foco) document.querySelector(`${onde ? '#' + onde : ''} [data-id="${CSS.escape(foco)}"]`)?.focus({ preventScroll: true });
}
let troca = -9e9, pintada = null;
function desenhaArte(t) { // the photo comes in as big blocks and sharpens
  if (!aberta) { pintada = null; return; } const k = Math.min(1, (t - troca) / 420), b = k < 1 ? [16, 8, 4, 2][k * 4 | 0] : 1, chave = `${aberta.id}|${b}|${fator()}`; if (pintada === chave) return; pintada = chave; gl.sujo = true;
  const a = aberta.cvArte, c = $('#arte'), q = tela(a.width, a.height, c); c.style.width = `${a.width * fator() + 16}px`; if (b === 1) { q.drawImage(a, 0, 0); return; } const p = tela(Math.ceil(a.width / b), Math.ceil(a.height / b)); p.drawImage(a, 0, 0, p.canvas.width, p.canvas.height); q.drawImage(p.canvas, 0, 0, a.width, a.height);
}
const fator = () => innerWidth >= 1600 && innerHeight >= 860 ? 3 : 2;
// ---------- globe ----------
function mede() {
  const r = $('#palco').getBoundingClientRect(), e = r.width < 600 ? 2 : 3, w = Math.max(80, Math.round(r.width / e)), h = Math.max(80, Math.round(r.height / e)), lado = largo.matches ? $('#lado').offsetWidth / e : 0, livre = w - lado;
  g = tela(w, h, cv); const f = tela(w, h); grad(f, 0, 0, w, h, ['#1c2a94', '#2438b0', '#2c49c4']); gl.mede(w, h, Math.round(livre / 2), Math.round(h / 2), Math.floor(Math.min(livre * .42, h * .41)), f.getImageData(0, 0, w, h)); agrupa.velho = true;
}
function agrupa() { // pins that would overlap become one. The limit is an angle, so it holds while the globe turns
  if (!agrupa.velho && agrupa.R === gl.R) return; agrupa.velho = false; agrupa.R = gl.R; const lim = Math.cos(Math.min(1, 15 / gl.R)), rad = Math.PI / 180; grupos = [];
  for (const f of noGlobo()) { const a = f.lo * rad, b = f.la * rad, v = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)], q = grupos.find(q => q.v[0] * v[0] + q.v[1] * v[1] + q.v[2] * v[2] > lim); if (q) q.l.push(f); else grupos.push({ v, l: [f], lo: f.lo, la: f.la }); }
}
function pinos() {
  agrupa(); const vistos = grupos.map(q => { const eu = aberta && q.l.includes(aberta), f = eu ? aberta : q.l[0]; return { q, f, eu, a: gl.ponto(q.lo, q.la), b: gl.ponto(q.lo, q.la, eu ? 24 : 15) }; }).filter(p => p.a[2] > .08).sort((a, b) => a.eu - b.eu || a.a[2] - b.a[2]);
  for (const p of vistos) {
    const [x, y] = p.a.map(Math.round), X = Math.round(p.b[0]), Y = Math.round(p.b[1]) - 9; ret(g, x - 2, y - 1, 5, 2, '#24409c'); linha(g, x, y, X, Y, '#ffffff');
    if (p.eu && largo.matches) { const e = cv.width / cv.clientWidth, r = $('#arte').getBoundingClientRect(), fx = r.left * e - 2, fy = (r.top + r.height / 2) * e, d = fy > 6 && r.width ? fx - X : 0; for (let i = 12; i < d; i += 4) { const k = i / d; ret(g, X + i, Y + (fy - Y) * k * k * (3 - 2 * k), 2, 1, '#ff8a7a'); } }
    if (p.q.l.length > 1) { ret(g, X - 8, Y - 10, 20, 16, '#141c4a'); ret(g, X - 7, Y - 9, 18, 14, '#b8c8ff'); }
    ret(g, X - 10, Y - 8, 20, 16, '#141c4a'); ret(g, X - 9, Y - 7, 18, 14, p.eu ? '#ff5a4e' : '#ffffff'); g.drawImage(p.f.cvMini, X - 7, Y - 5); p.X = X; p.Y = Y;
    if (p.q.l.length > 1) { const t = String(Math.min(999, p.q.l.length)), w = texto(tela(1, 1), t, 0, 0, '#ffffff'); ret(g, X + 5, Y + 2, w + 3, 11, '#141c4a'); texto(g, t, X + 7, Y + 11, '#ffffff'); }
  }
  pinos.vistos = vistos;
  const alvo = fincando().length && (seta || (document.activeElement === cv && [gl.cx, gl.cy])); if (alvo && gl.inverso(...alvo)) { const [x, y] = alvo.map(Math.round); for (const [c, o] of [['#141c4a', 1], ['#ff5a4e', 0]]) { ret(g, x - 6 + o, y + o, 4, 1, c); ret(g, x + 3 + o, y + o, 4, 1, c); ret(g, x + o, y - 6 + o, 1, 4, c); ret(g, x + o, y + 3 + o, 1, 4, c); } }
}
const pinoEm = (x, y) => pinos.vistos?.findLast(p => Math.abs(p.X - x) < 13 && Math.abs(p.Y - y) < 11);
mao(cv, gl, {
  clique(x, y) { const p = pinoEm(x, y), v = gl.inverso(x, y); if (fincando().length) { if (p && !(movendo && p.q.l.length === 1 && p.f === movendo)) finca(p.f.lo, p.f.la, p.f.lugar); else if (v) finca(...v); } else if (p) abre(p.eu ? p.f : p.q.l[0], p.q.l); },
  passa(x, y) { seta = x === null ? null : [x, y]; cv.classList.toggle('pino', !!seta && !!pinoEm(x, y)); if (fincando().length) { gl.sujo = true; dica(); } },
});
cv.addEventListener('keydown', e => { if (e.key === 'Enter' && fincando().length) finca(...gl.inverso(gl.cx, gl.cy)); });
for (const e of ['focus', 'blur']) cv.addEventListener(e, () => { gl.sujo = true; });
$('#mais').onclick = () => gl.aproxima(1.5); $('#menos').onclick = () => gl.aproxima(1 / 1.5); $('#lado').addEventListener('scroll', () => { if (aberta) gl.sujo = true; });
new ResizeObserver(() => { mede(); }).observe($('#palco')); largo.addEventListener('change', mede); mede();
let ult = 0; const quadro = t => { requestAnimationFrame(quadro); if (t - ult < 30) return; const dt = Math.min(120, t - ult); ult = t; gl.passo(dt, t, !aberta && !fincando().length); desenhaArte(t); if (gl.sujo) { gl.sujo = false; gl.desenha(g); pinos(); } }; requestAnimationFrame(quadro);
// ---------- without an account ----------
$('#exemplos').onclick = async () => {
  const l = [...fotos.values()].filter(f => f.origem === 'exemplo'); if (l.length) { await tiraDeVez(l); avisa('Samples removed.', () => poe(l)); return; }
  try { let p; for (const e of EXEMPLOS) { const semLugar = e.nome === 'Tromsø', f = await nova({ id: `exemplo:${e.nome}`, origem: 'exemplo', data: e.data, lo: semLugar ? null : e.lo, la: semLugar ? null : e.la, lugar: semLugar ? null : e.nome }, e.cv); p ??= f; } abre(p); avisa('Four samples on the globe, and one in the tray for you to pin.'); } catch (e) { if (e.tipo !== 'banco') throw e; }
};
$('#arq').onchange = async e => {
  let com = 0, sem = 0, ruim = 0, rep = 0, ultima; const l = [...e.target.files]; e.target.value = '';
  for (const [i, a] of l.entries()) { avisa(`Reading ${i + 1} of ${l.length}.`); const id = `arquivo:${a.name}:${a.size}:${a.lastModified}`; if (fotos.has(id)) { rep++; continue; }
    try { const x = await exif(a), f = await nova({ id, origem: 'arquivo', nomeArq: a.name, data: x.data || null, lo: x.lo ?? null, la: x.la ?? null, lugar: x.la === undefined ? null : nomeDe(x.lo, x.la) }, await abreImagem(a)); if (posta(f)) { com++; ultima = f; } else sem++; } catch (x) { if (x.tipo === 'banco') return pinta(); ruim++; } }
  if (ultima) abre(ultima); else pinta();
  avisa([com && `${n(com, 'photo', 'photos')} went to the globe.`, sem && `${n(sem, 'photo without GPS is', 'photos without GPS are')} in the tray.`, rep && `${n(rep, 'was already here', 'were already here')}.`, ruim && `${n(ruim, 'file', 'files')} did not open in this browser. Try JPEG.`].filter(Boolean).join(' '));
};
// ---------- Google ----------
const idGuardado = () => { try { return localStorage.getItem('globo-fotos:client-id') || ''; } catch { return ''; } }; let cid = SIMULADO ? 'simulado.apps.googleusercontent.com' : idGuardado();
const dia = iso => { const d = new Date(iso); return isNaN(d) ? null : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const goo = new GoogleFotos({ clientId: () => cid, jaTem: id => fotos.has(`google:${id}`), aoMudar: pintaGoogle, async aoItem(i, b) { await nova({ id: `google:${i.id}`, origem: 'google', nomeArq: i.mediaFile.filename || null, data: dia(i.createTime), lo: null, la: null, lugar: null }, await abreImagem(b)); pinta(); } });
const ERROS = {
  'fechou-login': 'The sign-in window was closed before it finished.', 'bloqueou-login': 'The browser blocked the sign-in window. Allow pop-ups for this site and try again.', recusou: 'Access to the photos was not granted. You cannot pick any without it.',
  login: 'Google refused the sign-in. Check that the Client ID is right, that it lists this origin, and that your email is a test user.', 'api-desligada': 'The Google Photos Picker API is not enabled in your Google project. After you enable it, wait a few minutes.',
  'sem-fotos': 'This account does not use Google Photos yet. Open Google Photos with it once, or sign in with another.', muitas: 'Google asked us to wait: there were too many requests. Try again in a little while.', rede: 'Could not reach Google. Check your connection and try again.',
  sessao: 'The time to pick photos ran out. Start again.', repassador: 'Your photos are picked, but the browser cannot download the images by itself. Open a terminal in the project folder, run the command below and try again.',
  'sem-ponte': 'Google does not let the browser download the images, and this published version has no relay for them. Run the site on your own computer.', banco: 'The browser would not save the photos. Check that there is free space and that this is not a private window.', outro: 'Google answered with an unknown error. Try again.' };
function pintaGoogle(fase = 'livre', d = {}) {
  const B = (t, f, cheio) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = f; if (cheio) b.className = 'cheio'; return b; }, segue = () => cid ? goo.segue() : configura(), cancela = B('Cancel', () => goo.cancela()); let t, b;
  const janela = d.bloqueada ? 'The browser blocked the window. Allow pop-ups for this site and click again. ' : '';
  if (fase === 'livre') { t = d.fim ? d.fim.n ? `${n(d.fim.n, 'photo is', 'photos are')} in the tray, waiting for a place.` : d.fim.repetidas ? 'Those photos were already here.' : 'No photos were picked.' : 'You pick the photos in a Google window. Google does not say where they were taken, so you place the pins.'; b = [B(goo.conectado ? 'Pick more photos' : 'Connect Google Photos', segue, 1), goo.conectado ? B('Sign out', () => goo.sai()) : !SIMULADO && cid && B('Change the Client ID', configura)]; }
  if (fase === 'entrando') { t = 'Sign in to your account in the Google window.'; b = [cancela]; }
  if (fase === 'preparando') { t = 'Getting ready.'; b = [cancela]; }
  if (fase === 'pronto') { t = `${janela}Account connected. Pick your photos and press Done.`; b = [B('Open Google Photos', () => goo.abreJanela(), 1), cancela]; }
  if (fase === 'esperando') { t = `${janela}Waiting for your photos. If you closed the window before pressing Done, open it again.`; b = [B('Open again', () => goo.abreJanela()), cancela]; }
  if (fase === 'listando') { t = 'Getting the list of photos.'; b = [cancela]; }
  if (fase === 'baixando') { t = `Turning into pixel art: ${d.n} of ${d.total}.`; b = [cancela]; }
  if (fase === 'venceu') { t = 'Your Google sign-in expired. Sign in again to carry on where you stopped.'; b = [B('Sign in again', segue, 1), cancela]; }
  if (fase === 'parcial') { t = `${n(d.ruins, 'photo', 'photos')} did not arrive. The others are already in the tray.`; b = [B('Try the missing ones', segue, 1), B('Leave it', () => goo.cancela())]; }
  if (fase === 'erro') { t = ERROS[d.tipo] || ERROS.outro; b = [B('Try again', segue, 1), !SIMULADO && ['login', 'api-desligada'].includes(d.tipo) && B('See the steps', configura), goo.etapa !== 'sessao' && cancela]; }
  $('#gtexto').textContent = t; $('#gcomando').hidden = d.tipo !== 'repassador'; $('#gbarra').hidden = fase !== 'baixando'; if (fase === 'baixando') { $('#gbarra').max = Math.max(1, d.total); $('#gbarra').value = d.n; }
  const foco = $('#gbotoes').contains(document.activeElement); $('#gbotoes').replaceChildren(...b.filter(Boolean)); if (foco) $('#gbotoes button').focus({ preventScroll: true });
}
function configura() { $('#origem').textContent = location.origin; $('#cid').value = cid; $('#cerro').textContent = ''; $('#config').showModal(); }
$('#cfecha').onclick = () => $('#config').close();
$('#fconfig').onsubmit = e => { const v = $('#cid').value.trim(); if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(v)) { e.preventDefault(); $('#cerro').textContent = /^GOCSPX/.test(v) ? 'That is the client secret. Paste the Client ID, which ends in .apps.googleusercontent.com.' : 'The Client ID ends in .apps.googleusercontent.com.'; return; } cid = v; try { localStorage.setItem('globo-fotos:client-id', v); } catch { /* this visit only */ } carregaGsi().catch(() => {}); pintaGoogle(); };
// ---------- start ----------
$('#simulado').hidden = !SIMULADO; pintaGoogle(); if (cid) carregaGsi().catch(() => {});
try { for (const f of await banco.todas()) { try { f.cvArte = await paraTela(f.arte); f.cvMini = await paraTela(f.mini); f.url = URL.createObjectURL(f.arte); fotos.set(f.id, f); } catch (e) { console.error('damaged saved photo', f.id, e); } } } catch (e) { console.error(e); avisa('The browser would not open your saved photos.'); }
pinta();
