import { tela, ret, linha, grad, texto } from './px.js';
import { Globo, mao, perto, carrega, cidades, completo, ESTILOS, PERTO, LONGE } from './globe.js';
import { converte, exif } from './photo.js';
import { FOTOS as EXEMPLOS } from './samples.js';
import * as banco from './store.js';
import { GoogleFotos, SIMULADO, carregaGsi } from './google.js';
import { lePasta, deInput, deSolta, dia } from './takeout.js';
const $ = s => document.querySelector(s), cv = $('#globo'), gl = new Globo(), largo = matchMedia('(min-width: 861px)'), calmo = matchMedia('(prefers-reduced-motion: reduce)');
await Promise.all([document.fonts.load('16px MARQUEE'), document.fonts.load('16px PRECINCT'), document.fonts.load('600 16px Plex')]);
// photo: { id, origem, nomeArq, data (YYYY-MM-DD), lo, la, lugar, arte: Blob, mini: Blob } + cvMini and url in memory; cvArte only for the open photo
const fotos = new Map(), marcadas = new Set(), posta = f => f.la != null; let aberta = null, movendo = null, volta = null, seta = null, grupo = null, grupos = [], g;
const n = (q, um, mais) => `${q} ${q === 1 ? um : mais}`;
const porData = (a, b) => (a.data || '9').localeCompare(b.data || '9') || a.id.localeCompare(b.id);
const noGlobo = () => [...fotos.values()].filter(posta).sort(porData), soltas = () => [...fotos.values()].filter(f => !posta(f)).sort(porData);
const dataCurta = d => d ? new Date(d + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'no date';
const dataLonga = d => d ? new Date(d + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : 'No date';
const coord = (lo, la) => `${Math.abs(la).toFixed(1)}° ${la < 0 ? 'S' : 'N'}, ${Math.abs(lo).toFixed(1)}° ${lo < 0 ? 'W' : 'E'}`;
const nomeDe = (lo, la, nivel) => { const p = perto(lo, la, nivel); return p.km < 25 ? p.nome : p.km < 400 ? `Near ${p.nome}` : coord(lo, la); };
// ---------- saving ----------
const png = c => new Promise((ok, nao) => c.toBlob(b => b ? ok(b) : nao(new Error('png')), 'image/png'));
const limpa = ({ cvArte, cvMini, url, ...f }) => f;
async function grava(l) { try { await banco.guarda(l.map(limpa)); } catch (e) { console.error(e); avisa('The browser would not save this. Your changes will be gone when you close the page.'); throw Object.assign(e, { tipo: 'banco' }); } }
const gravaLeve = l => grava(l).catch(() => {});
async function nova(d, fonte) { const { arte, mini } = converte(fonte), f = { ...d, arte: await png(arte), mini: await png(mini) }; await grava([f]); f.cvMini = mini; f.url = URL.createObjectURL(f.arte); fotos.set(f.id, f); return f; }
const decodifica = b => createImageBitmap(b).catch(async e => { const u = URL.createObjectURL(b), i = new Image(); i.src = u; try { await i.decode(); return await createImageBitmap(i); } catch { throw e; } finally { URL.revokeObjectURL(u); } }); // Safari opens HEIC only through <img>
async function abreImagem(b) { const i = await decodifica(b), k = Math.min(1, 960 / Math.max(i.width, i.height)), c = tela(Math.max(1, i.width * k | 0), Math.max(1, i.height * k | 0)); c.imageSmoothingEnabled = true; c.drawImage(i, 0, 0, c.canvas.width, c.canvas.height); i.close(); return c.canvas; }
const paraTela = async b => { const i = await createImageBitmap(b), c = tela(i.width, i.height); c.drawImage(i, 0, 0); i.close(); return c.canvas; };
// ---------- messages ----------
let some; function avisa(t, desfaz = null) { clearTimeout(some); volta = desfaz; $('#aviso').hidden = !t; $('#aviso p').textContent = t; $('#desfaz').hidden = !desfaz; if (t) some = setTimeout(() => avisa(''), 12000); }
$('#desfaz').onclick = async () => { const f = volta; avisa(''); await f?.(); };
const fincando = () => movendo ? [movendo] : [...marcadas].map(id => fotos.get(id)).filter(Boolean);
function dica() {
  const l = fincando(), v = seta && gl.inverso(...seta); $('#dica').hidden = !l.length; cv.classList.toggle('finca', !!l.length); if (!l.length) return;
  const t = movendo ? 'Click the photo’s new place.' : `Where ${l.length === 1 ? 'was this photo' : `were these ${l.length} photos`} taken${l.every(f => f.data && f.data === l[0].data) ? ` on ${dataLonga(l[0].data)}` : ''}? Click the globe.`; $('#dica p').textContent = v ? `${t} ${nomeClique(...v)}.` : t;
}
const larga = () => { movendo = null; marcadas.clear(); pinta(); };
$('#larga').onclick = larga; addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#config').open && fincando().length) larga(); });
// ---------- pinning ----------
const nomeClique = (lo, la) => nomeDe(lo, la, gl.nivel + 2.2); // from far away, a click means a big city, not the village beside it
async function finca(lo, la, lugar = nomeClique(lo, la)) {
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
const PASSO = 120; let tetoGlobo = PASSO, tetoDias = PASSO;
$('#maisfotos').onclick = () => { tetoGlobo += PASSO * 4; pinta(); }; $('#maisdias').onclick = () => { tetoDias += PASSO * 4; pinta(); };
let espera = 0; const pinta = () => { agrupa.velho = true; gl.sujo = true; if (!espera) espera = requestAnimationFrame(() => { espera = 0; painel(); }); };
function painel() {
  const foco = document.activeElement?.dataset?.id, onde = document.activeElement?.closest?.('.grade')?.id || (document.activeElement?.closest?.('#dias') && 'dias');
  $('#foto').hidden = !aberta;
  if (aberta) { const l = vizinhas(); tituloPixel($('#lugar'), aberta.lugar); $('#arte').setAttribute('aria-label', `Photo in pixel art: ${aberta.lugar}`); $('#data').textContent = dataCurta(aberta.data); $('#conta').textContent = `${l.indexOf(aberta) + 1} of ${l.length}`; document.querySelector('.passa').hidden = l.length < 2; }
  const s = soltas(), p = noGlobo(); $('#bandeja').hidden = !s.length; $('#fincadas').hidden = !p.length;
  if (s.length) {
    $('#tb').textContent = s.length === 1 ? 'One photo without a place' : `${s.length} photos without a place`; $('#dias').replaceChildren(); let postas = 0; $('#maisdias').hidden = true;
    for (const [d, l] of Map.groupBy(s, f => f.data || '')) { if (postas >= tetoDias) { $('#maisdias').hidden = false; break; } postas += l.length;
      const caixa = document.createElement('div'), cab = document.createElement('div'), t = document.createElement('span'), grade = document.createElement('div'), todas = l.every(f => marcadas.has(f.id)); caixa.className = 'dia'; cab.className = 'cab'; grade.className = 'grade'; t.textContent = dataLonga(d); cab.append(t);
      if (l.length > 1) { const b = document.createElement('button'); b.type = 'button'; b.dataset.id = `dia:${d}`; b.textContent = todas ? 'Deselect' : `Select ${l.length}`; b.setAttribute('aria-label', `${b.textContent}, ${t.textContent}`); b.onclick = () => { movendo = null; l.forEach(f => todas ? marcadas.delete(f.id) : marcadas.add(f.id)); pinta(); }; cab.append(b); }
      l.forEach((f, i) => grade.append(mini(f, 'aria-pressed', marcadas.has(f.id), `Select photo ${i + 1}, ${dataLonga(f.data)}`, () => { movendo = null; if (!marcadas.delete(f.id)) marcadas.add(f.id); pinta(); }))); caixa.append(cab, grade); $('#dias').append(caixa);
    }
  }
  $('#apaga').hidden = !marcadas.size; $('#apaga').textContent = `Delete ${n(marcadas.size, 'photo', 'photos')}`;
  $('#tf').textContent = p.length === 1 ? 'One photo on the globe' : `${p.length} photos on the globe`; $('#maisfotos').hidden = p.length <= tetoGlobo; $('#maisfotos').textContent = `Show more of the ${p.length}`; $('#lista').replaceChildren(...p.slice(0, tetoGlobo).map(f => mini(f, 'aria-current', f === aberta, `${f.lugar}, ${dataLonga(f.data)}`, () => abre(f))));
  $('#exemplos').textContent = [...fotos.values()].some(f => f.origem === 'exemplo') ? 'Remove the samples' : 'Try the sample photos'; dica(); gl.sujo = true;
  if (foco) document.querySelector(`${onde ? '#' + onde : ''} [data-id="${CSS.escape(foco)}"]`)?.focus({ preventScroll: true });
}
let troca = -9e9, pintada = null, carregando = null, comArte = null;
async function carregaArte(f) { if (carregando === f) return; carregando = f; try { const c = await paraTela(f.arte); if (comArte) comArte.cvArte = null; comArte = f; f.cvArte = c; if (aberta === f && !calmo.matches) troca = performance.now(); } catch (e) { console.error(e); if (aberta === f) { aberta = null; avisa('This saved photo is damaged and cannot be opened.'); pinta(); } } finally { if (carregando === f) carregando = null; } }
function desenhaArte(t) { // the photo comes in as big blocks and sharpens
  if (!aberta) { pintada = null; return; } const k = Math.min(1, (t - troca) / 420), b = k < 1 ? [16, 8, 4, 2][k * 4 | 0] : 1, chave = `${aberta.id}|${b}|${fator()}`; if (pintada === chave) return; pintada = chave; gl.sujo = true;
  const a = aberta.cvArte; if (!a) { pintada = null; carregaArte(aberta); return; } const c = $('#arte'), q = tela(a.width, a.height, c); c.style.width = `${a.width * fator() + 16}px`; if (b === 1) { q.drawImage(a, 0, 0); return; } const p = tela(Math.ceil(a.width / b), Math.ceil(a.height / b)); p.drawImage(a, 0, 0, p.canvas.width, p.canvas.height); q.drawImage(p.canvas, 0, 0, a.width, a.height);
}
const fator = () => innerWidth >= 1600 && innerHeight >= 860 ? 3 : 2;
// ---------- globe ----------
function mede() {
  const r = $('#palco').getBoundingClientRect(), e = r.width < 600 ? 2 : 3, w = Math.max(80, Math.round(r.width / e)), h = Math.max(80, Math.round(r.height / e)), lado = largo.matches ? $('#lado').offsetWidth / e : 0, livre = w - lado;
  g = tela(w, h, cv); const f = tela(w, h); grad(f, 0, 0, w, h, gl.pele.ceu); gl.escala = e; gl.mede(w, h, Math.round(livre / 2), Math.round(h / 2), Math.floor(Math.min(livre * .42, h * .41)), f.getImageData(0, 0, w, h)); agrupa.velho = true;
}
// ---------- map styles ----------
const CHAVE = 'globo-fotos:style', guardado = () => { try { return localStorage.getItem(CHAVE); } catch { return null; } };
function estilo(nome) { if (!Object.hasOwn(ESTILOS, nome)) nome = 'cobalt'; gl.estilo(nome); document.documentElement.dataset.estilo = nome; $('meta[name=theme-color]').content = gl.pele.ceu[0]; if (g) mede(); return nome; }
$('#estilos').insertAdjacentHTML('beforeend', Object.entries(ESTILOS).map(([k, p]) => `<label><input type="radio" name="estilo" value="${k}">${p.nome}</label>`).join('')); $(`#estilos [value=${estilo(guardado())}]`).checked = true;
$('#estilos').onchange = e => { estilo(e.target.value); try { localStorage.setItem(CHAVE, e.target.value); } catch {} };
// ---------- names on the map ----------
const placas = new Map(); let vistasAntes = '';
function nomes() {
  const e = cv.clientWidth / cv.width, W = cv.clientWidth, H = cv.clientHeight, livre = gl.cx * 2 * e, usados = [], fica = new Set(), l = [];
  if (gl.nomes.length) for (const q of gl.nomes) l.push({ id: q.texto, texto: q.texto, x: q.x, y: q.y, tipo: q.eu ? 'eu' : 'braco' });
  else if (gl.zoom > 2 && cidades.length) { const lim = gl.nivel + .4, s = [gl.inverso(gl.cx, gl.cy), gl.inverso(0, 0), gl.inverso(gl.cx * 2 - 1, gl.h - 1)], dy = s[1] && s[2] ? Math.max(3, Math.abs(s[1][1] - s[2][1])) : 99;
    for (const c of cidades) { if (c[4] > lim || l.length > 160) break; if (Math.abs(c[2] - gl.lat) > dy) continue; const [x, y, z] = gl.ponto(c[1], c[2]); if (z > .2 && x > 4 && y > 4 && x < gl.cx * 2 - 4 && y < gl.h - 4) l.push({ id: c[1] + ',' + c[2], texto: c[0], x, y, tipo: c[5] ? 'capital' : 'cidade' }); } }
  for (const p of pinos.vistos || []) usados.push([(p.X - 12) * e, (p.Y - 12) * e, 28 * e, 24 * e]);
  for (const q of l) {
    const x = Math.round(q.x * e), y = Math.round(q.y * e), w = q.texto.length * (q.tipo === 'eu' ? 10 : 7.4) + 14, X = x + 6, Y = y - 10; if (X + w > livre || Y < 60 || Y + 20 > H || (X < 72 && Y > H - 116)) continue;
    if (usados.some(u => X < u[0] + u[2] && u[0] < X + w && Y < u[1] + u[3] && u[1] < Y + 20) || fica.size > 26) continue; usados.push([x - 4, Y, w + 10, 20]);
    let p = placas.get(q.id); if (!p) { p = document.createElement('span'); p.textContent = q.texto; $('#nomes').append(p); placas.set(q.id, p); } p.className = q.tipo; p.style.transform = `translate(${X}px,${Y}px)`; fica.add(q.id);
    if (q.tipo === 'cidade' || q.tipo === 'capital') { ret(g, q.x - 2, q.y - 2, 4, 4, '#141c4a'); ret(g, q.x - 1, q.y - 1, 2, 2, '#ffffff'); }
  }
  for (const [k, p] of placas) if (!fica.has(k)) { p.remove(); placas.delete(k); }
  const modo = gl.zoom < .3 ? 'longe' : gl.R * e > livre * .5 ? 'cheio' : ''; if (modo !== vistasAntes) { vistasAntes = modo; document.body.dataset.mapa = modo; $('#voltar').hidden = modo !== 'longe'; }
  $('#mais').disabled = gl.zoom >= PERTO * .999; $('#menos').disabled = gl.zoom <= LONGE * 1.001;
}
$('#voltar').onclick = () => { gl.zoomPara(1); cv.focus(); };
function agrupa() { // pins that would overlap become one. The limit is an angle, so it holds while the globe turns
  if (!agrupa.velho && agrupa.R === gl.R) return; agrupa.velho = false; agrupa.R = gl.R; const lim = Math.cos(Math.min(1, 20 / gl.R)), rad = Math.PI / 180; grupos = []; const lado = Math.max(1e-9, Math.sqrt(2 - 2 * lim)), casas = new Map();
  for (const f of noGlobo()) { const a = f.lo * rad, b = f.la * rad, v = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)], c = v.map(e => Math.floor(e / lado)); let q; for (let i = -1; i < 2 && !q; i++) for (let j = -1; j < 2 && !q; j++) for (let k = -1; k < 2 && !q; k++) q = casas.get(`${c[0] + i},${c[1] + j},${c[2] + k}`)?.find(q => q.v[0] * v[0] + q.v[1] * v[1] + q.v[2] * v[2] >= lim); if (q) q.l.push(f); else { q = { v, l: [f], lo: f.lo, la: f.la }; grupos.push(q); const k = c.join(); casas.has(k) ? casas.get(k).push(q) : casas.set(k, [q]); } }
}
// small 3x5 digits, right-aligned, so crowded pins stay readable
const NUM = ['75557', '26227', '71747', '71717', '55711', '74717', '74757', '71111', '75757', '75717'];
function numero(q, dir, y) { const t = String(q), w = t.length * 4 + 1, x = dir - w + 2; ret(g, x, y, w, 7, '#141c4a'); [...t].forEach((c, i) => [...NUM[c]].forEach((l, j) => { for (let b = 0; b < 3; b++) if (l >> (2 - b) & 1) ret(g, x + 1 + i * 4 + b, y + 1 + j, 1, 1, '#ffffff'); })); }
function pinos() {
  if (gl.zoom < .45) { pinos.vistos = []; return; }
  agrupa(); const vistos = grupos.map(q => { const eu = aberta && q.l.includes(aberta), f = eu ? aberta : q.l[0]; return { q, f, eu, a: gl.ponto(q.lo, q.la), b: gl.ponto(q.lo, q.la, eu ? 24 : 15) }; }).filter(p => p.a[2] > .08 && p.a[0] > -20 && p.a[1] > -20 && p.a[0] < gl.w + 20 && p.a[1] < gl.h + 40).sort((a, b) => a.eu - b.eu || a.a[2] - b.a[2]);
  for (const p of vistos) {
    const [x, y] = p.a.map(Math.round), X = Math.round(p.b[0]), Y = Math.round(p.b[1]) - 9; ret(g, x - 2, y - 1, 5, 2, '#24409c'); linha(g, x, y, X, Y, '#ffffff');
    if (p.eu && largo.matches) { const e = cv.width / cv.clientWidth, r = $('#arte').getBoundingClientRect(), fx = r.left * e - 2, fy = (r.top + r.height / 2) * e, d = fy > 6 && r.width ? fx - X : 0; for (let i = 12; i < d; i += 4) { const k = i / d; ret(g, X + i, Y + (fy - Y) * k * k * (3 - 2 * k), 2, 1, '#ff8a7a'); } }
    if (p.q.l.length > 1) { ret(g, X - 8, Y - 10, 20, 16, '#141c4a'); ret(g, X - 7, Y - 9, 18, 14, '#b8c8ff'); }
    ret(g, X - 10, Y - 8, 20, 16, '#141c4a'); ret(g, X - 9, Y - 7, 18, 14, p.eu ? '#ff5a4e' : '#ffffff'); g.drawImage(p.f.cvMini, X - 7, Y - 5); p.X = X; p.Y = Y;
    if (p.q.l.length > 1) numero(p.q.l.length, X + 12, Y + 3);
  }
  pinos.vistos = vistos;
  const alvo = fincando().length && (seta || (document.activeElement === cv && [gl.cx, gl.cy])); if (alvo && gl.inverso(...alvo)) { const [x, y] = alvo.map(Math.round); for (const [c, o] of [['#141c4a', 1], ['#ff5a4e', 0]]) { ret(g, x - 6 + o, y + o, 4, 1, c); ret(g, x + 3 + o, y + o, 4, 1, c); ret(g, x + o, y - 6 + o, 1, 4, c); ret(g, x + o, y + 3 + o, 1, 4, c); } }
}
const pinoEm = (x, y) => pinos.vistos?.findLast(p => Math.abs(p.X - x) < 13 && Math.abs(p.Y - y) < 11);
mao(cv, gl, {
  clique(x, y) { if (gl.zoom < .45) { gl.zoomPara(1); return; } const p = pinoEm(x, y), v = gl.inverso(x, y); if (fincando().length) { if (p && !(movendo && p.q.l.length === 1 && p.f === movendo)) finca(p.f.lo, p.f.la, p.f.lugar); else if (v) finca(...v); } else if (p) abre(p.eu ? p.f : p.q.l[0], p.q.l); },
  passa(x, y) { seta = x === null ? null : [x, y]; cv.classList.toggle('pino', !!seta && !!pinoEm(x, y)); if (fincando().length) { gl.sujo = true; dica(); } },
});
cv.addEventListener('keydown', e => { if (e.key === 'Enter' && fincando().length && gl.zoom >= .45) finca(...gl.inverso(gl.cx, gl.cy)); });
for (const e of ['focus', 'blur']) cv.addEventListener(e, () => { gl.sujo = true; });
$('#mais').onclick = () => gl.zoomPara((gl.zvai || gl.zoom) * 1.9); $('#menos').onclick = () => gl.zoomPara((gl.zvai || gl.zoom) / 1.9); $('#lado').addEventListener('scroll', () => { if (aberta) gl.sujo = true; });
new ResizeObserver(() => { mede(); }).observe($('#palco')); largo.addEventListener('change', mede); mede();
let ult = 0; const quadro = t => { requestAnimationFrame(quadro); if (t - ult < 30) return; const dt = Math.min(120, t - ult); ult = t; gl.passo(dt, t, !aberta && !fincando().length); desenhaArte(t); if (gl.sujo) { gl.sujo = false; gl.desenha(g); pinos(); nomes(); if (fincando().length) dica(); } }; requestAnimationFrame(quadro);
carrega(() => { gl.sujo = true; }); if (SIMULADO) window.teste = { gl, completo };
// ---------- without an account ----------
$('#exemplos').onclick = async () => {
  const l = [...fotos.values()].filter(f => f.origem === 'exemplo'); if (l.length) { await tiraDeVez(l); avisa('Samples removed.', () => poe(l)); return; }
  try { let p; for (const e of EXEMPLOS) { const semLugar = e.nome === 'Tromsø', f = await nova({ id: `exemplo:${e.nome}`, origem: 'exemplo', data: e.data, lo: semLugar ? null : e.lo, la: semLugar ? null : e.la, lugar: semLugar ? null : e.nome }, e.cv); p ??= f; } abre(p); avisa('Four samples on the globe, and one in the tray for you to pin.'); } catch (e) { if (e.tipo !== 'banco') throw e; }
};
$('#arq').onchange = e => { const l = [...e.target.files]; e.target.value = ''; abreArquivos(l); };
async function abreArquivos(l) {
  let com = 0, sem = 0, ruim = 0, rep = 0, ultima;
  for (const [i, a] of l.entries()) { avisa(`Reading ${i + 1} of ${l.length}.`); const id = `arquivo:${a.name}:${a.size}:${a.lastModified}`; if (fotos.has(id)) { rep++; continue; }
    try { const x = await exif(a), f = await nova({ id, origem: 'arquivo', nomeArq: a.name, data: x.data || null, lo: x.lo ?? null, la: x.la ?? null, lugar: x.la === undefined ? null : nomeDe(x.lo, x.la) }, await abreImagem(a)); if (posta(f)) { com++; ultima = f; } else sem++; } catch (x) { if (x.tipo === 'banco') return pinta(); ruim++; } }
  if (ultima) abre(ultima); else pinta();
  avisa([com && `${n(com, 'photo', 'photos')} went to the globe.`, sem && `${n(sem, 'photo without GPS is', 'photos without GPS are')} in the tray.`, rep && `${n(rep, 'was already here', 'were already here')}.`, ruim && `${n(ruim, 'file', 'files')} did not open in this browser. Try JPEG.`].filter(Boolean).join(' '));
}
const B = (t, f, cheio) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = f; if (cheio) b.className = 'cheio'; return b; };
const troca2 = (onde, b) => { const foco = $(onde).contains(document.activeElement); $(onde).replaceChildren(...b.filter(Boolean)); if (foco) $(onde + ' button')?.focus({ preventScroll: true }); };
// ---------- Google Takeout ----------
let tctl = null; const LIVRE = 'Bring your whole library, with the places Google knows. Export Google Photos from <a href="https://takeout.google.com/" target="_blank" rel="noopener">Google Takeout</a>, unzip everything into one folder and choose it here. The browser may say “upload”, but nothing leaves this computer.';
function pintaTakeout(texto, botoes, barra = null, html = false) { if (html) $('#ttexto').innerHTML = texto; else $('#ttexto').textContent = texto; $('#tbarra').hidden = !barra; if (barra) { $('#tbarra').max = Math.max(1, barra[1]); $('#tbarra').value = barra[0]; } if (botoes) troca2('#tbotoes', botoes); }
const takeoutLivre = (antes = '') => { tctl = null; pintaTakeout(antes || LIVRE, [B(antes ? 'Choose another folder' : 'Choose the Takeout folder', () => $('#pasta').click(), 1)], null, !antes); };
const paraTakeout = () => { tctl?.abort(); };
async function abreTakeout(arquivos) {
  if (tctl) return; tctl = new AbortController(); const s = tctl.signal; let ult = 0; pintaTakeout('Reading the folder.', [B('Cancel', paraTakeout)]); $('#takeout').scrollIntoView({ block: 'nearest', behavior: calmo.matches ? 'auto' : 'smooth' });
  try {
    const l = await lePasta(arquivos, s, (i, t) => { if (performance.now() - ult > 200) { ult = performance.now(); pintaTakeout(`Reading ${i} of ${t}.`, null, [i, t]); } }), novas = l.filter(f => !fotos.has(f.id)), com = novas.filter(f => f.la !== null);
    if (!l.length) return takeoutLivre('There are no photos in that folder. Choose the unzipped folder, not the .zip.'); if (!novas.length) return takeoutLivre(`All ${n(l.length, 'photo', 'photos')} in that folder are already here.`);
    const ja = l.length - novas.length; pintaTakeout(`Found ${n(novas.length, 'new photo', 'new photos')}${ja ? `, plus ${ja} already here` : ''}. ${com.length === novas.length ? 'All of them have a place.' : com.length ? `${com.length} ${com.length === 1 ? 'has' : 'have'} a place, and ${novas.length - com.length} would wait in the tray.` : 'None of them has a place, so all would wait in the tray.'}`,
      [com.length && B(`Import ${com.length} with a place`, () => importa(com, s), 1), com.length < novas.length && B(`Import all ${novas.length}`, () => importa(novas, s), !com.length), B('Cancel', () => takeoutLivre())]);
  } catch (e) { if (!s.aborted) console.error(e); takeoutLivre(s.aborted ? '' : 'That folder could not be read. Try choosing it again.'); }
}
async function importa(l, s) {
  let i = 0, com = 0, sem = 0, ruim = 0, ja = 0, ultima, visto = 0, parou = null; pintaTakeout('Turning into pixel art.', [B('Stop', paraTakeout)], [0, l.length]);
  const braco = async () => { while (i < l.length && !s.aborted && !parou) { const f = l[i++];
    try { const g = gemea('google', f.nome, f.data); if (g) { if (f.la !== null && !posta(g)) { Object.assign(g, { lo: f.lo, la: f.la, lugar: nomeDe(f.lo, f.la) }); marcadas.delete(g.id); await grava([g]); com++; ultima = g; } else ja++; continue; }
      const p = await nova({ id: f.id, origem: 'takeout', nomeArq: f.nome, data: f.data, lo: f.lo, la: f.la, lugar: f.la === null ? null : nomeDe(f.lo, f.la) }, await abreImagem(f.file)); if (posta(p)) { com++; ultima = p; } else sem++; } catch (e) { if (e.tipo === 'banco') parou = e; else ruim++; }
    const feitas = com + sem + ruim + ja; pintaTakeout(`Turning into pixel art: ${feitas} of ${l.length}.`, null, [feitas, l.length]); if (performance.now() - visto > 2000) { visto = performance.now(); pinta(); } await new Promise(r => setTimeout(r)); } };
  await Promise.all([1, 2, 3].map(braco)); if (ultima && !aberta && !fincando().length) gl.para(ultima.lo, ultima.la); pinta();
  takeoutLivre([s.aborted && 'Stopped. Choose the same folder to carry on.', parou && 'The browser ran out of space or would not save. What came in before that is here.', com && `${n(com, 'photo', 'photos')} went to the globe.`, sem && `${sem} ${sem === 1 ? 'is' : 'are'} in the tray.`, ja && `${n(ja, 'was', 'were')} already here.`, ruim && `${n(ruim, 'file', 'files')} did not open in this browser. If they are HEIC, try Safari.`].filter(Boolean).join(' '));
}
$('#pasta').onchange = e => { const l = deInput(e.target.files); e.target.value = ''; if (l.length) abreTakeout(l); };
let sobre = 0; const temArquivo = e => [...(e.dataTransfer?.types || [])].includes('Files');
addEventListener('dragenter', e => { if (temArquivo(e)) { sobre++; $('#solta').hidden = false; } }); addEventListener('dragleave', e => { if (temArquivo(e) && --sobre <= 0) { sobre = 0; $('#solta').hidden = true; } }); addEventListener('dragover', e => { if (temArquivo(e)) e.preventDefault(); });
addEventListener('drop', async e => { if (!temArquivo(e)) return; e.preventDefault(); sobre = 0; $('#solta').hidden = true; const itens = [...e.dataTransfer.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean), soltos = [...e.dataTransfer.files]; if (!itens.some(i => i.isDirectory)) return abreArquivos(soltos); if (tctl) return avisa('Finish or cancel the current import first.'); try { abreTakeout(await deSolta(itens)); } catch (x) { console.error(x); avisa('That folder could not be read. Try the button.'); } });
takeoutLivre();
// ---------- Google ----------
const idGuardado = () => { try { return localStorage.getItem('globo-fotos:client-id') || ''; } catch { return ''; } }; let cid = SIMULADO ? 'simulado.apps.googleusercontent.com' : idGuardado();
// ---------- places Google leaves out ----------
// a photo with no place goes with the ones already pinned on the same day, if those are all close together
function lugarDoDia(data) { if (!data) return null; const l = [...fotos.values()].filter(f => f.data === data && posta(f) && f.origem !== 'exemplo'), a = l[0], r = Math.PI / 180; if (!a) return null; const longe = f => Math.sin(a.la * r) * Math.sin(f.la * r) + Math.cos(a.la * r) * Math.cos(f.la * r) * Math.cos((a.lo - f.lo) * r) < Math.cos(100 / 6371); return l.some(longe) ? null : { lo: a.lo, la: a.la, lugar: a.lugar }; }
// the same photo through the other route: same file name, and the same day give or take one (time zones)
const gemea = (origem, nome, data) => nome && data ? [...fotos.values()].find(f => f.origem === origem && f.nomeArq === nome && f.data && Math.abs(Date.parse(f.data) - Date.parse(data)) <= 864e5) : null;
let chegada = { auto: [], sem: [], rep: 0 };
const goo = new GoogleFotos({ clientId: () => cid, jaTem: id => fotos.has(`google:${id}`), aoMudar: pintaGoogle, async aoItem(i, b) { const nomeArq = i.mediaFile.filename || null, data = dia(i.createTime); if (gemea('takeout', nomeArq, data)) { chegada.rep++; return; } const f = await nova({ id: `google:${i.id}`, origem: 'google', nomeArq, data, lo: null, la: null, lugar: null, ...lugarDoDia(data) }, await abreImagem(b)); (posta(f) ? chegada.auto : chegada.sem).push(f); pinta(); } });
const ERROS = {
  'fechou-login': 'The sign-in window was closed before it finished.', 'bloqueou-login': 'The browser blocked the sign-in window. Allow pop-ups for this site and try again.', recusou: 'Access to the photos was not granted. You cannot pick any without it.',
  login: 'Google refused the sign-in. Check that the Client ID is right, that it lists this origin, and that your email is a test user.', 'api-desligada': 'The Google Photos Picker API is not enabled in your Google project. After you enable it, wait a few minutes.',
  'sem-fotos': 'This account does not use Google Photos yet. Open Google Photos with it once, or sign in with another.', muitas: 'Google asked us to wait: there were too many requests. Try again in a little while.', rede: 'Could not reach Google. Check your connection and try again.',
  sessao: 'The time to pick photos ran out. Start again.', repassador: 'Your photos are picked, but the browser cannot download the images by itself. Open a terminal in the project folder, run the command below and try again.',
  'sem-ponte': 'Google does not let the browser download the images, and this published version has no relay for them. Run the site on your own computer.', banco: 'The browser would not save the photos. Check that there is free space and that this is not a private window.', outro: 'Google answered with an unknown error. Try again.' };
function pintaGoogle(fase = 'livre', d = {}) {
  const segue = () => cid ? goo.segue() : configura(), cancela = B('Cancel', () => goo.cancela()); let t, b;
  const janela = d.bloqueada ? 'The browser blocked the window. Allow pop-ups for this site and click again. ' : '';
  if (fase === 'livre') { t = d.fim ? chegada.auto.length + chegada.sem.length ? resumo() : d.fim.repetidas || chegada.rep ? 'Those photos were already here.' : 'No photos were picked.' : 'You pick the photos in a Google window. Google leaves out where they were taken, so you show it on the globe, one day at a time. Days you already pinned are placed for you.'; b = [B(goo.conectado ? 'Pick more photos' : 'Connect Google Photos', segue, 1), goo.conectado ? B('Sign out', () => goo.sai()) : !SIMULADO && cid && B('Change the Client ID', configura)]; }
  if (fase === 'entrando') { t = 'Sign in to your account in the Google window.'; b = [cancela]; }
  if (fase === 'preparando') { chegada = { auto: [], sem: [], rep: 0 }; t = 'Getting ready.'; b = [cancela]; }
  if (fase === 'pronto') { t = `${janela}Account connected. Pick your photos and press Done.`; b = [B('Open Google Photos', () => goo.abreJanela(), 1), cancela]; }
  if (fase === 'esperando') { t = `${janela}Waiting for your photos. If you closed the window before pressing Done, open it again.`; b = [B('Open again', () => goo.abreJanela()), cancela]; }
  if (fase === 'listando') { t = 'Getting the list of photos.'; b = [cancela]; }
  if (fase === 'baixando') { t = `Turning into pixel art: ${d.n} of ${d.total}.`; b = [cancela]; }
  if (fase === 'venceu') { t = 'Your Google sign-in expired. Sign in again to carry on where you stopped.'; b = [B('Sign in again', segue, 1), cancela]; }
  if (fase === 'parcial') { t = `${n(d.ruins, 'photo', 'photos')} did not arrive. The others are already in the tray.`; b = [B('Try the missing ones', segue, 1), B('Leave it', () => goo.cancela())]; }
  if (fase === 'erro') { t = ERROS[d.tipo] || ERROS.outro; b = [B('Try again', segue, 1), !SIMULADO && ['login', 'api-desligada'].includes(d.tipo) && B('See the steps', configura), goo.etapa !== 'sessao' && cancela]; }
  if (fase === 'livre' && !navigator.onLine) { t = 'No internet, so Google Photos is out of reach. The photos already here are safe, and Takeout folders and files from this computer still work.'; b = []; }
  $('#gtexto').textContent = t; $('#gcomando').hidden = d.tipo !== 'repassador'; $('#gbarra').hidden = fase !== 'baixando'; if (fase === 'baixando') { $('#gbarra').max = Math.max(1, d.total); $('#gbarra').value = d.n; }
  troca2('#gbotoes', b); if (d.fim) chegou();
}
const resumo = () => { const { auto, sem } = chegada; return [`${n(auto.length + sem.length, 'photo', 'photos')} arrived.`, auto.length && `${n(auto.length, 'was', 'were')} pinned with others from the same day.`, sem.length && `${n(sem.length, 'needs', 'need')} a place: click the globe.`].filter(Boolean).join(' '); };
function chegou() { // go straight to pinning, starting with the first day that has no place
  const { auto, sem } = chegada; if (sem.length && !fincando().length) { const d = [...sem].sort(porData)[0].data; sem.filter(f => f.data === d && !posta(f)).forEach(f => marcadas.add(f.id)); aberta = null; if (gl.zoom < .9) gl.zoomPara(1); pinta(); $('#lado').scrollTop = 0; if (!largo.matches) scrollTo({ top: 0, behavior: calmo.matches ? 'auto' : 'smooth' }); }
  if (auto.length) avisa(`${n(auto.length, 'photo', 'photos')} pinned by day.`, () => { auto.forEach(f => Object.assign(f, { lo: null, la: null, lugar: null })); if (aberta && !posta(aberta)) aberta = null; pinta(); return gravaLeve(auto); });
}
function configura() { $('#origem').textContent = location.origin; $('#cid').value = cid; $('#cerro').textContent = ''; $('#config').showModal(); }
$('#cfecha').onclick = () => $('#config').close();
$('#fconfig').onsubmit = e => { const v = $('#cid').value.trim(); if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(v)) { e.preventDefault(); $('#cerro').textContent = /^GOCSPX/.test(v) ? 'That is the client secret. Paste the Client ID, which ends in .apps.googleusercontent.com.' : 'The Client ID ends in .apps.googleusercontent.com.'; return; } cid = v; try { localStorage.setItem('globo-fotos:client-id', v); } catch { /* this visit only */ } carregaGsi().catch(() => {}); pintaGoogle(); };
// ---------- no internet ----------
const semRede = () => { if (!volta) avisa('No internet. Your globe, Takeout folders and files from this computer still work. Google Photos waits for the connection.'); };
for (const e of ['offline', 'online']) addEventListener(e, () => { if (goo.fase === 'livre') pintaGoogle(); if (e === 'offline') semRede(); else { if (cid) carregaGsi().catch(() => {}); if (!volta) avisa('The internet is back, and so is Google Photos.'); } });
// ---------- start ----------
$('#simulado').hidden = !SIMULADO; pintaGoogle(); if (cid) carregaGsi().catch(() => {});
try { const l = await banco.todas(); for (let i = 0; i < l.length; i += 64) await Promise.all(l.slice(i, i + 64).map(async f => { try { f.cvMini = await paraTela(f.mini); f.url = URL.createObjectURL(f.arte); fotos.set(f.id, f); } catch (e) { console.error('damaged saved photo', f.id, e); } })); } catch (e) { console.error(e); avisa('The browser would not open your saved photos.'); }
pinta(); if (!navigator.onLine && $('#aviso').hidden) semRede();
