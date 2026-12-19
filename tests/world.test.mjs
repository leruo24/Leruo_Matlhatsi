import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

test('the 3D farm is the home page, with 360, Walk and Fly views', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const m of ['hd', 'walk', 'fly']) assert.ok(html.includes(`data-mode="${m}"`), m);
  assert.ok(html.includes('href="photo.html"'), 'small link to the photo version');
  const old = readFileSync(new URL('../look-around.html', import.meta.url), 'utf8');
  assert.match(old, /location\.replace\('\.\/'/, 'old address forwards to the home page');
});

test('the walk/fly model exists, is compressed and stays under 15 MB', () => {
  const f = new URL('../assets/world/farm.glb', import.meta.url);
  const size = statSync(f).size;
  assert.ok(size > 1e6 && size < 15e6, `farm.glb is ${(size / 1e6).toFixed(1)} MB`);
  const buf = readFileSync(f);
  const json = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString());
  assert.ok(json.extensionsUsed.includes('EXT_meshopt_compression'));
});

test('the walk/fly models are compressed, small, and credited', () => {
  const files = ['pug', 'retriever', 'hen', 'hilux', 'f1', 'mustang', 'drone'].map((n) => [n, 2e6])
    .concat(['pug', 'retriever', 'hilux', 'f1', 'mustang'].map((n) => [n + '_hi', 4e6]));   // full versions, for close up
  for (const [n, max] of files) {
    const f = new URL(`../assets/world/props/${n}.glb`, import.meta.url);
    const size = statSync(f).size;
    assert.ok(size > 1e4 && size < max, `${n}.glb is ${(size / 1e6).toFixed(2)} MB`);
    const buf = readFileSync(f);
    const json = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString());
    assert.ok(json.extensionsUsed?.includes('EXT_meshopt_compression'), `${n} is meshopt-compressed`);
  }
  const hen = readFileSync(new URL('../assets/world/props/hen.glb', import.meta.url));
  assert.ok(JSON.parse(hen.subarray(20, 20 + hen.readUInt32LE(12)).toString()).skins?.length, 'the hen keeps its skeleton');
  assert.match(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /Dil Afroze Ahmad/, 'racing car credited on the site');
  assert.match(readFileSync(new URL('../README.md', import.meta.url), 'utf8'), /Dil Afroze Ahmad/, 'and in the README');
});

test('the walk map can block out a parked vehicle', async () => {
  const { NavGrid } = await import('../js/dogs.js');
  const w = 40, h = 40, data = Buffer.alloc(w * h, 100).toString('base64');
  const nav = new NavGrid({ x0: -2, y0: -2, cell: 0.1, w, h, data }, 0);
  assert.ok(nav.isFree(0, 0));
  nav.block(0, 0, Math.PI / 4, 0.5, 0.2);
  assert.ok(!nav.isFree(0, 0), 'centre blocked');
  assert.ok(!nav.isFree(0.3, 0.3), 'along the heading blocked');
  assert.ok(nav.isFree(0.3, -0.3), 'beside it stays free');
});
