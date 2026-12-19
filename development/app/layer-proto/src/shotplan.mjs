// Fixed states for the acceptance screenshots (Blender world coordinates for view centres; walkers: unit -> path s).
const LIGHT_VIEW = { at: [1.2, -1.6, 0.64], zoom: 1.7 };
const LIGHT_UNITS = ['child_listener', 'musician', 'kite_child', 'postman', 'station_traveler', 'water_companion', 'gardener', 'elder'];
const W = { postman: 0.31, strolling_parent: 0.62, water_visitor: 0.5 };
export const SHOTS = [
  { name: 'occlusion-roof', view: { at: [-4.4, -3.9, 1.2], zoom: 5 }, walkers: W },
  { name: 'occlusion-roof-b', view: { at: [-4.4, -3.9, 1.2], zoom: 5 }, walkers: { ...W, postman: 0.45 } },
  { name: 'occlusion-tree', view: { at: [0.6, 0.6, 1.6], zoom: 5 }, walkers: W },
  { name: 'occlusion-tree-b', view: { at: [0.6, 0.6, 1.6], zoom: 5 }, walkers: { ...W, strolling_parent: 0.45 } },
  { name: 'occlusion-bridge', view: { at: [8.0, -0.5, 1.2], zoom: 5 }, walkers: W },
  { name: 'light-dusk', preset: 'Dusk', view: LIGHT_VIEW, walkers: W, lights: LIGHT_UNITS },
  { name: 'light-deep-night', preset: 'Deep night', view: LIGHT_VIEW, walkers: W, lights: LIGHT_UNITS },
  { name: 'light-lights-out', preset: 'Lights out', view: LIGHT_VIEW, walkers: W, lights: LIGHT_UNITS },
  { name: 'light-tree-only', preset: 'Tree only', view: LIGHT_VIEW, walkers: W, lights: LIGHT_UNITS },
  { name: 'light-river-mid', river: 1.5, view: LIGHT_VIEW, walkers: W, lights: LIGHT_UNITS },
  { name: 'zoom-close', view: { at: [-1.6, -1.6, 1.0], zoom: 7 }, walkers: W },
  { name: 'overview-movers', walkers: W },
];
