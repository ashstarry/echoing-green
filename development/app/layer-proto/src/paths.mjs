// Occlusion test paths, in BLENDER world coordinates (x east, y north = away from the camera, z up = root height).
// Each walker ping-pongs between `from` and `to` at `speed` world units per second; `arch` lifts the middle of the
// path (bridge deck). Chosen with tools/pick.mjs from depth.png (painted surface heights along the line).
export const WALKERS = [
  // open paving between the station canopies and the plaza: feet always hidden by the canopies, head shows above
  // the low side canopies and disappears behind the taller middle roof
  { label: 'behind the station roofs', unit: 'postman', from: [-6.0, -3.9852, 0.6124], to: [-1.0, -3.9852, 0.6124], speed: 0.5 },
  // 1 unit north of the lantern tree: hidden by the crown for x < ~0.8, then walks out into the open
  { label: 'behind the lantern tree', unit: 'strolling_parent', from: [-1.4, 1.0, 0.637], to: [2.2, 1.0, 0.637], speed: 0.45 },
  // along the arched bridge deck, between its railings
  { label: 'across the bridge', unit: 'water_visitor', from: [6.75, -0.28, 1.06], to: [9.0, -0.45, 1.07], arch: 0.04, speed: 0.35 },
];
// The two tram cars slide back and forth along the line through both cars.
export const TRAM = { units: ['tram_car_front', 'tram_car_rear'], amplitude: 1.2, period: 9 };
