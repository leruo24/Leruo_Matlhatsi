// The vehicles parked around the farm in Walk and Fly (js/props3d.js draws them; blender/parked.py
// puts the same ones in the 360 render). Their footprints are kept clear on every walk map, so the
// dogs and hens never walk through them in either view.
export const FRONT_Z = [0, 1], FRONT_NEG_X = [-1, 0], FRONT_NEG_Z = [0, -1];

// parked things: centre (Blender x, y), heading in degrees, the footprint kept clear on the walk map, and the
// distance (m) out to which the full model is drawn. z, when given, is the floor height (the garage's slab).
export const PARKED = [
  // the cream Land Cruiser J79 on the gravel (the farm model for Walk and Fly is exported without the old code-built
  // one: blender/export_web.py)
  { name: 'landcruiser', at: [-4.8, 17.0], heading: -18, front: FRONT_Z, box: [2.65, 0.95], near: 14 },
  // beside the garage, right of its door and lined up with it, nose toward the office (December 2026: it used to
  // stand beside the Land Cruiser, where from the desk it hid the garage). From the desk it sits behind the Land
  // Cruiser's line of sight, so neither the garage door (24 to 33 degrees left) nor the main view is covered.
  { name: 'hilux', at: [-12.0, 33.5], heading: -80, front: FRONT_Z, box: [2.75, 1.2], near: 16 },
  // the garage's two bays, noses out, 0.6 m nearer the door than before so they catch the light from the yard
  { name: 'f1', at: [-19.443, 34.542], z: 2.302, heading: -80, front: FRONT_NEG_X, box: [2.55, 0.95], near: 20 },
  { name: 'mustang', at: [-16.489, 35.064], z: 2.302, heading: -80, front: FRONT_NEG_Z, box: [2.45, 1.2], near: 20 },
];

/** keep the parked vehicles' footprints (plus `margin` metres) off a walk map */
export function blockParked(nav, margin = 0.2) {
  for (const p of PARKED) nav.block?.(p.at[0], p.at[1], p.heading * Math.PI / 180, p.box[0] + margin, p.box[1] + margin);
}
