// The vehicles parked around the farm in Walk and Fly (js/props3d.js draws them; blender/parked.py
// puts the same ones in the 360 render). Their footprints are kept clear on every walk map, so the
// dogs and hens never walk through them in either view.
export const FRONT_Z = [0, 1], FRONT_NEG_X = [-1, 0], FRONT_NEG_Z = [0, -1];

// parked things: centre (Blender x, y), heading in degrees, the footprint kept clear on the walk map, and the
// distance (m) out to which the full model is drawn. z, when given, is the floor height (the garage's slab).
export const PARKED = [
  // December 2026, spaced so each reads from the desk: the window wall's panes each frame one thing. The whole garage
  // front fills the left pane, the Hilux stands alone in the next, and the cream Land Cruiser J79 (at a three-quarter
  // angle) in the middle pane, straight out from the desk, clear of the window bars. (The farm model for Walk and Fly is
  // exported without the old code-built Land Cruiser: blender/export_web.py.) Its full model is drawn only from 10 m,
  // where it costs least (it was 14 m).
  { name: 'landcruiser', at: [0.5, 21.5], heading: -57, front: FRONT_Z, box: [2.65, 0.95], near: 10 },
  { name: 'hilux', at: [-6.5, 28.3], heading: -47, front: FRONT_Z, box: [2.75, 1.2], near: 16 },
  // the garage's two bays, noses out, 0.6 m nearer the door than before so they catch the light from the yard
  { name: 'f1', at: [-19.443, 34.542], z: 2.302, heading: -80, front: FRONT_NEG_X, box: [2.55, 0.95], near: 20 },
  { name: 'mustang', at: [-16.489, 35.064], z: 2.302, heading: -80, front: FRONT_NEG_Z, box: [2.45, 1.2], near: 20 },
];

/** keep the parked vehicles' footprints (plus `margin` metres) off a walk map */
export function blockParked(nav, margin = 0.2) {
  for (const p of PARKED) nav.block?.(p.at[0], p.at[1], p.heading * Math.PI / 180, p.box[0] + margin, p.box[1] + margin);
}
