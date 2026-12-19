// The drone's flight, in real 3D: Blender metres (x east, y north out of the front windows, z up), a heading
// (yaw, 0 facing +y, like the walk view) and a velocity with some momentum. Used by the 360 view (which draws
// the drone) and the drone's camera (which flies the 3D farm), so both agree on where it is.
//
// Controls, as on a camera drone's remote ("mode 2"): the left stick climbs and turns, the right stick flies
// forward, back and sideways. Let go and it brakes to a hover. With no pilot it wanders over the front yard.

export const HOME = Object.freeze({ x: 0.5, y: 11, z: 3.8, yaw: 0 });   // z above the ground
export const LIMITS = Object.freeze({ radius: 45, clearance: 0.7, ceiling: 35 });
// the office: the drone keeps above its roof while it's over it
export const OFFICE = Object.freeze({ x0: -5.4, x1: 4.6, y0: -3.8, y1: 5.0, roof: 4.3 });
// where the autopilot wanders: over the front yard, in front of the windows (heights above the ground)
export const AUTOPILOT = Object.freeze({ x0: -5.5, x1: 5.5, y0: 10, y1: 18, z0: 2.2, z1: 4 });
const SPEED = { cruise: 6, fast: 12, climb: 3, turn: 1.8, auto: 2.6 };

export function createFlight() {
  return { x: HOME.x, y: HOME.y, z: HOME.z + 0.5, yaw: HOME.yaw, vx: 0, vy: 0, vz: 0, turn: 0, pitch: 0, roll: 0,
    manual: false, target: null, wait: 0, input: { fwd: 0, side: 0, lift: 0, turn: 0, fast: false } };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

/** Advance the flight by dt seconds. ground(x, y) gives the terrain height (metres) under a point. */
export function stepFlight(s, dt, { ground = () => 0, random = Math.random } = {}) {
  if (!(dt > 0)) return s;
  dt = Math.min(dt, 0.1);
  const fx = -Math.sin(s.yaw), fy = Math.cos(s.yaw), rx = Math.cos(s.yaw), ry = Math.sin(s.yaw);
  let wx = 0, wy = 0, wz = 0, wturn = 0, rate = 2.2;
  if (s.manual) {
    const i = s.input, speed = i.fast ? SPEED.fast : SPEED.cruise;
    wx = (fx * i.fwd + rx * i.side) * speed; wy = (fy * i.fwd + ry * i.side) * speed;
    wz = i.lift * SPEED.climb; wturn = -i.turn * SPEED.turn;
    rate = (i.fwd || i.side || i.lift) ? 2.2 : 3.2;                 // brakes a little harder than it speeds up
  } else {
    // autopilot: fly to a point over the yard, hover a few seconds, pick another
    if (!s.target) {
      s.target = [AUTOPILOT.x0 + random() * (AUTOPILOT.x1 - AUTOPILOT.x0), AUTOPILOT.y0 + random() * (AUTOPILOT.y1 - AUTOPILOT.y0),
        AUTOPILOT.z0 + random() * (AUTOPILOT.z1 - AUTOPILOT.z0)];
      s.wait = 0;
    }
    const [tx, ty, tz] = s.target, dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy);
    const want = d > 0.3 ? Math.min(SPEED.auto, d * 0.8) : 0;
    wx = d > 0.001 ? dx / d * want : 0; wy = d > 0.001 ? dy / d * want : 0;
    wz = clamp((ground(s.x, s.y) + tz - s.z) * 0.8, -1.5, 1.5);
    if (d > 1) { let a = Math.atan2(-dx, dy) - s.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); wturn = clamp(a * 1.2, -0.9, 0.9); }
    if (d < 0.4) {
      if (s.wait === 0) s.wait = 2 + random() * 3;                   // arrived: hover a while
      else if ((s.wait -= dt) <= 0) { s.target = null; s.wait = 0; }
    }
    rate = 1.2;
  }
  const k = ease(rate, dt);
  s.vx += (wx - s.vx) * k; s.vy += (wy - s.vy) * k; s.vz += (wz - s.vz) * ease(3, dt);
  s.turn += (wturn - s.turn) * ease(5, dt);
  s.yaw += s.turn * dt;
  let nx = s.x + s.vx * dt, ny = s.y + s.vy * dt, nz = s.z + s.vz * dt;
  // stay within range of the office, and above the roof while over it
  const r = Math.hypot(nx, ny - 4);
  if (r > LIMITS.radius) { nx = nx / r * LIMITS.radius; ny = 4 + (ny - 4) / r * LIMITS.radius; s.vx *= 0.5; s.vy *= 0.5; }
  const over = (x, y) => x > OFFICE.x0 && x < OFFICE.x1 && y > OFFICE.y0 && y < OFFICE.y1;
  if (over(nx, ny) && nz < OFFICE.roof) {
    if (over(s.x, s.y)) nz = OFFICE.roof;                           // already above it: rise clear
    else { nx = s.x; ny = s.y; s.vx = s.vy = 0; }                    // coming in low: stop at the wall
  }
  const floor = ground(nx, ny) + LIMITS.clearance;
  nz = clamp(nz, floor, LIMITS.ceiling);
  if (nz === floor && s.vz < 0) s.vz = 0;
  s.x = nx; s.y = ny; s.z = nz;
  // body tilt from the velocity in the drone's own frame: nose down flying forward, banked into a slide
  const vf = s.vx * fx + s.vy * fy, vs = s.vx * rx + s.vy * ry;
  s.pitch += (clamp(-vf * 0.045, -0.35, 0.35) - s.pitch) * ease(6, dt);
  s.roll += (clamp(vs * 0.045, -0.35, 0.35) - s.roll) * ease(6, dt);
  return s;
}

/** Take the sticks: from here the drone does what the input says (and hovers when it's centred). */
export function takeControl(s) { s.manual = true; s.target = null; s.wait = 0; return s; }
export function autopilot(s) { s.manual = false; s.target = null; s.wait = 0; s.input = { fwd: 0, side: 0, lift: 0, turn: 0, fast: false }; return s; }
/** Fly back over the front yard, facing the office's windows' view (north). */
export function sendHome(s) { s.manual = false; s.target = [HOME.x, HOME.y, HOME.z]; s.wait = 0; return s; }
export const speedOf = (s) => Math.hypot(s.vx, s.vy, s.vz);
