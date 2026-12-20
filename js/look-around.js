import * as THREE from 'three';
import { createPanoView, homeView, PANO, PANO_DIR, PANO_V, TIMES, LIGHT, timeOfDay } from './pano-view.js';
import { createDogs, VIEW, EYE_H, NavGrid } from './dogs.js';
import { createCows } from './cows.js';
import { createChickens } from './chickens.js';
import { createIntro } from './vr-intro.js';
import { createRenderLoop } from './render-loop.js';
import { spring, FrameBudget } from './motion.js';
import { limitYaw, dragYaw, limitPitch, dragPitch, MAX_PITCH } from './yaw.js';
import { createWorld3D } from './world3d.js';
import { createRemote } from './fpv-remote.js';
import { speedOf } from './drone-flight.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#view'), status = $('#status'), screen = $('#screen'), device = $('#device');
const params = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const coarse = matchMedia('(pointer: coarse)').matches;
// dense screens (phones, high-DPI laptops): render at up to 2x
const maxRatio = Math.min(devicePixelRatio, 2);
// never below 1:1: dropping to 0.6 when the frame rate dipped is what made the room look smeared
const budget = new FrameBudget(maxRatio, maxRatio, Math.min(devicePixelRatio, 1));
let ratio = maxRatio, readout = '', paused = false;

// look state: yaw/pitch are offsets from the home view, which frames the scene like the main experience's photo
const yaw = { x: 0, v: 0 }, pitch = { x: 0, v: 0 };
let yawTarget = 0, pitchTarget = 0, drag = null, transition = null, zoom = null;
let renderer, scene, camera, pano, dogs, cows, chickens, world = null, wAnimals = null, home = { pitch: 0, yaw: 0, fov: 50 };
// barks only (the main experience's full soundscape is tuned to the photo): the same CC0 recordings,
// loaded on the first click, panned to where the dog is; silent while sound is muted
const sound = {
  ctx: null, buf: {},
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC();
    for (const n of ['bark1', 'bark2', 'bark3']) fetch(`assets/audio/${n}.mp3`).then((r) => r.arrayBuffer()).then((a) => this.ctx.decodeAudioData(a)).then((b) => { this.buf[n] = b; }).catch(() => {});
  },
  dog(i, x) {
    const b = this.buf[['bark1', 'bark2', 'bark3'][i]]; if (!this.ctx || !b || farmSound?.enabled === false) return;
    const s = this.ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = [1.0, 0.92, 1.12][i];
    const g = this.ctx.createGain(); g.gain.value = [0.5, 0.55, 0.45][i];
    const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-0.9, Math.min(0.9, (x - 835) / 920));
    s.connect(g).connect(p).connect(this.ctx.destination); s.start();
  },
};
canvas.addEventListener('pointerdown', () => sound.start(), { once: true });

const booting = () => document.documentElement.classList.contains('booting');
const loop = createRenderLoop(draw, { enabled: () => !document.hidden && !screen.open && !booting() });
addEventListener('boot:done', () => loop.wake());
// fail-safe: never stay paused if the loading screen's script did not run
setTimeout(() => { if (booting()) { document.documentElement.classList.remove('booting'); document.getElementById('boot')?.remove(); loop.wake(); } }, 12000);
const wake = () => loop.wake();
const animating = () => !!pano && !paused && !reduced.matches;

/* ---- performance readout (?perf): measured, not promised ---- */
const perf = params.has('perf') ? Object.assign(document.createElement('pre'), { id: 'perf' }) : null;
if (perf) document.body.append(perf);
const perfStats = { frames: 0, time: 0, worst: 0, samples: [] };
function reportPerf(elapsed) {
  if (!perf || !(elapsed > 0)) return;
  perfStats.frames++; perfStats.time += elapsed; perfStats.worst = Math.max(perfStats.worst, elapsed);
  perfStats.samples.push(elapsed * 1000); if (perfStats.samples.length > 600) perfStats.samples.shift();
  if (perfStats.time < 0.5) return;
  const s = [...perfStats.samples].sort((a, b) => a - b), p95 = s[Math.floor(s.length * 0.95)] || 0;
  const info = renderer.info;
  perf.textContent = `fps ${(perfStats.frames / perfStats.time).toFixed(1)} · frame ${(perfStats.time / perfStats.frames * 1000).toFixed(1)} ms · p95 ${p95.toFixed(1)} ms · worst ${(perfStats.worst * 1000).toFixed(0)} ms\n`
    + `draw calls ${info.render.calls} · triangles ${info.render.triangles.toLocaleString()} · textures ${info.memory.textures} · pixel ratio ${ratio.toFixed(2)} · ${innerWidth}×${innerHeight}`;
  window.__perf = { fps: perfStats.frames / perfStats.time, frameMs: perfStats.time / perfStats.frames * 1000, p95, calls: info.render.calls, triangles: info.render.triangles, ratio };
  perfStats.frames = 0; perfStats.time = 0; perfStats.worst = 0;
}

function resize() {
  if (!renderer) return;
  renderer.setSize(innerWidth, innerHeight);
  world?.resize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  home = homeView(camera.aspect);
  if (!zoom) camera.fov = home.fov;
  camera.updateProjectionMatrix(); wake();
}

// the drone only needs frames while it's on screen
const frustum = new THREE.Frustum(), _m = new THREE.Matrix4();
function droneInView() {
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  return frustum.containsPoint(pano.drone.position);
}

const _lookE = new THREE.Euler(0, 0, 0, 'YXZ'), _lookQ = new THREE.Quaternion();
function lookRotation(y, p) { return _lookQ.setFromEuler(_lookE.set(home.pitch + p, home.yaw + y, 0)); }

function draw(dt, elapsed) {
  if (reduced.matches) { yaw.x = yawTarget; yaw.v = 0; pitch.x = pitchTarget; pitch.v = 0; }
  else { spring(yaw, yawTarget, 10, dt); spring(pitch, pitchTarget, 10, dt); }
  if (renderer) {
    const next = budget.sample(elapsed);
    if (Math.abs(next - ratio) > .001) { ratio = next; renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight); }
    pano?.setQuality?.(budget.lowGpu);
    world?.setQuality?.(budget.lowGpu);
    if (fpv.full && world?.state.loaded) {
      // flying from the drone: the farm from its camera, full screen
      pano.update(animating() ? dt : 0, reduced.matches);
      hideOtherDrone(true); world.state.still = !animating(); world.animate(animating() ? dt : 0);
      world.renderView(droneCamera(innerWidth / innerHeight)); updateOsd();
      if (farmSound) { farmSound.drone.near = 0.45; farmSound.drone.x = 835; farmSound.drone.speed = 40; }
      reportPerf(elapsed); return true;
    }
    if (world?.active) {
      renderer.info.reset(); world.state.still = !animating(); world.update(dt);
      // the animals and screens follow you: watched from the walk/fly camera, not the 360 camera
      VIEW.x = world.state.pos.x; VIEW.y = world.state.pos.y; VIEW.target.copy(world.camera.position); VIEW.lift = EYE_H;
      const live = animating() ? dt : 0;
      pano?.updateScreens?.();
      wAnimals?.cows.update(live, reduced.matches, true);
      worldNearby(); world.render(); reportPerf(elapsed); return true;
    }
    if (VIEW.lift) { VIEW.x = VIEW.y = VIEW.lift = 0; VIEW.target.set(0, 0, 0); }
    if (transition) {
      transition.time += Math.min(elapsed, 0.25);   // real time, so a slow device still finishes on time
      const t = reduced.matches ? 1 : Math.min(1, transition.time / transition.duration), e = easeInOutQuart(t);
      camera.quaternion.slerpQuaternions(transition.q0, transition.q1, e);
      camera.fov = THREE.MathUtils.lerp(transition.f0, transition.f1, e); camera.updateProjectionMatrix();
      if (t === 1) { const done = transition.done; transition = null; done?.(); }
    } else camera.quaternion.copy(lookRotation(yaw.x, pitch.x));
    if (!transition && !drag && !zoom) { followDrone(); followDog(); }
    renderer.info.reset();
    pano.update(animating() ? dt : 0, reduced.matches);
    dogs.update(animating() ? dt : 0, reduced.matches, pano.depthReady);
    cows?.update(animating() ? dt : 0, reduced.matches, pano.depthReady);
    chickens?.update(animating() ? dt : 0, reduced.matches, pano.depthReady);
    if (farmSound) droneSound();
    placeDogCard();
    renderer.render(scene, camera);
    if (!rc.hidden && world?.state.loaded && fpvScreen.classList.contains('live')) drawDroneCamera(dt);
    drawBubbles();
    reportPerf(elapsed);
  } else canvas.style.backgroundPosition = `${50 - yaw.x / Math.PI * 50}% ${50 + pitch.x / MAX_PITCH * 50}%`;
  const nextReadout = `Turn ${Math.round(yaw.x * 180 / Math.PI)}° · Tilt ${Math.round(pitch.x * 180 / Math.PI)}°`;
  if (nextReadout !== readout) { $('#readout').textContent = nextReadout; readout = nextReadout; }
  const settling = !!transition || Math.abs(yaw.x - yawTarget) > .0001 || Math.abs(yaw.v) > .0001 || Math.abs(pitch.x - pitchTarget) > .0001 || Math.abs(pitch.v) > .0001;
  // the dogs are always doing something (walking, or standing with the tail going)
  return settling || !rc.hidden || (animating() && !!renderer && (dogs.ready || droneInView()));
}

// while you fly the drone, the view turns to keep it in sight
function followDrone() {
  if (rc.hidden || fpv.full || !pano.flight.manual) return;
  const p = pano.drone.position, len = p.length();
  const az = Math.atan2(-p.x, -p.z), el = Math.asin(p.y / len);
  const hfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
  const now = home.yaw + yaw.x, off = Math.atan2(Math.sin(az - now), Math.cos(az - now));
  if (Math.abs(off) > hfov * 0.3) yawTarget = limitYaw(yaw.x + off - Math.sign(off) * hfov * 0.25);
  const pnow = home.pitch + pitch.x, poff = el - pnow, vhalf = THREE.MathUtils.degToRad(camera.fov / 2);
  if (Math.abs(poff) > vhalf * 0.6) pitchTarget = limitPitch(pitch.x + poff - Math.sign(poff) * vhalf * 0.5);
}

// while you walk a dog, the view keeps it in sight the same way
function followDog() {
  const d = dogPanel.hidden ? null : dogs.controlled(); if (!d) return;
  const p = d.mesh.position, len = p.length();
  const az = Math.atan2(-p.x, -p.z), el = Math.asin(p.y / len) + 0.08;
  const hfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
  const now = home.yaw + yaw.x, off = Math.atan2(Math.sin(az - now), Math.cos(az - now));
  if (Math.abs(off) > hfov * 0.25) yawTarget = limitYaw(yaw.x + off - Math.sign(off) * hfov * 0.2);
  const pnow = home.pitch + pitch.x, poff = el - pnow, vhalf = THREE.MathUtils.degToRad(camera.fov / 2);
  if (Math.abs(poff) > vhalf * 0.5) pitchTarget = limitPitch(pitch.x + poff - Math.sign(poff) * vhalf * 0.4);
}

// "Woof!" over a dog that barks
const bubbles = new Map(), _b = new THREE.Vector3(), _liveBubbles = new Set();
function drawBubbles() {
  const list = dogs.bubbles();
  if (!list.length && !bubbles.size) return;
  _liveBubbles.clear();
  for (const b of list) {
    _liveBubbles.add(b.name);
    let el = bubbles.get(b.name);
    if (!el) { el = Object.assign(document.createElement('div'), { className: 'woof', textContent: 'Woof!' }); el.setAttribute('aria-hidden', 'true'); document.body.append(el); bubbles.set(b.name, el); }
    _b.copy(b.at); _b.y += b.size * 0.42; _b.project(camera);
    const vis = _b.z < 1 && Math.abs(_b.x) < 1.1 && Math.abs(_b.y) < 1.1;
    el.style.display = vis ? '' : 'none';
    el.style.transform = `translate(${(_b.x + 1) / 2 * innerWidth}px, ${(1 - _b.y) / 2 * innerHeight}px) translate(-50%, -100%)`;
    el.style.opacity = String(Math.min(1, b.life * 2));
  }
  for (const [name, el] of bubbles) if (!_liveBubbles.has(name)) { el.remove(); bubbles.delete(name); }
}

const turn = (v) => { if (transition || zoom) return; yawTarget = limitYaw(v); wake(); };
const tilt = (v) => { if (transition || zoom) return; pitchTarget = limitPitch(v); wake(); };
const centre = () => { if (transition || zoom) return; yawTarget = 0; pitchTarget = 0; wake(); };

// the drone's motor: loud only when it's in view and near the middle of the screen, panned to where it is
const _dv = new THREE.Vector3();
function droneSound() {
  _dv.copy(pano.drone.position).project(camera);
  const inView = _dv.z < 1 && Math.abs(_dv.x) < 1.2 && Math.abs(_dv.y) < 1.2;
  farmSound.drone.x = 835 + 835 * Math.max(-1, Math.min(1, _dv.x));   // the soundscape pans in the photo's pixel space
  farmSound.drone.near = inView ? Math.max(0, 1 - Math.hypot(_dv.x, _dv.y) / 1.4) : 0;
  farmSound.drone.speed = pano.flight?.manual ? 40 : 10;
}

/* ---- time of day: the render that matches your clock (sunrise, day, sunset, night) ---- */
// ?time=sunrise|day|sunset|night pins one; the chip at the top cycles through them, then back to auto
let timeMode = TIMES.includes(params.get('time')) ? params.get('time') : 'auto';
let farmSound = null;   // the intro's soundscape, which carries on as the farm's ambience
const TIME_LABEL = { sunrise: 'Sunrise', day: 'Afternoon', sunset: 'Sunset', night: 'Night' };
function currentTime() { return timeMode === 'auto' ? timeOfDay() : timeMode; }
const clockText = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
function chipText() {
  const t = currentTime();
  const chip = $('#time-chip');
  chip.querySelector('span').textContent = timeMode === 'auto' ? `${clockText()} · ${TIME_LABEL[t]}` : `${TIME_LABEL[t]} · preview`;
  chip.setAttribute('aria-label', `Time of day: ${TIME_LABEL[t]}${timeMode === 'auto' ? ', your time' : ', preview'}. Select to try another.`);
  chip.title = timeMode === 'auto' ? `Your time (${clockText()}): the farm shows ${TIME_LABEL[t].toLowerCase()}. Select to try another time of day.` : 'Select for the next time of day, then back to your time.';
}
function applyTime() {
  const t = currentTime();
  if (pano) { pano.setTime(t); dogs?.setTime(t); cows?.setLight(LIGHT[t].sprite); chickens?.setLight(LIGHT[t].sprite); }
  if (farmSound) farmSound.timeOfDay = t;
  if (world?.state.loaded) world.setTime(t); else if (world) world.state.time = t;
  if (wAnimals) wAnimals.cows.setLight(LIGHT[t].sprite);
  chipText();
  document.body.dataset.time = t; wake();
}
$('#time-chip').onclick = () => {
  const order = ['auto', ...TIMES];
  timeMode = order[(order.indexOf(timeMode) + 1) % order.length];
  applyTime(); say(timeMode === 'auto' ? `Back to your time: ${TIME_LABEL[currentTime()].toLowerCase()}.` : `${TIME_LABEL[timeMode]} on the farm.`);
};
setInterval(() => { if (timeMode === 'auto' && pano && pano.time !== timeOfDay()) applyTime(); else chipText(); }, 15000);

try {
  if (params.has('nowebgl')) throw new Error('WebGL disabled for testing');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: params.has('debug') });
  renderer.setPixelRatio(maxRatio);
  // the panorama is already display-ready (Blender's AgX view): no tone curve, no colour conversion
  renderer.toneMapping = THREE.NoToneMapping;
  // three reads every new shader's log by default, which makes the browser finish compiling each one before the next
  // starts (8 of the 8.4 s the drone's first camera frame took on a laptop GPU). Only check them when debugging.
  renderer.debug.checkShaderErrors = params.has('debug');
  renderer.info.autoReset = false;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(50, 1, .05, 200);
  const manager = new THREE.LoadingManager(() => { say(coarse ? 'Ready. Drag to look around.' : 'Ready · drag or use the arrow keys to look around. Home re-centres.'); wake(); });
  const loader = new THREE.TextureLoader(manager);
  pano = createPanoView({ scene, loader, renderer, camera, onChange: wake, time: currentTime() });
  dogs = createDogs({ scene, camera, renderer, onChange: wake, sound, time: currentTime(), canSee: (x, y, z) => pano.canSee(x, y, z) });
  // the cows and hens are far away: their sprite sheets wait until the room is sharp (or 6 s),
  // so the panorama and the dogs get the bandwidth first
  const farAnimals = () => {
    if (cows) return;
    cows = createCows({ scene, camera, renderer, onChange: wake });
    chickens = createChickens({ scene, camera, renderer, onChange: wake });
    const t = currentTime(); cows.setLight(LIGHT[t].sprite); chickens.setLight(LIGHT[t].sprite);
  };
  pano.whenSharp(farAnimals); setTimeout(farAnimals, 6000);
  applyTime();
  resize();
  for (const id of ['#drone-btn', '#pause', '#ball', '#dog-btn']) $(id).hidden = false;
  setInterval(wake, 30000);   // keeps the monitor's clock current while nothing moves
  if (params.has('debug')) window.__room = { THREE, pano, dogs, cows, chickens, renderer, scene, camera };
} catch (error) {
  console.warn('3D room unavailable', error);
  renderer?.dispose(); renderer = null; pano = null;
  canvas.style.background = `#111811 url(${PANO_DIR + currentTime() + '/' + PANO.low + PANO_V}) center / auto 160% repeat-x`;
  $('#time-chip').hidden = true;
  say('Still panorama fallback: image pan only. The live 360° view needs WebGL.', 0);
  wake();
}

/* ---- looking around ---- */
canvas.addEventListener('pointerdown', (e) => { if (transition || zoom || world?.state.mode) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: yawTarget, pitch: pitchTarget }; canvas.setPointerCapture(e.pointerId); canvas.focus(); });
canvas.addEventListener('pointermove', (e) => {
  if (world?.state.mode) return;
  if (drag?.id === e.pointerId) { turn(dragYaw(drag.yaw, e.clientX - drag.x, innerWidth)); tilt(dragPitch(drag.pitch, e.clientY - drag.y, innerHeight)); return; }
  if (!pano || transition || zoom || e.pointerType !== 'mouse') return;
  const hit = hitDevice(e);
  canvas.style.cursor = hit ? 'pointer' : '';
  const bench = !hit && onBench(e);
  if (bench) canvas.style.cursor = 'pointer';
  canvas.title = hit?.startsWith('dog:') ? 'Call or walk this dog' : hit === 'tablet' ? 'Open the tablet' : hit === 'laptop' ? 'Open the laptop' : hit ? 'Enter computer' : bench ? 'The ESP32 bench' : '';
});
const _ray = new THREE.Raycaster(), _ptr = new THREE.Vector2(), _cardV = new THREE.Vector3();
function rayAt(e) { _ptr.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); _ray.setFromCamera(_ptr, camera); return _ray; }
function hitDevice(e) {
  const ray = rayAt(e);
  const dog = dogs?.ready ? dogs.pick(ray) : -1;
  if (dog >= 0) return `dog:${dog}`;
  return ray.intersectObjects(pano.devices)[0]?.object.userData.device;
}
// a floor point under the pointer (Blender floor coordinates), for throwing the ball there
function floorAt(e) {
  const ray = rayAt(e).ray;
  if (ray.direction.y > -0.02) return null;
  const t = -1.6 / ray.direction.y, x = ray.direction.x * t, y = -ray.direction.z * t;
  return Math.hypot(x, y) < 14 ? [x, y] : null;
}
const DOG_NAMES = { golden: 'golden dog', retriever: 'retriever', terrier: 'terrier' };
const dogName = (i) => DOG_NAMES[dogs.names()[i]] || 'dog';
canvas.addEventListener('pointerup', (e) => {
  if (world?.state.mode) return;
  if (!drag || transition || zoom || !pano || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) return;
  const kind = hitDevice(e);
  if (kind?.startsWith('dog:')) { openDogCard(Number(kind.slice(4))); return; }
  closeDogCard();
  if (kind) openDevice(kind);
  else if (onBench(e)) openBenchCard();
});
// the ESP32 bench: select it for a note on what's being built there
const BENCH_DIR = new THREE.Vector3(1.25, 0.95 - 1.6, -1.62).normalize();   // Blender (1.25, 1.62, 0.95), relative to the eye
function onBench(e) {
  return rayAt(e).ray.direction.angleTo(BENCH_DIR) < 0.17;
}
function openBenchCard() {
  const c = $('#bench-card'); c.hidden = false; $('#bench-close').focus({ preventScroll: true });
}
$('#bench-close').onclick = () => { $('#bench-card').hidden = true; };
canvas.addEventListener('dblclick', (e) => { if (world?.state.mode) return; const p = floorAt(e); if (p && throwBall(p)) e.preventDefault(); });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(ev, () => { drag = null; });
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (!$('#bench-card').hidden) $('#bench-card').hidden = true; else if (!dogCard.hidden) closeDogCard(); else if (!dogPanel.hidden) closeDogPanel(); else if (!helpCard.hidden) toggleHelp(false); }
  if (world?.state.mode || !rc.hidden || !dogPanel.hidden || transition || screen.open || ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
  const k = { ArrowLeft: () => turn(yawTarget + .15), ArrowRight: () => turn(yawTarget - .15), ArrowUp: () => tilt(pitchTarget + .15), ArrowDown: () => tilt(pitchTarget - .15), Home: centre, b: () => throwBall(), B: () => throwBall() }[e.key];
  if (k) { e.preventDefault(); k(); }
});
$('#left').onclick = () => turn(yawTarget + Math.PI / 4);
$('#right').onclick = () => turn(yawTarget - Math.PI / 4);
$('#centre').onclick = centre;
$('#up').onclick = () => tilt(pitchTarget + Math.PI / 12);
$('#down').onclick = () => tilt(pitchTarget - Math.PI / 12);

/* ---- the PC: turn to face the screen and zoom in, then open it ---- */
// The camera turn takes 0.35 s for a nudge up to 0.9 s for a quarter turn or more (the zoom counts
// toward the distance too), so a small turn doesn't crawl and a big one doesn't snap.
const easeInOutQuart = (t) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);
function turnDuration(q0, q1, f0, f1) {
  const turn = q0.angleTo(q1) + Math.abs(THREE.MathUtils.degToRad(f1 - f0)) * 0.5;
  return 0.35 + 0.55 * Math.min(1, turn / (Math.PI / 2));
}
function rotateTo(q1, f1, done) {
  const q0 = camera.quaternion.clone();
  transition = { q0, q1: q1.clone(), f0: camera.fov, f1, time: 0, duration: turnDuration(q0, q1, camera.fov, f1), done }; wake();
}
// the monitor and the laptop open LeruOS; the old tablet opens its own Android-style home screen
const DEVICES = {
  pc: { title: 'Leruo’s PC', src: 'os/index.html?embedded=1&crt=0' },
  laptop: { title: 'Leruo’s laptop', src: 'os/index.html?embedded=1&crt=0' },
  tablet: { title: 'Leruo’s tablet', src: 'tablet/index.html' },
};
function openDevice(kind) {
  if (transition || screen.open) return;
  const dev = DEVICES[kind] || DEVICES.pc;
  closeDogCard(); closeDogPanel();
  const show = () => { device.title = dev.title; screen.dataset.kind = kind; $('#exit').textContent = kind === 'tablet' ? 'Close tablet' : 'Leave computer'; device.src = dev.src; screen.showModal(); loop.stop(); };
  if (!pano || !pano.focus[kind] || world?.state.mode) { show(); return; }
  // a camera looks down -Z: Matrix4.lookAt builds that orientation (Object3D.lookAt would face away)
  const f = pano.focus[kind], aim = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(f.position, f.point, camera.up));
  zoom = kind;
  rotateTo(aim, f.fov, show);
}
// on a phone the tablet is the way in; on a computer, the PC
// phones (touch or a narrow screen) get the tablet; desktops get the computer
const phone = coarse || matchMedia('(max-width: 650px)').matches;
const primary = phone ? 'tablet' : 'pc';
$('#pc .pc-label').textContent = phone ? 'Open tablet' : 'Enter computer';
$('#pc').onclick = () => openDevice(primary);
addEventListener('message', (e) => { if (e.data?.type === 'tablet' && e.data.action === 'exit' && screen.open) screen.close(); });

$('#exit').onclick = () => screen.close();
screen.addEventListener('close', () => {
  device.src = 'about:blank';
  if (!pano || world?.state.mode) { wake(); return; }
  rotateTo(lookRotation(yaw.x, pitch.x), home.fov, () => { zoom = null; });
});

/* ---- the dogs: fetch ---- */
function throwBall(target) {
  if (!dogs?.ready || transition || zoom) return false;
  try { sound.start(); } catch {}
  const ok = dogs.throwBall(target);
  say(ok ? 'Ball thrown. The first dog to reach it brings it back.' : 'Nowhere clear to throw it there.');
  wake(); return ok;
}
$('#ball').onclick = () => throwBall();

/* ---- scenery pause and the drone ---- */
$('#pause').onclick = () => { paused = !paused; $('#pause').setAttribute('aria-pressed', String(paused)); $('#pause .label').textContent = paused ? 'Resume' : 'Pause'; say(paused ? 'Paused. Select Resume to start the scenery again.' : 'Resumed.'); wake(); };
/* ---- the drone: its remote, the camera feed on the remote's screen, and flying from the drone ----
   The drone flies in real 3D (js/drone-flight.js). Its camera feed is the Walk/Fly farm (the same Blender
   scene as the 360 view) drawn from where the drone is, into the remote's screen; select the screen to fly
   from the drone full screen. */
const rc = $('#rc'), droneBtn = $('#drone-btn'), fpvScreen = $('#fpv-screen'), fpvWait = $('#fpv-wait'), hud = $('#fpv-hud');
const fpv = { cam: null, full: false, osd: {}, manual: null };
let groundAt = () => 0.4;
// the ground under the drone (the walk map's heights), so it keeps clear of the slope up to the gravel
fetch('assets/workshop-3d/nav.json').then((r) => r.json()).then((j) => {
  const g = new NavGrid(j, 0); groundAt = (x, y) => g.groundAt(x, y); pano?.setGround(groundAt);
}).catch(() => {});
function syncRemote() {
  if (!pano || pano.flight.manual === fpv.manual) return;
  fpv.manual = pano.flight.manual;
  $('#rc-auto').setAttribute('aria-pressed', String(!fpv.manual));
  $('#rc-status').textContent = fpv.manual ? 'Flying by hand. Let go of the sticks to hover.' : 'Autopilot. Move a stick to take over.';
}
function openRemote() {
  closeDogPanel(); closeDogCard();
  pano?.pilot.take(); rc.hidden = false; document.body.classList.add('rc-open'); droneBtn.setAttribute('aria-expanded', 'true'); syncRemote();
  $('#stick-right').focus({ preventScroll: true });
  if (yawTarget || pitchTarget) centre();   // the drone flies over the farm, in front of you
  startCamera(); wake();
}
function closeRemote() { if (fpv.full) leaveDrone(); rc.hidden = true; document.body.classList.remove('rc-open'); droneBtn.setAttribute('aria-expanded', 'false'); wake(); }
droneBtn.onclick = () => { if (rc.hidden) openRemote(); else closeRemote(); };
$('#rc-close').onclick = () => { closeRemote(); droneBtn.focus(); };
$('#rc-home').onclick = () => { pano?.pilot.home(); syncRemote(); say('Flying home, over the front yard.'); wake(); };
$('#rc-auto').onclick = () => { pano?.pilot.auto(); syncRemote(); wake(); };
createRemote({ root: rc, left: $('#stick-left'), right: $('#stick-right'),
  onInput: (a) => { pano?.pilot.input(a); syncRemote(); wake(); },
  onEscape: () => { if (fpv.full) leaveDrone(); else { closeRemote(); droneBtn.focus(); } } });

// the camera feed needs the 3D farm: it loads the first time the remote opens (or Walk/Fly does)
// The screen says what it's doing: downloading the farm (with a percentage), then starting the camera (building
// the farm and compiling its shaders, which has no percentage to show), then live. If it fails or takes more than
// 45 s it says so, with Try again.
let camWatch = 0;
function camWait(msg, pct = null, failed = false) {
  fpvWait.hidden = false; fpvWait.classList.toggle('failed', failed);
  fpvWait.querySelector('.rc-wait-msg').textContent = msg;
  fpvWait.querySelector('b').textContent = pct == null ? '' : Math.round(pct * 100) + '%';
  $('#fpv-retry').hidden = !failed;
}
function startCamera() {
  if (fpvScreen.classList.contains('live')) return;
  if (world?.state.loaded && worldPct === 1) { cameraLive(); return; }
  const show = (f) => { if (fpvScreen.classList.contains('live')) return; if (f < 0.99) camWait("Downloading the farm for the drone's camera", f); else camWait("Starting the drone's camera"); };
  show(worldPct); worldWatchers.add(show);
  clearTimeout(camWatch);
  camWatch = setTimeout(() => { if (!fpvScreen.classList.contains('live')) camWait("The drone's camera is taking too long to start.", null, true); }, 45000);
  ensureWorld().then(cameraLive, (e) => { console.warn("drone's camera failed", e); camWait("The drone's camera couldn't start.", null, true); })
    .finally(() => { worldWatchers.delete(show); clearTimeout(camWatch); });
}
$('#fpv-retry').onclick = (e) => { e.stopPropagation(); startCamera(); };
function cameraLive() {
  if (rc.hidden) return;
  fpvScreen.classList.add('live'); fpvWait.hidden = true;
  // only a button once there's something to fly: select the screen to fly from the drone
  fpvScreen.setAttribute('role', 'button'); fpvScreen.tabIndex = 0; fpvScreen.setAttribute('aria-label', "The drone's camera. Select to fly from the drone.");
  wake();
}
function droneCamera(aspect) {
  if (!fpv.cam) { fpv.cam = new THREE.PerspectiveCamera(70, 1, 0.05, 30000); fpv.cam.rotation.order = 'YXZ'; }
  const f = pano.flight, c = fpv.cam;
  c.position.set(f.x, f.z - 0.1, -f.y);                       // the camera hangs under the body (farm: x, z up, -y)
  c.rotation.set(-0.14 + f.pitch * 0.3, f.yaw, -f.roll * 0.15);   // on a gimbal: it keeps most of the tilt out
  c.fov = fpv.full ? 80 : 68; c.aspect = aspect; c.updateProjectionMatrix();
  return c;
}
function hideOtherDrone(hide) { const d = world?.props?.debug?.drone?.obj; if (d) d.visible = !hide; }
function drawDroneCamera(dt) {
  const r = fpvScreen.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return;
  hideOtherDrone(true); world.animate(animating() ? dt : 0);
  const y = innerHeight - r.bottom;
  renderer.setScissorTest(true); renderer.setViewport(r.left, y, r.width, r.height); renderer.setScissor(r.left, y, r.width, r.height);
  world.renderView(droneCamera(r.width / r.height));
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
  updateOsd();
}
function flyFromDrone() {
  if (!world?.state.loaded || fpv.full) return;
  fpv.full = true; document.body.classList.add('fpv'); hud.hidden = false; pano.pilot.take(); syncRemote();
  say('Flying from the drone. Esc or Back to the remote returns.'); wake();
}
function leaveDrone() { fpv.full = false; document.body.classList.remove('fpv'); hud.hidden = true; resize(); wake(); }
fpvScreen.onclick = flyFromDrone;
fpvScreen.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flyFromDrone(); } });
$('#fpv-exit').onclick = leaveDrone;
// the on-screen display: flight mode, height above the ground, distance from you, speed
function updateOsd() {
  const f = pano.flight;
  const v = { mode: f.manual ? 'Manual' : 'Autopilot', h: `H ${(f.z - groundAt(f.x, f.y)).toFixed(1)} m`, d: `D ${Math.round(Math.hypot(f.x, f.y))} m`, s: `${speedOf(f).toFixed(1)} m/s` };
  for (const k in v) if (fpv.osd[k] !== v[k]) { fpv.osd[k] = v[k]; document.querySelectorAll(`[data-osd="${k}"]`).forEach((el) => { el.textContent = v[k]; }); }
}

/* ---- status messages: a short toast above the controls ---- */
let sayTimer = 0;
function say(text, ms = 4200) {
  status.textContent = text; status.classList.add('show');
  clearTimeout(sayTimer); if (ms) sayTimer = setTimeout(() => status.classList.remove('show'), ms);
}

/* ---- the dogs: a card when you select one, and a panel to walk one ---- */
const dogCard = $('#dog-card'), dogPanel = $('#dog-panel'), dogBtn = $('#dog-btn'), helpCard = $('#help');
let cardDog = -1;
function openDogCard(i) {
  cardDog = i; dogCard.hidden = false;
  $('#dog-card-name').textContent = dogName(i).replace(/^./, (c) => c.toUpperCase());
  placeDogCard(); $('#dog-call').focus({ preventScroll: true }); wake();
}
function closeDogCard() { dogCard.hidden = true; cardDog = -1; }
function placeDogCard() {
  if (dogCard.hidden || cardDog < 0) return;
  const d = dogs.state.dogs[cardDog]; if (!d) return;
  _cardV.copy(d.mesh.position); _cardV.y += d.m.size * 0.45; _cardV.project(camera);
  const v = _cardV;
  const x = Math.min(innerWidth - 140, Math.max(140, (v.x + 1) / 2 * innerWidth)), y = Math.max(90, (1 - v.y) / 2 * innerHeight);
  dogCard.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
}
$('#dog-call').onclick = () => { const i = cardDog; closeDogCard(); try { sound.start(); } catch {} dogs.greet(i); say(`The ${dogName(i)} is coming over.`); wake(); };
$('#dog-walk').onclick = () => { const i = cardDog; closeDogCard(); openDogPanel(i); };
$('#dog-card-close').onclick = closeDogCard;

function chooseDog(i) {
  dogs.control(i);
  dogPanel.querySelectorAll('[data-dog]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.dog) === i)));
  $('#dog-status').textContent = `Walking the ${dogName(i)}. Drag the stick, or use the arrow keys or WASD.`;
}
function openDogPanel(i = 0) {
  if (!dogs?.ready) { say('The dogs are still on their way. Try Walk a dog again in a moment.'); return; }
  if (!rc.hidden) closeRemote();
  closeDogCard();
  dogPanel.hidden = false; dogBtn.setAttribute('aria-expanded', 'true');
  chooseDog(i); $('#dog-stick').focus(); wake();
}
function closeDogPanel() { if (dogPanel.hidden) return; dogPanel.hidden = true; dogBtn.setAttribute('aria-expanded', 'false'); dogs?.control(-1); keys.clear(); }
dogBtn.onclick = () => (dogPanel.hidden ? openDogPanel(Math.max(0, dogs.state.control)) : closeDogPanel());
$('#dog-close').onclick = () => { closeDogPanel(); dogBtn.focus(); };
dogPanel.querySelectorAll('[data-dog]').forEach((b) => { b.onclick = () => chooseDog(Number(b.dataset.dog)); });
$('#dog-bark').onclick = () => { try { sound.start(); } catch {} dogs.bark(); wake(); };
$('#dog-drop').onclick = () => { dogs.drop(); wake(); };
$('#dog-throw').onclick = () => throwBall();

// the stick: drag the thumb; its offset is the direction and speed
const stick = $('#dog-stick'), thumb = stick.querySelector('.stick-thumb');
let stickDrag = null;
function setStick(ax, ay) {
  thumb.style.transform = `translate(${ax * 34}px, ${ay * 34}px)`;
  dogs?.drive(ax, ay); wake();
}
stick.addEventListener('pointerdown', (e) => { stickDrag = e.pointerId; stick.setPointerCapture(e.pointerId); moveStick(e); });
stick.addEventListener('pointermove', (e) => { if (stickDrag === e.pointerId) moveStick(e); });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.addEventListener(ev, () => { stickDrag = null; setStick(0, 0); });
function moveStick(e) {
  const r = stick.getBoundingClientRect(), R = r.width / 2;
  let ax = (e.clientX - r.left - R) / R, ay = (e.clientY - r.top - R) / R;
  const m = Math.hypot(ax, ay); if (m > 1) { ax /= m; ay /= m; }
  setStick(ax, ay);
}
// keyboard walking while the panel is open: arrows / WASD, Space barks
const keys = new Set();
const KEYMAP = { ArrowUp: [0, -1], w: [0, -1], W: [0, -1], ArrowDown: [0, 1], s: [0, 1], S: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0], ArrowRight: [1, 0], d: [1, 0], D: [1, 0] };
function keyAxes() { let x = 0, y = 0; for (const k of keys) { x += KEYMAP[k][0]; y += KEYMAP[k][1]; } const m = Math.hypot(x, y) || 1; setStick(x / m * (x || y ? 1 : 0), y / m * (x || y ? 1 : 0)); }
addEventListener('keydown', (e) => {
  if (dogPanel.hidden || screen.open) return;
  if (KEYMAP[e.key]) { e.preventDefault(); keys.add(e.key); keyAxes(); }
  else if (e.key === ' ') { e.preventDefault(); $('#dog-bark').click(); }
});
addEventListener('keyup', (e) => { if (keys.delete(e.key)) keyAxes(); });

/* ---- help ---- */
function toggleHelp(open = helpCard.hidden) { helpCard.hidden = !open; $('#help-btn').setAttribute('aria-expanded', String(open)); if (open) $('#help-close').focus(); }
$('#help-btn').onclick = () => toggleHelp();
$('#help-close').onclick = () => { toggleHelp(false); $('#help-btn').focus(); };
if (coarse) document.body.classList.add('touch');

// the intro: the office, the headset, then this view
const intro = createIntro({ view: canvas, skip: params.has('nointro') || !!window.LM?.skipIntro, onDone: () => { window.LM?.introSeen(); canvas.focus({ preventScroll: true }); wake(); } });
farmSound = intro.sound; farmSound.timeOfDay = currentTime(); farmSound.scene3d = true;

/* ---- mute, at any time: the button by the help button, or the M key (remembered between visits) ---- */
const soundBtn = $('#sound-btn');
function syncSound() {
  const on = farmSound.enabled;
  soundBtn.setAttribute('aria-pressed', String(on));
  soundBtn.querySelector('.snd-label').textContent = on ? 'Sound on' : 'Sound off';
  soundBtn.title = on ? 'Sound on. Select or press M to turn it off.' : 'Sound off. Select or press M to turn it on.';
  const m = $('#vr-mute'); if (m) { m.querySelector('.snd-label').textContent = on ? 'Sound on' : 'Sound off'; m.setAttribute('aria-pressed', String(on)); }
  device.contentWindow?.postMessage({ type: 'host', action: 'mute', on }, '*');   // LeruOS's own clicks and chimes
}
function toggleSound() { farmSound.start(); farmSound.toggle(); sound.start(); syncSound(); say(farmSound.enabled ? 'Sound on.' : 'Sound off.'); }
soundBtn.onclick = toggleSound;
addEventListener('keydown', (e) => { if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey && !e.altKey && !screen.open && !['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) toggleSound(); });
$('#vr-mute')?.addEventListener('click', () => setTimeout(syncSound, 0));
device.addEventListener('load', syncSound);
syncSound();

addEventListener('resize', resize);
reduced.addEventListener?.('change', wake);
document.addEventListener('visibilitychange', () => { if (document.hidden) loop.stop(); else wake(); });
wake();


/* ---- Walk and Fly: the farm as a real-time 3D model (js/world3d.js), loaded the first time either is chosen ---- */
const wUI = $('#w-ui'), wHint = $('#w-hint'), wLoad = $('#w-load'), wUse = $('#w-use');
const HINTS = {
  walk: coarse ? `Left stick to walk · drag to look · walk to the desk to ${phone ? 'open the tablet' : 'enter the computer'}` : 'Click to look with the mouse · WASD or arrows to walk · Shift to run · Esc frees the mouse',
  fly: coarse ? 'Left stick to fly · drag to look · arrows on the right to climb and dive' : 'Click to look with the mouse · WASD to fly · Space up, Q down · Shift for speed',
};
/** The 3D farm (Walk, Fly and the drone's camera all use it): created and loaded once, with one progress
 *  figure that any waiting screen can show. */
let worldPct = 0, worldReady = null;
const worldWatchers = new Set();
function ensureWorld() {
  if (!world) { world = createWorld3D({ renderer, onChange: wake }); world.state.time = currentTime(); }
  return worldReady ||= world.load((f) => { worldPct = Math.min(0.99, Math.max(0, f)); for (const w of worldWatchers) w(worldPct); }).then(() => {
    worldPct = 1; for (const w of worldWatchers) w(1);
    if (pano?.devices.length) world.addScreens(pano.devices);
    // the cows get their own copies in the 3D farm (same sprite sheets, already cached); the dogs and hens
    // are real 3D models there (js/props3d.js), loaded by the world itself
    const g = new THREE.Group(); g.position.y = EYE_H; world.scene.add(g);
    wAnimals = { cows: createCows({ scene: g, camera: world.camera, renderer, onChange: wake }) };
    wAnimals.cows.setLight(LIGHT[currentTime()].sprite);
    return world;
  }).catch((e) => { worldReady = null; throw e; });
}
let viewMode = 'hd';
async function setView(mode) {
  if (mode === viewMode && (mode === 'hd' || world?.active)) return;
  if (!renderer) { say('Walking and flying need WebGL, which this browser has switched off.'); return; }
  document.querySelectorAll('.modes button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  viewMode = mode;
  if (mode === 'hd') {
    world?.exit(); if (document.pointerLockElement) document.exitPointerLock();
    document.body.classList.remove('world', 'flying'); wUI.hidden = true; wUse.hidden = true;
    resize(); wake(); say('Back to the 360 view.'); return;
  }
  closeDogCard(); closeDogPanel(); $('#bench-card').hidden = true; if (!rc.hidden) closeRemote();
  wUI.hidden = false;
  if (!world?.state.loaded) {
    wLoad.hidden = false; wHint.hidden = true;
    const show = (f) => { $('#w-load b').textContent = Math.round(f * 100) + '%'; $('#w-load i').style.transform = `scaleX(${f})`; };
    worldWatchers.add(show); show(worldPct);
    try { await ensureWorld(); } catch (err) {
      console.warn('3D farm failed to load', err); wLoad.hidden = true; say('The 3D farm could not load. Staying in the 360 view.'); setView('hd'); return;
    } finally { worldWatchers.delete(show); }
    wLoad.hidden = true;
    if (viewMode !== mode) return;   // switched again while it loaded
  }
  hideOtherDrone(false);
  world.resize(innerWidth, innerHeight);
  world.enter(mode, { yaw: home.yaw + yaw.x });
  document.body.classList.add('world'); document.body.classList.toggle('flying', mode === 'fly');
  wHint.hidden = false; wHint.textContent = HINTS[mode];
  say(mode === 'walk' ? 'Walking: the office and the yard are yours.' : 'Flying: up, up and away.');
  canvas.focus({ preventScroll: true }); wake();
}
document.querySelectorAll('.modes button').forEach((b) => { b.onclick = () => setView(b.dataset.mode); });

// looking: pointer lock with a mouse (click the view), dragging with touch
canvas.addEventListener('pointerdown', (e) => {
  if (!world?.state.mode) return;
  if (e.pointerType === 'mouse') {
    if (document.pointerLockElement === canvas && aimed) { document.exitPointerLock(); openDevice(aimed); return; }
    if (!document.pointerLockElement) canvas.requestPointerLock?.(); return;
  }
  wDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; canvas.setPointerCapture(e.pointerId);
});
let wDrag = null;
canvas.addEventListener('pointermove', (e) => {
  if (!world?.state.mode) return;
  if (document.pointerLockElement === canvas) { world.look(e.movementX * 0.0022, e.movementY * 0.0022); return; }
  if (wDrag?.id === e.pointerId) { world.look((e.clientX - wDrag.x) * 0.005, (e.clientY - wDrag.y) * 0.005); wDrag.x = e.clientX; wDrag.y = e.clientY; }
});
for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, (e) => {
  if (wDrag?.id !== e.pointerId) return;
  // a tap (not a drag) on a screen within reach opens it
  if (ev === 'pointerup' && Math.hypot(e.clientX - wDrag.x0, e.clientY - wDrag.y0) < 8) {
    const hit = world.pick(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); if (hit) openDevice(hit);
  }
  wDrag = null;
});
addEventListener('keydown', (e) => { if (world?.state.mode && !screen.open && world.key(e, true)) e.preventDefault(); });
addEventListener('keyup', (e) => { if (world?.state.mode) world.key(e, false); });
addEventListener('blur', () => { if (world) { world.input.keys.clear(); world.key({ code: 'KeyW' }, false); } });

// touch: a stick for moving, and climb / dive buttons when flying
const wStick = $('#w-stick'), wThumb = wStick.querySelector('span');
let wStickId = null;
function moveWStick(e) {
  const r = wStick.getBoundingClientRect(), R = r.width / 2;
  let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  wThumb.style.transform = `translate(${x * R * 0.6}px, ${y * R * 0.6}px)`;
  world.input.move.set(x, -y); world.input.run = l > 0.92; wake();
}
wStick.addEventListener('pointerdown', (e) => { wStickId = e.pointerId; wStick.setPointerCapture(e.pointerId); moveWStick(e); });
wStick.addEventListener('pointermove', (e) => { if (wStickId === e.pointerId) moveWStick(e); });
for (const ev of ['pointerup', 'pointercancel']) wStick.addEventListener(ev, () => { wStickId = null; wThumb.style.transform = ''; world?.input.move.set(0, 0); if (world) world.input.run = false; });
for (const [id, v] of [['#w-up', 1], ['#w-down', -1]]) {
  const b = $(id);
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); world.input.lift = v; wake(); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => { if (world) world.input.lift = 0; });
}

// walking up to the desk offers the computer (the tablet on a phone)
const DESK = [-0.2, 3.2];   // Blender floor position in front of the monitor
let aimed = null;
document.addEventListener('pointerlockchange', () => { document.body.classList.toggle('locked', document.pointerLockElement === canvas); });
const AIM_LABEL = { pc: 'Enter computer', laptop: 'Open the laptop', tablet: 'Open tablet' };
function worldNearby() {
  aimed = document.pointerLockElement === canvas ? world.pick(0, 0) : null;
  document.body.classList.toggle('aiming', !!aimed);
  const near = world.state.mode === 'walk' && Math.hypot(world.state.pos.x - DESK[0], world.state.pos.y - DESK[1]) < 1.7;
  const label = aimed ? AIM_LABEL[aimed] : near ? (phone ? 'Open tablet' : 'Enter computer') : '';
  if (wUse.textContent !== label || wUse.hidden === !!label) { wUse.hidden = !label; wUse.textContent = label; }
}
wUse.onclick = () => { if (document.pointerLockElement) document.exitPointerLock(); openDevice(aimed || primary); };
addEventListener('keydown', (e) => { if (e.key === 'Enter' && !wUse.hidden && !screen.open && world?.state.mode === 'walk') { e.preventDefault(); wUse.click(); } });
if (params.get('view') === 'walk' || params.get('view') === 'fly') setView(params.get('view'));
if (params.has('debug')) { window.__world = () => world; window.__wAnimals = () => wAnimals; }
