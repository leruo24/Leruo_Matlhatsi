import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

test('the 3D farm is the home page, with 360, Walk and Fly views', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const m of ['hd', 'walk', 'fly']) assert.ok(html.includes(`data-mode="${m}"`), m);
  assert.ok(html.includes('href="photo.html?skip"'), 'the version switch links to the photo version');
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

const glbJson = (n) => { const buf = readFileSync(new URL(`../assets/world/props/${n}.glb`, import.meta.url)); return JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString()); };

test('the Land Cruiser and the wild grass are compressed, small, credited and free of badges', () => {
  const files = [['landcruiser', 2e6], ['landcruiser_hi', 4e6], ['grass_tuft', 2e6], ['grass_tuft_hi', 4e6], ['grass_patch', 2e6], ['grass_patch_hi', 4e6], ['stones_grass', 1e6], ['stones_grass_hi', 2e6]];
  for (const [n, max] of files) {
    const size = statSync(new URL(`../assets/world/props/${n}.glb`, import.meta.url)).size;
    assert.ok(size > 1e4 && size < max, `${n}.glb is ${(size / 1e6).toFixed(2)} MB`);
    assert.ok(glbJson(n).extensionsUsed?.includes('EXT_meshopt_compression'), `${n} is meshopt-compressed`);
  }
  for (const n of ['landcruiser', 'landcruiser_hi']) {
    const names = JSON.stringify([glbJson(n).nodes, glbJson(n).meshes, glbJson(n).materials]);
    assert.doesNotMatch(names, /toyota|logo|badge|number|plate|text_|Text_LC/i, `${n}: no badge, lettering or plate parts`);
  }
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  for (const who of ['DR1KING100K', 'Asia Matusik', 'mfhscoobydoo', 'grewe.juergen']) {
    assert.ok(html.includes(who), `${who} credited on the site`);
    assert.ok(readme.includes(who), `${who} credited in the README`);
  }
  assert.match(readme, /CC BY 4\.0/);
});

test('the Land Cruiser is parked out of the garage view, and the web export leaves the old code-built one out', () => {
  const props = readFileSync(new URL('../js/parked.js', import.meta.url), 'utf8');
  assert.match(props, /name: 'landcruiser', at: \[0\.5, 21\.5\], heading: -57/);
  assert.match(props, /name: 'hilux'/, 'the pickup still parks beside it');
  assert.match(readFileSync(new URL('../blender/export_web.py', import.meta.url), 'utf8'), /tree\(bpy\.data\.objects\['Land Cruiser'\]\)/);
});

test('the grass placements are on the farm, clear of the coop, and not too many', async () => {
  const data = JSON.parse(readFileSync(new URL('../assets/world/scatter.json', import.meta.url), 'utf8'));
  const all = [...data.tuft, ...data.patch];
  assert.ok(data.tuft.length > 20 && data.patch.length > 20 && all.length < 4000, `${data.tuft.length} tufts, ${data.patch.length} patches`);
  for (const [x, y, z, yaw, s] of all) {
    assert.ok(Math.hypot(x, y - 6) < 61 && Number.isFinite(z) && Number.isFinite(yaw) && s > 0.2 && s < 1.5);
    assert.ok(Math.hypot(x + 3.5, y + 11) >= 5, 'clear of the coop');
  }
  // stones in grass at the dam's edge: a few, and none on a parked vehicle (with room to walk round it)
  assert.ok(data.stones?.length >= 8 && data.stones.length <= 60, `${data.stones?.length} stone clumps`);
  const { PARKED } = await import('../js/parked.js');
  for (const [x, y, z, yaw, s] of [...all, ...data.stones]) {
    assert.ok(Number.isFinite(z) && Number.isFinite(yaw) && s > 0.2 && s < 1.5);
    for (const p of PARKED) {
      const a = p.heading * Math.PI / 180, dx = x - p.at[0], dy = y - p.at[1];
      const u = dx * Math.cos(a) + dy * Math.sin(a), v = -dx * Math.sin(a) + dy * Math.cos(a);
      assert.ok(Math.abs(u) > p.box[0] + 0.5 || Math.abs(v) > p.box[1] + 0.5, `[${x}, ${y}] is under the ${p.name}`);
    }
  }
  const src = readFileSync(new URL('../js/scatter3d.js', import.meta.url), 'utf8');
  assert.match(src, /get\('stones_grass'\), get\('stones_grass_hi'\)/);
  assert.match(src, /InstancedMesh/); assert.match(src, /THREE\.LOD/);
  assert.match(readFileSync(new URL('../js/world3d.js', import.meta.url), 'utf8'), /createScatter\(/);
});

test('desk electronics: the cleaned kit is small, credited, and kept off the logos', () => {
  const kit = new URL('../blender/models/electronics_kit.glb', import.meta.url);
  assert.ok(statSync(kit).size < 4e6, 'electronics_kit.glb under 4 MB');
  const py = readFileSync(new URL('../blender/make_electronics_kit.py', import.meta.url), 'utf8');
  assert.ok(!/'arduino'/.test(py.split('KEEP = {')[1].split('}')[0]), 'the Arduino (real mark) is not kept');
  assert.match(py, /Metallic texts/, 'the ESP32 shield lettering is dropped');
  assert.match(readFileSync(new URL('../README.md', import.meta.url), 'utf8'), /Electronics Components.*Aficionado/);
  assert.match(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /desk electronics by Aficionado/);
});

test('desk electronics sit on the bench mat, clear of each other', () => {
  const py = readFileSync(new URL('../blender/electronics.py', import.meta.url), 'utf8');
  const row = [...py.split('BENCH_ROW = [')[1].split('\n]')[0].matchAll(/\('(\w+)', ([\d.]+), ([\d.]+), (-?\d+)\)/g)].map((m) => [m[1], +m[2], +m[3]]);
  assert.equal(row.length, 10);
  for (const [n, x, y] of row) assert.ok(x > 0.66 && x < 1.84 && y > 1.36 && y < 1.85, `${n} on the mat`);
  for (let i = 0; i < row.length; i++) for (let j = i + 1; j < row.length; j++) {
    const d = Math.hypot(row[i][1] - row[j][1], row[i][2] - row[j][2]);
    assert.ok(d > 0.05, `${row[i][0]} and ${row[j][0]} too close (${d.toFixed(3)} m)`);
  }
});

test('the Land Cruiser draws its full model only from 10 m', async () => {
  const { PARKED } = await import('../js/parked.js');
  assert.ok(PARKED.find((p) => p.name === 'landcruiser').near <= 10);
});

test('the dogs are rigged 3D models in the 360 view and in Walk/Fly, not sprites', () => {
  for (const n of ['pug', 'retriever']) {
    const f = new URL(`../assets/world/props/${n}_rig.glb`, import.meta.url);
    assert.ok(statSync(f).size < 4e6, `${n}_rig.glb under 4 MB`);
    const buf = readFileSync(f), json = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString());
    assert.ok(json.skins?.[0]?.joints?.length >= 15, `${n} has its skeleton`);
    assert.ok(json.extensionsUsed?.includes('EXT_meshopt_compression'), `${n} compressed`);
  }
  const dogs = readFileSync(new URL('../js/dogs.js', import.meta.url), 'utf8');
  assert.match(dogs, /_rig\.glb/); assert.match(dogs, /rigDog/); assert.doesNotMatch(dogs, /dogs\.json/);
  assert.match(readFileSync(new URL('../js/props3d.js', import.meta.url), 'utf8'), /get\('pug_rig'\), get\('retriever_rig'\)/);
  assert.match(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /data-dog="0"[^>]*>Retriever<\/button><button data-dog="1"[^>]*>Pug<\/button><\/div>/);
  const rig = readFileSync(new URL('../js/dog3d.js', import.meta.url), 'utf8');
  for (const b of ['hips', 'neck', 'head', 'tail', 'thigh.L', 'arm.R', 'forearm.L', 'shin.R']) assert.ok(rig.includes(`'${b}'`), b);
});

test('driveway lights: the same post in the 360 render and Walk/Fly, switched with the yard lights', () => {
  const py = readFileSync(new URL('../blender/driveway.py', import.meta.url), 'utf8');
  const js = readFileSync(new URL('../js/world3d.js', import.meta.url), 'utf8');
  const [, px, py_] = py.match(/POST = \(([-\d.]+), ([-\d.]+)\)/);
  const [, jx, jy] = js.match(/post: \[([-\d.]+), ([-\d.]+), [-\d.]+\]/);
  assert.deepEqual([+jx, +jy], [+px, +py_], 'the lamp post is in the same place');
  assert.match(py, /'Yard light bollard/); assert.match(py, /'Yard light post'/); assert.match(py, /'Yard lamp glow'/);
  assert.match(readFileSync(new URL('../blender/timeofday.py', import.meta.url), 'utf8'), /startswith\('Yard lamp glow'\)/);
  assert.match(js, /g\.kind === 'yard' \? L\.yard/, 'the lamp glass glows only with the yard lights in Walk/Fly');
  assert.match(readFileSync(new URL('../blender/build_scene.py', import.meta.url), 'utf8'), /D\.driveway_lights\(\)/);
});
