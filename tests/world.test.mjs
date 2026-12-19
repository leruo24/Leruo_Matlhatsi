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

test('the 360 render parks the vehicles where Walk and Fly do', async () => {
  const { PARKED } = await import('../js/parked.js');
  const py = readFileSync(new URL('../blender/parked.py', import.meta.url), 'utf8');
  for (const p of PARKED) {
    const m = py.match(new RegExp(`name='${p.name}', at=\\(([-\\d.]+), ([-\\d.]+)\\)(?:, z=([-\\d.]+))?, heading=([-\\d.]+)`));
    assert.ok(m, `${p.name} missing from blender/parked.py`);
    assert.deepEqual([+m[1], +m[2], +m[4]], [p.at[0], p.at[1], p.heading], p.name);
    if (p.z != null) assert.equal(+m[3], p.z, p.name);
  }
});

test('the 360 dogs and hens keep off the parked vehicles', async () => {
  const { NavGrid } = await import('../js/dogs.js');
  const { blockParked, PARKED } = await import('../js/parked.js');
  const j = JSON.parse(readFileSync(new URL('../assets/workshop-3d/nav.json', import.meta.url)));
  const g = new NavGrid(j, 0); const [x, y] = PARKED[0].at;
  blockParked(g, 0.5);
  assert.equal(g.isFree(x, y), false);
});
