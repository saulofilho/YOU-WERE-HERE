// Worker: paints the detailed squares the globe asks for, one at a time.
import { pinta, abreMapa, mundo, LADO, K0 } from './ground.js';
const busca = f => fetch(new URL('../assets/' + f, import.meta.url)).then(r => { if (!r.ok) throw new Error(f); return r; });
const pronto = Promise.all([busca('map.bin').then(r => r.arrayBuffer()).then(abreMapa), busca('cities.json').then(r => r.json())]).then(([l, c]) => [l, c, mundo()]);
pronto.then(() => postMessage({ pronto: true }), () => postMessage({ falha: true }));
onmessage = async ({ data: [n, i, j] }) => { const [l, c, mar] = await pronto, t = pinta(K0 << n, i * LADO, j * LADO, LADO, LADO, l, mar, c); postMessage({ n, i, j, t }, [t.buffer]); };
