import { blockParked } from './parked.js';
import * as THREE from 'three';
import { VERT, FRAG, spriteHeading, toThree, VIEW, NavGrid } from './dogs.js';

/**
 * Free-range hens around the coop behind the office (about 11 m out, in view of the back window). Like the cows they are
 * Blender sprite frames (blender/chicken_sprites.py): 8 headings x a walk cycle plus a pecking loop.
 * They peck about, then trot a metre or three to a new spot near the coop, on free ground from
 * nav.json (the same grid the dogs walk on), keeping clear of each other.
 */
const DIR = 'assets/workshop-3d/';
export const COOP = Object.freeze({ x: -3.5, y: -11.0, r: 3.6 });
const FLOCK = [[-1.5, -9.4, 'chicken-brown'], [-2.0, -13.2, 'chicken-white'], [-5.6, -9.6, 'chicken-brown'],
  [-1.0, -11.6, 'chicken-black'], [-5.8, -12.8, 'chicken-white'], [-3.4, -8.5, 'chicken-brown']];

export function createChickens({ scene, camera, renderer = null, onChange = () => {} }) {
  const group = new THREE.Group(); scene.add(group);
  const state = { ready: false, hens: [], nav: null, tint: new THREE.Color(1, 1, 1) };
  const rand = (a, b) => a + Math.random() * (b - a);
  Promise.all([fetch(DIR + 'chickens.json').then((r) => r.json()), fetch(DIR + 'nav.json').then((r) => r.json())]).then(([meta, nav]) => {
    state.nav = new NavGrid(nav, 0.12);
    blockParked(state.nav, 0.3);
    const loader = new THREE.TextureLoader(), tex = {};
    let pending = 0;
    for (const [name, m] of Object.entries(meta)) {
      pending++;
      const t = loader.load(DIR + m.file, () => {
        const fin = () => { renderer?.initTexture?.(t); if (--pending === 0) { state.ready = true; renderer?.compileAsync?.(group, camera)?.catch(() => {}); onChange(); } };
        if (t.image?.decode) t.image.decode().then(fin, fin); else fin();
      });
      t.colorSpace = THREE.NoColorSpace;
      tex[name] = t;
    }
    for (const [x, y, coat] of FLOCK) {
      const m = meta[coat]; if (!m) continue;
      const mat = new THREE.ShaderMaterial({ uniforms: { tAtlas: { value: tex[coat] }, uCell: { value: new THREE.Vector4(0, 0, 1, 1) }, uCellNext: { value: new THREE.Vector4(0, 0, 1, 1) }, uBlend: { value: 0 }, uDepth: { value: 0.5 }, uTint: { value: 0.95 } },
        vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(m.size, m.size), mat); mesh.visible = false; group.add(mesh);
      state.hens.push({ m, mesh, x, y, heading: rand(0, Math.PI * 2), phase: Math.random(), idle: Math.random(), mode: 'peck', timer: rand(1, 6), tx: x, ty: y, moved: 0 });
    }
  }).catch((e) => console.warn('Chickens unavailable', e));

  const _v = new THREE.Vector3();
  const okSpot = (h, x, y) => Math.hypot(x - COOP.x, y - COOP.y) < COOP.r && x > -12.6 && state.nav.clear(h.x, h.y, x, y)
    && !state.hens.some((o) => o !== h && Math.hypot(o.x - x, o.y - y) < 0.5);
  function think(h, dt) {
    if (h.mode === 'peck') {
      h.timer -= dt;
      if (h.timer <= 0) {
        for (let k = 0; k < 16; k++) {
          const a = rand(0, Math.PI * 2), r = rand(0.8, 3);
          const tx = h.x + Math.cos(a) * r, ty = h.y + Math.sin(a) * r;
          if (okSpot(h, tx, ty)) { h.tx = tx; h.ty = ty; h.mode = 'walk'; break; }
        }
        if (h.mode !== 'walk') h.timer = rand(1, 3);
      }
      return 0;
    }
    const dx = h.tx - h.x, dy = h.ty - h.y, dist = Math.hypot(dx, dy);
    const want = Math.atan2(dy, dx), dh = Math.atan2(Math.sin(want - h.heading), Math.cos(want - h.heading));
    h.heading += Math.sign(dh) * Math.min(Math.abs(dh), 5 * dt);
    const step = Math.min(dist, h.m.speed * dt * Math.max(0.2, Math.cos(dh)));
    h.x += Math.cos(h.heading) * step; h.y += Math.sin(h.heading) * step;
    if (dist - step < 0.03) { h.mode = 'peck'; h.timer = rand(2, 9); }
    return step;
  }
  function draw(h, dt, reduced) {
    const { m, mesh } = h, walking = h.moved > 0.0005;
    if (walking) h.phase = (h.phase + h.moved / (m.stride / 0.65)) % 1;
    else h.idle = (h.idle + dt * (reduced ? 0 : 0.5)) % 1;
    const row = spriteHeading(h.x - VIEW.x, h.y - VIEW.y, h.heading, m.headings);
    const du = 1 / m.cols, dv = 1 / m.rows, ry = 1 - (row + 1) * dv, u = mesh.material.uniforms;
    if (walking) {
      const f = (h.phase * m.walk) % m.walk, c0 = Math.floor(f) % m.walk, c1 = (c0 + 1) % m.walk;
      u.uCell.value.set(c0 * du, ry, du, dv); u.uCellNext.value.set(c1 * du, ry, du, dv);
      u.uBlend.value = reduced ? 0 : f - Math.floor(f);
    } else {
      const f = (h.idle * m.idle) % m.idle, i0 = Math.floor(f) % m.idle, i1 = (i0 + 1) % m.idle;
      u.uCell.value.set((m.walk + i0) * du, ry, du, dv); u.uCellNext.value.set((m.walk + i1) * du, ry, du, dv);
      u.uBlend.value = reduced ? 0 : f - Math.floor(f);
    }
    const gz = state.nav.groundAt(h.x, h.y);
    toThree(h.x, h.y, gz, mesh.position); mesh.lookAt(VIEW.target); mesh.translateY((m.groundY - 0.5) * m.size);
    const ox = h.x - VIEW.x, oy = h.y - VIEW.y, len = Math.hypot(ox, oy) || 1;
    toThree(h.x - ox / len * 0.3, h.y - oy / len * 0.3, gz + 0.2, _v); _v.y += VIEW.lift; _v.project(camera);
    mesh.material.uniforms.uDepth.value = Math.min(1, Math.max(0, _v.z * 0.5 + 0.5));
    mesh.material.uniforms.uTint.value = state.k;
    mesh.visible = true;
  }
  state.k = 0.95;
  return {
    group, state,
    get ready() { return state.ready; },
    /** brightness for the time of day (the sprites are lit for daylight) */
    setLight(k) { state.k = k; },
    update(dt, reduced, depthReady) {
      if (!state.ready) return false;
      const step = Math.min(dt, 0.1);
      for (const h of state.hens) { h.moved = reduced ? 0 : think(h, step); draw(h, step, reduced); }
      group.visible = depthReady;
      return true;
    },
  };
}
