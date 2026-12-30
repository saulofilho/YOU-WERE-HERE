// Everything stays in this browser, in IndexedDB. The Google token never comes through here.
const NOME = new URLSearchParams(location.search).has('fake') ? 'globo-fotos-fake' : 'globo-fotos';
let aberto;
const abre = () => aberto ??= new Promise((ok, nao) => { const r = indexedDB.open(NOME, 1); r.onupgradeneeded = () => r.result.createObjectStore('fotos', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => nao(r.error); });
async function faz(modo, f) { const b = await abre(); return new Promise((ok, nao) => { const t = b.transaction('fotos', modo), r = f(t.objectStore('fotos')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => nao(t.error); }); }
export const todas = () => faz('readonly', s => s.getAll());
export const guarda = l => faz('readwrite', s => { l.forEach(f => s.put(f)); });
export const apaga = l => faz('readwrite', s => { l.forEach(id => s.delete(id)); });
