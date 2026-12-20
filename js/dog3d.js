import * as THREE from 'three';

/**
 * The pug and the golden retriever as real 3D dogs, walked by hand-made motion (no animation clips).
 *
 * The models are the Walk/Fly dogs rigged in Blender (blender/rig_dogs.py): the same 15 bones in each,
 *   hips > spine > chest > neck > head,  hips > tail > tail_tip,
 *   hips > thigh.L/R > shin.L/R,  chest > arm.L/R > forearm.L/R
 * Every bone keeps Blender's own axes, so a turn about its local X swings it fore and aft (a leg) or nods it (the
 * spine, neck, head), and a turn about its local Z swings it sideways (the head turning, the tail wagging).
 *
 * The dog faces +Z with its left side to +X (as glTF has it). pose() takes what the dog is doing (walking, how
 * fast, standing, looking at you, carrying the ball) and sets every bone from its rest pose, so nothing drifts.
 */

const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'tail', 'tail_tip',
  'thigh.L', 'shin.L', 'thigh.R', 'shin.R', 'arm.L', 'forearm.L', 'arm.R', 'forearm.R'];

// per dog: how far the legs swing and the tail wags, and how stiff a pug's curl of a tail is
export const BUILD = {
  retriever: { swing: 0.42, knee: 0.8, tail: 0.38, tailUp: 0.12, bob: 0.014, stride: 0.95 },
  pug: { swing: 0.48, knee: 0.7, tail: 0.16, tailUp: 0.0, bob: 0.009, stride: 0.42 },
};

const _q = new THREE.Quaternion(), _e = new THREE.Euler();

export function rigDog(name, scene) {
  const bones = {}, rest = {};
  // three.js's loader drops the dots from node names (thigh.L arrives as thighL)
  const plain = (s) => s.replace(/\./g, '');
  const byPlain = Object.fromEntries(BONES.map((n) => [plain(n), n]));
  scene.traverse((o) => {
    const n = o.isBone && byPlain[plain(o.name)];
    if (n) { bones[n] = o; rest[n] = o.quaternion.clone(); }
    if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = false; }
  });
  const b = BUILD[name] || BUILD.retriever;
  // turn bone n by (x, y, z) radians about its own axes, on top of its rest pose
  const set = (n, x = 0, y = 0, z = 0) => {
    const bone = bones[n]; if (!bone) return;
    bone.quaternion.copy(rest[n]).multiply(_q.setFromEuler(_e.set(x, y, z, 'XYZ')));
  };

  /**
   * phase: 0..1 through a stride; gait: 0 standing, 1 walking, up to 2 running; t: seconds (for the tail and
   * breathing); look: radians to turn the head toward (+ is to the dog's left); carry: the ball in its mouth;
   * wag: 0..1 how hard the tail goes (more when it is pleased with itself); still: reduced motion.
   * Returns how far to lower the whole dog for the stride's bob (metres), which the caller applies.
   */
  function pose({ phase = 0, gait = 0, t = 0, look = 0, carry = false, wag = 0.4, still = false }) {
    const s = Math.sin(phase * Math.PI * 2), c = Math.cos(phase * Math.PI * 2);
    const g = Math.min(gait, 2), amp = b.swing * Math.min(1, g) * (1 + 0.35 * Math.max(0, g - 1));
    // a trot: the diagonal pairs move together (left front with right hind)
    const pairA = amp * s, pairB = -amp * s;
    // the paw lifts while it swings forward (the knee bends), and stays straight while it carries the dog
    const liftA = Math.max(0, -c) * b.knee * Math.min(1, g), liftB = Math.max(0, c) * b.knee * Math.min(1, g);
    set('arm.L', pairA); set('forearm.L', -liftA); set('thigh.R', pairA); set('shin.R', liftA * 0.8);
    set('arm.R', pairB); set('forearm.R', -liftB); set('thigh.L', pairB); set('shin.L', liftB * 0.8);
    // the body: a small bob twice a stride, and a breath when standing
    const breath = still ? 0 : Math.sin(t * 2.2) * 0.012 * (1 - Math.min(1, g));
    set('hips', 0, 0, 0); set('spine', breath, 0, 0); set('chest', -breath, 0, 0);
    // the head: steady while walking (a slight nod), up with the ball, turning toward what it looks at
    const nod = still ? 0 : Math.sin(phase * Math.PI * 4) * 0.04 * Math.min(1, g);
    const lift = carry ? -0.18 : 0;
    const turn = -Math.max(-1.1, Math.min(1.1, look));   // measured: + about these bones' Z turns the nose to its right
    set('neck', lift * 0.6 + nod, 0, turn * 0.55); set('head', lift * 0.4 - nod * 0.5, 0, turn * 0.45);
    // the tail: a wag, faster and wider when it is pleased, carried a little higher on the move
    const wagRate = 2.2 + 4.5 * wag, wagAmp = still ? 0 : b.tail * (0.4 + 0.6 * wag);
    set('tail', -b.tailUp * Math.min(1, g), 0, Math.sin(t * wagRate) * wagAmp);
    set('tail_tip', 0, 0, Math.sin(t * wagRate - 0.7) * wagAmp * 0.8);
    return still ? 0 : Math.abs(Math.sin(phase * Math.PI * 2)) * b.bob * Math.min(1, g) * (g > 1 ? 1.6 : 1);
  }
  return { bones, pose, build: b };
}
