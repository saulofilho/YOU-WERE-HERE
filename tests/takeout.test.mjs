// node --test tests/takeout.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { jsonDe, lePasta } from '../js/takeout.js';
const S = '.supplemental-metadata';
test('finds the .json of each photo', () => {
  const longo = 'a'.repeat(60) + '.jpg', casos = [
    ['IMG_1.jpg', `IMG_1.jpg${S}.json`], ['IMG_1.jpg', 'IMG_1.jpg.json'], ['IMG_1(1).jpg', `IMG_1.jpg${S}(1).json`], ['IMG_1(2).jpg', 'IMG_1.jpg(2).json'],
    ['IMG_1(1).jpg', `IMG_1(1).jpg${S}.json`], ['IMG_1-edited.jpg', `IMG_1.jpg${S}.json`], ['IMG_1-editado(1).jpg', `IMG_1.jpg${S}(1).json`], ['PXL_20230101_123456789.PORTRAIT.jpg', 'PXL_20230101_123456789.PORTRAIT.jpg.supplemen.json'],
    ['a'.repeat(47) + '.jpg', longo.slice(0, 46) + '.json']];
  const outros = ['IMG_1x.jpg.json', 'IMG_12.jpg.json', 'metadata.json', `IMG_1.png${S}.json`]; for (const [f, j] of casos) assert.equal(jsonDe(f, [...outros, j]), j, f);
  assert.equal(jsonDe('IMG_1.jpg', [...outros, `IMG_1.jpg${S}(1).json`]), null); assert.equal(jsonDe('IMG_1(1).jpg', [`IMG_1.jpg${S}.json`]), null);
});
test('reads a folder', async () => {
  const f = (pasta, nome, x = 'oi') => ({ pasta, file: new File([typeof x === 'string' ? x : JSON.stringify(x)], nome) }), j = (url, la, lo, mais = {}) => ({ title: 't.jpg', url, photoTakenTime: { timestamp: '1684152000' }, geoData: { latitude: la, longitude: lo }, ...mais });
  const l = await lePasta([f('2023', 'a.jpg'), f('2023', 'a-edited.jpg', 'edited'), f('2023', `a.jpg${S}.json`, j('u1', -23, -45)), f('Album', 'a.jpg'), f('Album', `a.jpg${S}.json`, j('u1', -23, -45)), f('Album', 'metadata.json', { title: 'Album' }),
    f('2023', 'b.jpg'), f('2023', 'b.jpg.json', j('u2', 0, 0)), f('2023', 'c.jpg'), f('2023', 'c.jpg.json', j('u3', 0, 0, { geoDataExif: { latitude: 1, longitude: 2 } })), f('2023', 'd.jpg'), f('2023', 'd.jpg.json', j('u4', 1, 1, { trashed: true })),
    f('2023', 'e.jpg'), f('2023', 'e.jpg.json', '{broken'), f('2023', 'v.mp4'), f('2023', 'v.mp4.json', j('u5', 1, 1))], new AbortController().signal);
  const g = Object.fromEntries(l.map(x => [x.id, x])); assert.deepEqual(Object.keys(g).sort(), ['takeout:e.jpg:2', 'takeout:u1', 'takeout:u2', 'takeout:u3']);
  assert.equal(g['takeout:u1'].file.name, 'a-edited.jpg'); assert.equal(g['takeout:u1'].la, -23); assert.equal(g['takeout:u1'].data, '2023-05-15'); assert.equal(g['takeout:u2'].la, null); assert.equal(g['takeout:u3'].lo, 2);
});
test('stops when cancelled', async () => { const c = new AbortController(); c.abort(); await assert.rejects(lePasta([{ pasta: '', file: new File(['x'], 'a.jpg') }], c.signal)); });
