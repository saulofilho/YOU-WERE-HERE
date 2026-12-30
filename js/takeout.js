// Reads an unzipped Google Takeout export. Each photo comes with a .json holding its date and place.
// The hard part is telling which .json belongs to which photo: Takeout shortens and numbers the names.
import { exif } from './photo.js';
const IMAGEM = /\.(jpe?g|png|webp|gif|heic|heif|avif|bmp|tiff?|dng)$/i, EDITADA = /-(edited|editado|editada|bearbeitet|modifié|modificato|bewerkt)(?=(\(\d+\))?\.[^.]+$)/i;
const SOBRENOME = 'supplemental-metadata', LIMITE = 46; // Takeout cuts the .json name (without .json) at 46 characters
// 'IMG.jpg.supplemental-metadata(1).json' -> { base: 'IMG.jpg.supplemental-metadata', n: '(1)' }
const parteJson = nome => { const [, base, n = ''] = nome.match(/^(.*?)(\(\d+\))?\.json$/i); return { base, n }; };
function serve({ base, n }, foto, k) { if (n !== k) return false; if (base === foto) return true; if (base.startsWith(foto + '.')) return SOBRENOME.startsWith(base.slice(foto.length + 1)); return base.length + n.length >= LIMITE - 1 && foto.startsWith(base); }
// which of these .json names (same folder) describes the photo? null if none does
export function jsonDe(foto, jsons) {
  const partes = jsons.map(j => [j, parteJson(j)]), acha = (f, k) => partes.find(([, p]) => serve(p, f, k))?.[0];
  const tenta = f => { const m = f.match(/^(.*)(\(\d+\))(\.[^.]+)$/); return acha(f, '') || (m && acha(m[1] + m[3], m[2])); }; // 'IMG(1).jpg' goes with 'IMG.jpg...(1).json'
  return tenta(foto) || (EDITADA.test(foto) && tenta(foto.replace(EDITADA, ''))) || null;
}
const lugar = g => g && (g.latitude || g.longitude) && Math.abs(g.latitude) <= 90 && Math.abs(g.longitude) <= 180 ? { la: g.latitude, lo: g.longitude } : null;
export const dia = d => { d = new Date(d); return isNaN(d) ? null : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
async function emLotes(l, n, s, f) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < l.length) { s.throwIfAborted(); await f(l[i++]); } })); }
// arquivos: [{ pasta, file }]. Returns [{ id, file, nome, data, lo, la }], one per photo, without repeats
export async function lePasta(arquivos, sinal, aoAndar = () => {}) {
  const pastas = new Map(), dados = new Map(), saida = new Map(); let n = 0;
  for (const a of arquivos) { let p = pastas.get(a.pasta); if (!p) pastas.set(a.pasta, p = { fotos: [], jsons: new Map() }); if (/\.json$/i.test(a.file.name)) p.jsons.set(a.file.name, a.file); else if (IMAGEM.test(a.file.name) && !a.file.name.startsWith('._')) p.fotos.push(a.file); }
  const total = [...pastas.values()].reduce((s, p) => s + p.fotos.length, 0), pares = [];
  for (const p of pastas.values()) { // index by the first letters, so big folders stay fast
    const indice = Map.groupBy(p.jsons.keys(), j => j.slice(0, 4)); for (const f of p.fotos) { const j = jsonDe(f.name, [...(indice.get(f.name.slice(0, 4)) || []), ...(f.name.replace(EDITADA, '').length < 9 ? p.jsons.keys() : [])]); pares.push([f, j && p.jsons.get(j)]); }
  }
  await emLotes(pares, 12, sinal, async ([file, json]) => {
    let m = null; if (json) { if (!dados.has(json)) dados.set(json, json.text().then(t => { const j = JSON.parse(t); return j.photoTakenTime ? j : null; }).catch(() => null)); m = await dados.get(json); }
    aoAndar(++n, total); if (m?.trashed || m?.inLockedFolder) return;
    const x = await exif(file).catch(() => ({})), seg = Number(m?.photoTakenTime?.timestamp), google = seg ? seg * 1000 : null, noArquivo = x.data && Date.parse(x.data + 'T12:00');
    // the file knows the local day; Google wins when the date was corrected there
    const data = noArquivo && (!google || Math.abs(noArquivo - google) < 2 * 864e5) ? x.data : google ? dia(google) : null, l = lugar(m?.geoData) || lugar(m?.geoDataExif) || (x.la !== undefined ? { la: x.la, lo: x.lo } : null);
    const id = `takeout:${m?.url || (m ? `${m.title}:${seg}` : `${file.name}:${file.size}`)}`, editada = EDITADA.test(file.name), ja = saida.get(id); if (ja && !(editada && !ja.editada)) return; // albums repeat photos; the edited copy wins
    saida.set(id, { id, file, nome: m?.title || file.name, data, lo: l?.lo ?? null, la: l?.la ?? null, editada });
  });
  return [...saida.values()].sort((a, b) => (a.data || '9').localeCompare(b.data || '9'));
}
// files from <input webkitdirectory>, or from a folder dropped on the page
export const deInput = l => [...l].map(file => ({ pasta: file.webkitRelativePath.split('/').slice(0, -1).join('/'), file }));
export async function deSolta(itens) {
  const saida = [], anda = async (e, pasta) => { if (e.isFile) saida.push({ pasta, file: await new Promise((ok, nao) => e.file(ok, nao)) }); else { const r = e.createReader(); for (let l; (l = await new Promise((ok, nao) => r.readEntries(ok, nao))).length;) for (const f of l) await anda(f, `${pasta}/${e.name}`); } };
  for (const e of itens) await anda(e, ''); return saida;
}
