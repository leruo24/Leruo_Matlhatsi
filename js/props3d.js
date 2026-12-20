// Models in the walk and superhero views, loaded after the farm so the farm shows first:
//   a pug and a golden retriever by the front of the office, rigged (js/dog3d.js): they breathe, wag, and turn and
//   look at you when you come near,
//   four hens around the coop (they walk, stop and peck, using the hen's own skeleton),
//   a Land Cruiser pickup and a second pickup parked side by side, a single-seater and a fastback in the garage,
//   and a drone that circles the yard.
// Each model comes in two versions: a light one that loads first and is used from a distance, and the full one
// (barely or not at all simplified, 2048 px textures) that replaces it close up.
// Each model is by its own creator, used with permission, with name badges and sponsor logos removed
// (credits in README.md). Positions are in Blender's ground plane (x, y; three.js x, -z), like the walk map.
import * as THREE from 'three';

const URL = 'assets/world/props/';
const toThree = (x, y, z, out = new THREE.Vector3()) => out.set(x, z, -y);
const DEG = Math.PI / 180;
/** three.js yaw that turns a model's local front (fx, fz) to face Blender direction `a` (radians, from +x toward +y) */
const yawFor = (front, a) => Math.atan2(Math.cos(a), -Math.sin(a)) - Math.atan2(front[0], front[1]);
import { PARKED, FRONT_Z } from './parked.js';
import { rigDog } from './dog3d.js';

const DOGS = [
  { name: 'pug', at: [1.7, 6.4], heading: -110, box: [0.32, 0.14], near: 14 },
  { name: 'retriever', at: [-1.3, 6.9], heading: -70, box: [0.6, 0.2], near: 14 },
];
const COOP = [-3.5, -11.0];
const HENS = 4;
const DRONE = { centre: [-4.0, 9.8], radius: [5.0, 2.6], height: 6.0, period: 26 };   // over the open gravel, clear of the trees

export function createProps({ scene, loader, nav, renderer }) {
  const group = new THREE.Group(); group.name = 'Props'; scene.add(group);
  const dogs = [], hens = [], drone = { obj: null, props: [], t: 0, prev: new THREE.Vector3() };
  let ready = false;

  const shadows = (o, receive = false) => o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = receive; m.frustumCulled = !m.isSkinnedMesh; } });
  /** stand a model on the ground (centred over its origin, its lowest point at 0), as the far level of an LOD;
   *  the full model is added as the near level when it arrives */
  const lods = {};
  function grounded(name, obj) {
    const b = new THREE.Box3().setFromObject(obj, true), c = b.getCenter(new THREE.Vector3());
    const inner = new THREE.Group(), lod = new THREE.LOD();
    lod.position.set(-c.x, -b.min.y, -c.z); lod.addLevel(obj, 0); inner.add(lod);
    lods[name] = lod;
    return inner;
  }
  /** ground height (m): from the walk map where it has one, otherwise straight down onto the farm's ground (the
   *  map ends at y = 17, halfway along the Land Cruiser, and keeps no height under things baked in as obstacles) */
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
  function ground(x, y) {
    if (nav?.height) {
      const [i, j] = nav.cellOf(x, y);
      if (i >= 0 && j >= 0 && i < nav.w && j < nav.h && nav.height[j * nav.w + i] !== 255) return nav.groundAt(x, y);
    }
    const terrain = scene.getObjectByName('Ground');
    if (!terrain) return nav?.groundAt?.(x, y) ?? 0;
    terrain.updateWorldMatrix(true, true);
    ray.set(toThree(x, y, 500), down);
    const hit = ray.intersectObject(terrain, true)[0];
    return hit ? hit.point.y : 0;
  }
  /** sit a vehicle on the terrain: height from its four corners, and pitch and roll to match the slope */
  function settle(holder, x, y, a, halfL, halfW) {
    const fx = Math.cos(a), fy = Math.sin(a), sx = -fy, sy = fx;
    const h = (u, v) => ground(x + fx * u + sx * v, y + fy * u + sy * v);
    const fl = h(halfL, halfW), fr = h(halfL, -halfW), rl = h(-halfL, halfW), rr = h(-halfL, -halfW);
    const z = (fl + fr + rl + rr) / 4;
    holder.position.copy(toThree(x, y, z));
    const pitch = Math.atan2(((fl + fr) - (rl + rr)) / 2, 2 * halfL), roll = Math.atan2(((fl + rl) - (fr + rr)) / 2, 2 * halfW);
    return { pitch, roll };
  }

  async function load() {
    const get = (n) => loader.loadAsync(URL + n + '.glb');
    const [landcruiser, hilux, f1, mustang, pug, retriever, dr, ...henScenes] = await Promise.all([
      get('landcruiser'), get('hilux'), get('f1'), get('mustang'), get('pug_rig'), get('retriever_rig'), get('drone'), ...Array.from({ length: HENS }, () => get('hen')),
    ]);
    const models = { landcruiser, hilux, f1, mustang, pug, retriever };

    for (const p of PARKED) {
      // holder: place and heading; tilt: the slope under the wheels; then the model itself
      shadows(models[p.name].scene, true); const inner = grounded(p.name, models[p.name].scene);
      const holder = new THREE.Group(), tilt = new THREE.Group();
      tilt.add(inner); holder.add(tilt); group.add(holder);
      const a = p.heading * DEG;
      const { pitch, roll } = p.z != null ? (holder.position.copy(toThree(p.at[0], p.at[1], p.z)), { pitch: 0, roll: 0 })
        : settle(holder, p.at[0], p.at[1], a, p.box[0], p.box[1]);
      holder.rotation.y = yawFor(p.front, a);
      // nose up for a rising slope, the left side up when the ground falls to the right
      if (p.front === FRONT_Z) { tilt.rotation.x = -pitch; tilt.rotation.z = roll; }   // front +Z, left +X
      else { tilt.rotation.z = -pitch; tilt.rotation.x = -roll; }                       // front -X, left +Z
      nav?.block?.(p.at[0], p.at[1], a, p.box[0] + 0.2, p.box[1] + 0.2);
    }

    for (const d of DOGS) {
      shadows(models[d.name].scene); const inner = grounded(d.name, models[d.name].scene);
      const holder = new THREE.Group(); holder.add(inner); group.add(holder);
      holder.position.copy(toThree(d.at[0], d.at[1], ground(d.at[0], d.at[1])));
      const rest = yawFor(FRONT_Z, d.heading * DEG);
      holder.rotation.y = rest;
      // the dogs are the rigged models (as in the 360 view, js/dog3d.js), full detail at every distance, so they can move
      dogs.push({ holder, inner, rest, yaw: rest, x: d.at[0], y: d.at[1], phase: Math.random() * 6, rig: rigDog(d.name, models[d.name].scene), look: 0, wag: 0.4 });
      nav?.block?.(d.at[0], d.at[1], d.heading * DEG, d.box[0] + 0.15, d.box[1] + 0.15);
    }

    henScenes.forEach((g, i) => {
      const obj = g.scene; shadows(obj);
      const holder = new THREE.Group(); holder.add(obj); group.add(holder);
      holder.scale.setScalar(1.3);   // the model is a small bantam; most hens stand about 40 cm
      obj.updateMatrixWorld(true);
      // each bone's sideways (pitch) axis in its own space: the hen faces +Z, so its side is +X
      const bones = {}; const rootQ = obj.getWorldQuaternion(new THREE.Quaternion()).invert();
      obj.traverse((b) => {
        if (!b.isBone) return;
        const q = rootQ.clone().multiply(b.getWorldQuaternion(new THREE.Quaternion()));
        bones[b.name] = { bone: b, rest: b.quaternion.clone(), axis: new THREE.Vector3(1, 0, 0).applyQuaternion(q.invert()).normalize() };
      });
      const a = (i / HENS) * Math.PI * 2 + 0.4;
      const h = { holder, bones, x: COOP[0] + Math.cos(a) * 2.4, y: COOP[1] + Math.sin(a) * 2.4, heading: a + Math.PI / 2,
        target: null, wait: Math.random() * 3, peck: 0, step: Math.random() * 6, speed: 0 };
      if (!nav?.isFree(h.x, h.y)) { const f = nav?.nearestFree(h.x, h.y, 20); if (f) [h.x, h.y] = f; }
      hens.push(h);
    });

    drone.obj = dr.scene; shadows(drone.obj);
    drone.obj.traverse((o) => { if (/prop/i.test(o.name)) drone.props.push(o); });
    group.add(drone.obj);

    const upload = (root) => root.traverse((o) => { if (o.isMesh) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) if (o.material[k]) renderer?.initTexture?.(o.material[k]); });
    upload(group);
    ready = true; shownDone();
    // then the full models, one by one, as the near level of each LOD
    for (const p of PARKED) {
      try {
        const hi = (await get(p.name + '_hi')).scene; shadows(hi, PARKED.includes(p)); upload(hi);
        const lod = lods[p.name]; lod.levels[0].distance = p.near; lod.addLevel(hi, 0);
      } catch (e) { console.warn('full model not loaded:', p.name, e); }
    }
  }

  /* ---- per frame ---- */
  const _q = new THREE.Quaternion(), _v = new THREE.Vector3();
  function pose(b, angle) { if (b) b.bone.quaternion.copy(b.rest).multiply(_q.setFromAxisAngle(b.axis, angle)); }
  function newTarget(h) {
    for (let k = 0; k < 12; k++) {
      const a = Math.random() * Math.PI * 2, r = 1.4 + Math.random() * 2.2;
      const x = COOP[0] + Math.cos(a) * r, y = COOP[1] + Math.sin(a) * r;
      if (!nav || nav.isFree(x, y)) return [x, y];
    }
    return null;
  }
  function updateHen(h, dt) {
    const B = h.bones;
    if (h.wait > 0) {
      h.wait -= dt; h.speed = Math.max(0, h.speed - dt * 2);
      // peck: a quick dip of the neck and head, two or three times, then look about
      h.peck += dt;
      const p = h.peck % 0.9, dip = p < 0.12 ? p / 0.12 : p < 0.2 ? 1 : p < 0.42 ? 1 - (p - 0.2) / 0.22 : 0;
      pose(B.Bip01_Neck, 0.75 * dip); pose(B.Bip01_Head, 0.35 * dip);
      if (h.wait <= 0) { h.target = newTarget(h); h.peck = 0; }
    } else if (h.target) {
      const dx = h.target[0] - h.x, dy = h.target[1] - h.y, d = Math.hypot(dx, dy);
      const want = Math.atan2(dy, dx);
      let turn = want - h.heading; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      h.heading += THREE.MathUtils.clamp(turn, -3 * dt, 3 * dt);
      h.speed = Math.min(0.32, h.speed + dt * 1.2) * (Math.abs(turn) > 1.2 ? 0.4 : 1);
      const nx = h.x + Math.cos(h.heading) * h.speed * dt, ny = h.y + Math.sin(h.heading) * h.speed * dt;
      if (!nav || nav.isFree(nx, ny)) { h.x = nx; h.y = ny; } else h.target = newTarget(h);
      if (d < 0.15) { h.target = null; h.wait = 1.5 + Math.random() * 3.5; }
      pose(B.Bip01_Neck, 0.08 * Math.sin(h.step * 2)); pose(B.Bip01_Head, -0.08 * Math.sin(h.step * 2));
    } else { h.wait = 0.5 + Math.random(); }
    // legs: a quick step cycle, faster with speed; the body bobs with each step
    h.step += dt * (4 + h.speed * 24);
    const s = Math.sin(h.step) * Math.min(1, h.speed / 0.2);
    pose(B.Bip01_L_Thigh, 0.65 * s); pose(B.Bip01_R_Thigh, -0.65 * s);
    pose(B.Bip01_L_Calf, -0.45 * Math.max(0, s)); pose(B.Bip01_R_Calf, -0.45 * Math.max(0, -s));
    const bob = Math.abs(Math.cos(h.step)) * 0.012 * Math.min(1, h.speed / 0.2);
    h.holder.position.copy(toThree(h.x, h.y, ground(h.x, h.y) + bob));
    h.holder.rotation.y = yawFor(FRONT_Z, h.heading);
  }
  function updateDog(d, dt, viewer) {
    // stand, breathe, wag, and when you're close turn (a little) toward you and look at you
    d.phase += dt;
    let goal = d.rest, near = false, toYou = 0;
    if (viewer) {
      const dx = viewer.x - d.x, dy = viewer.y - d.y, dist = Math.hypot(dx, dy);
      if (dist < 6 && dist > 0.4) {
        near = true;
        const look = yawFor(FRONT_Z, Math.atan2(dy, dx));
        let off = Math.atan2(Math.sin(look - d.rest), Math.cos(look - d.rest));
        goal = d.rest + THREE.MathUtils.clamp(off, -0.7, 0.7);
        toYou = Math.atan2(Math.sin(look - d.yaw), Math.cos(look - d.yaw));   // what the head still has to turn
      }
    }
    let diff = Math.atan2(Math.sin(goal - d.yaw), Math.cos(goal - d.yaw));
    d.yaw += diff * (1 - Math.exp(-2.5 * dt));
    d.holder.rotation.y = d.yaw;
    const wantLook = near ? toYou : Math.sin(d.phase * 0.31) * 0.45;
    d.look += (THREE.MathUtils.clamp(wantLook, -1.1, 1.1) - d.look) * Math.min(1, dt * 3);
    d.wag += ((near ? 1 : 0.45) - d.wag) * Math.min(1, dt * 2);
    d.rig?.pose({ gait: 0, t: d.phase, look: d.look, wag: d.wag });
  }
  function updateDrone(dt) {
    const o = drone.obj; if (!o) return;
    drone.t += dt;
    const w = (Math.PI * 2) / DRONE.period, t = drone.t * w;
    // a slow figure of eight over the yard, rising and dipping a little
    const x = DRONE.centre[0] + Math.sin(t) * DRONE.radius[0], y = DRONE.centre[1] + Math.sin(2 * t) * DRONE.radius[1];
    const z = ground(x, y) + DRONE.height + Math.sin(t * 3) * 0.25;
    toThree(x, y, z, _v);
    const vel = _v.clone().sub(drone.prev); drone.prev.copy(_v);
    o.position.copy(_v);
    if (vel.lengthSq() > 1e-8) {
      const yawT = Math.atan2(vel.x, vel.z);
      let dy = Math.atan2(Math.sin(yawT - o.rotation.y), Math.cos(yawT - o.rotation.y));
      o.rotation.order = 'YXZ'; o.rotation.y += dy * (1 - Math.exp(-3 * dt));
      o.rotation.x = THREE.MathUtils.lerp(o.rotation.x, Math.min(0.25, vel.length() / Math.max(dt, 1e-3) * 0.06), 1 - Math.exp(-4 * dt));
    }
    for (const p of drone.props) p.rotation.y += dt * 55;
  }
  function update(dt, viewer, still = false) {
    if (!ready) return;
    if (still) dt = 0;
    for (const h of hens) updateHen(h, dt);
    for (const d of dogs) updateDog(d, dt, viewer);
    updateDrone(dt);
  }

  let shownDone; const shown = new Promise((r) => { shownDone = r; });
  const loading = load().catch((e) => { console.warn('3D models could not load', e); }).finally(() => shownDone());
  return { group, update, loading, shown, get ready() { return ready; }, debug: { hens, dogs, drone } };
}
