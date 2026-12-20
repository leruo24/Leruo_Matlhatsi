// Wild grass along the farm's edges in the walk and superhero views: seed-head tufts and patches of grass cards
// along the fence lines, round the dam and where the yard's gravel meets the grass, and clumps of stones in grass
// at the dam's edge. The places were baked once
// from the farm model (assets/world/scatter.json: on the grass only, off the gravel, paths, fields and water,
// clear of the coop and of everything the walk map keeps you away from).
// Drawn as instanced meshes in 12 m squares. Each square is an LOD: the full models close up, the light ones
// further out, nothing past 55 m. Over the last few metres the grass shrinks away instead of popping, and it sways
// a little in the wind; both are worked out per camera in the vertex shader, so the drone's camera gets the same.
// Models: "Grass" by Asia Matusik, "Realtime Grass" by mfhscoobydoo and "Stones And Grass" by grewe.juergen,
// CC BY 4.0 (credits in README.md). The stones don't sway.
import * as THREE from 'three';
import { PARKED } from './parked.js';

const URL = 'assets/world/';
const CHUNK = 12, NEAR = 18, FAR = 55, FADE = 12;
// the stones are heavier (14,200 triangles close up, 6,200 further out), so they switch and stop sooner
const STONE_NEAR = 9, STONE_FAR = 40;
const toThree = (x, y, z, out = new THREE.Vector3()) => out.set(x, z, -y);

export function createScatter({ scene, loader, after }) {
  const group = new THREE.Group(); group.name = 'Scatter'; scene.add(group);
  const wind = { value: 0 };
  let ready = false;

  const mats = new Map();
  /** the model's own material, double-sided with a hard alpha edge, plus the distance shrink and the wind */
  function fieldMaterial(src) {
    if (mats.has(src)) return mats.get(src);
    const m = src.clone(), still = src.name === 'Stones';
    m.side = THREE.DoubleSide; m.transparent = false; m.alphaTest = Math.max(m.alphaTest || 0, 0.4);
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uWind = wind;
      sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec3 iw = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float sway = ${still ? '0.0; //' : ''} sin(uWind * 1.7 + iw.x * 0.35 + iw.z * 0.27) * 0.045 + sin(uWind * 2.9 + iw.z * 0.6) * 0.02;
  transformed.xz += sway * max(transformed.y, 0.0);
  transformed *= 1.0 - smoothstep(${still ? (STONE_FAR - 8).toFixed(1) : (FAR - FADE).toFixed(1)}, ${(still ? STONE_FAR : FAR).toFixed(1)}, distance(iw, cameraPosition));
#endif`);
    };
    m.customProgramCacheKey = () => (still ? 'scatter-still' : 'scatter');
    mats.set(src, m);
    return m;
  }

  /** one instanced mesh per part of the model, for the given placements, relative to the square's centre */
  function instanced(model, items, centre) {
    const out = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    model.updateMatrixWorld(true);
    model.traverse((part) => {
      if (!part.isMesh) return;
      const im = new THREE.InstancedMesh(part.geometry, fieldMaterial(part.material), items.length);
      items.forEach(([x, y, z, yaw, k], i) => {
        toThree(x, y, z, p).sub(centre); q.setFromAxisAngle(up, yaw); s.setScalar(k);
        m.compose(p, q, s).multiply(part.matrixWorld); im.setMatrixAt(i, m);
      });
      im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
      im.castShadow = false; im.receiveShadow = true;
      out.add(im);
    });
    return out;
  }

  async function load() {
    await after?.catch?.(() => {});
    const get = (n) => loader.loadAsync(URL + 'props/' + n + '.glb').then((g) => g.scene);
    const [data, tuft, tuftHi, patch, patchHi, stones, stonesHi] = await Promise.all([
      fetch(URL + 'scatter.json').then((r) => r.json()), get('grass_tuft'), get('grass_tuft_hi'), get('grass_patch'), get('grass_patch_hi'),
      get('stones_grass'), get('stones_grass_hi'),
    ]);
    const models = { tuft: [tuft, tuftHi], patch: [patch, patchHi], stones: [stones, stonesHi] };
    const squares = new Map();
    // scatter.json was baked before the trucks were re-parked (December 2026): skip anything under a parked vehicle
    const clear = (it) => PARKED.every((p) => {
      const a = p.heading * Math.PI / 180, dx = it[0] - p.at[0], dy = it[1] - p.at[1];
      return Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) > p.box[0] + 0.6 || Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) > p.box[1] + 0.6;
    });
    for (const type of Object.keys(models)) for (const it of (data[type] ?? []).filter(clear)) {
      const key = Math.floor(it[0] / CHUNK) + ',' + Math.floor(it[1] / CHUNK);
      if (!squares.has(key)) squares.set(key, { tuft: [], patch: [], stones: [] });
      squares.get(key)[type].push(it);
    }
    for (const sq of squares.values()) {
      const all = [...sq.tuft, ...sq.patch, ...sq.stones], n = all.length;
      const centre = toThree(all.reduce((a, i) => a + i[0], 0) / n, all.reduce((a, i) => a + i[1], 0) / n, all.reduce((a, i) => a + i[2], 0) / n);
      for (const [types, near, far] of [[['tuft', 'patch'], NEAR, FAR], [['stones'], STONE_NEAR, STONE_FAR]]) {
        const hi = new THREE.Group(), lo = new THREE.Group();
        for (const type of types) if (sq[type].length) {
          lo.add(instanced(models[type][0], sq[type], centre)); hi.add(instanced(models[type][1], sq[type], centre));
        }
        if (!hi.children.length) continue;
        const lod = new THREE.LOD(); lod.position.copy(centre);
        lod.addLevel(hi, 0); lod.addLevel(lo, near); lod.addLevel(new THREE.Object3D(), far);
        group.add(lod);
      }
    }
    ready = true;
  }
  const loading = load().catch((e) => console.warn('grass not loaded:', e));

  function update(dt) { wind.value += dt; }
  return { group, update, loading, get ready() { return ready; } };
}
