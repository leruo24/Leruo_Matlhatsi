import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFlight, stepFlight, takeControl, autopilot, sendHome, LIMITS, OFFICE, AUTOPILOT } from '../js/drone-flight.js';

const run = (s, seconds, opts) => { for (let t = 0; t < seconds; t += 1 / 60) stepFlight(s, 1 / 60, opts); return s; };

test('forward on the stick flies where the drone faces, then it brakes to a hover', () => {
  const s = takeControl(createFlight());
  s.yaw = Math.PI / 2;                       // facing -x (yaw turns from +y toward -x)
  s.input = { fwd: 1, side: 0, lift: 0, turn: 0, fast: false };
  const x0 = s.x; run(s, 1);
  assert.ok(s.x < x0 - 2, `moved along -x (${(x0 - s.x).toFixed(2)} m)`);
  assert.ok(s.pitch < -0.05, 'nose down while flying forward');
  s.input = { fwd: 0, side: 0, lift: 0, turn: 0, fast: false }; run(s, 3);
  assert.ok(Math.hypot(s.vx, s.vy) < 0.05, 'hovering once the stick is let go');
});

test('the left stick climbs and turns', () => {
  const s = takeControl(createFlight()); const z0 = s.z, yaw0 = s.yaw;
  s.input = { fwd: 0, side: 0, lift: 1, turn: 1, fast: false }; run(s, 1);
  assert.ok(s.z > z0 + 1.5, 'climbed'); assert.ok(s.yaw < yaw0 - 0.8, 'turned right');
});

test('it never goes below the ground, above the ceiling, or out of range', () => {
  const s = takeControl(createFlight());
  s.input = { fwd: 0, side: 0, lift: -1, turn: 0, fast: false }; run(s, 6, { ground: () => 1 });
  assert.ok(s.z >= 1 + LIMITS.clearance - 1e-9, 'kept clear of the ground');
  s.input = { fwd: 0, side: 0, lift: 1, turn: 0, fast: false }; run(s, 30);
  assert.ok(s.z <= LIMITS.ceiling + 1e-9, 'under the ceiling');
  s.input = { fwd: 1, side: 0, lift: 0, turn: 0, fast: true }; run(s, 20);
  assert.ok(Math.hypot(s.x, s.y - 4) <= LIMITS.radius + 1e-6, 'within range');
});

test('it cannot fly in through the office walls low down', () => {
  const s = takeControl(createFlight()); Object.assign(s, { x: 0, y: 7, z: 1.5, yaw: Math.PI });   // facing -y, toward the office
  s.input = { fwd: 1, side: 0, lift: 0, turn: 0, fast: false }; run(s, 3);
  assert.ok(!(s.y < OFFICE.y1 && s.z < OFFICE.roof), `stopped outside (y ${s.y.toFixed(2)}, z ${s.z.toFixed(2)})`);
});

test('the autopilot wanders over the front yard, and Home brings it back', () => {
  const s = autopilot(createFlight()); Object.assign(s, { x: 30, y: 30, z: 12 });
  let r = 0.3; const random = () => (r = (r * 9301 + 49297) % 233280 / 233280);
  run(s, 40, { random });
  assert.ok(s.x > AUTOPILOT.x0 - 1 && s.x < AUTOPILOT.x1 + 1 && s.y > AUTOPILOT.y0 - 1 && s.y < AUTOPILOT.y1 + 1, `over the yard (${s.x.toFixed(1)}, ${s.y.toFixed(1)})`);
  sendHome(Object.assign(s, { x: -20, y: 20 })); run(s, 30, { random });
  assert.ok(Math.hypot(s.x - 0.5, s.y - 11) < 9, 'back near home');
});
