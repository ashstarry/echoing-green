// Project each mover's Blender location through the bake camera, compare its view depth with depth.png there.
import { decodePNG } from './png.mjs';
import { readFileSync } from 'node:fs';
const A = process.argv[2] || new URL('../assets/', import.meta.url).pathname;
const meta = JSON.parse(readFileSync(A + '/layers.json'));
const D = decodePNG(A + '/depth.png');
const M = meta.camera.matrix_world_blender_zup;
const [W, H] = meta.resolution; const ow = meta.camera.ortho_scale, oh = ow * H / W;
const { zmin, zmax } = meta.depth;
function toCam(p) { // inverse of rigid transform: R^T (p - t)
  const d = [p[0] - M[0][3], p[1] - M[1][3], p[2] - M[2][3]];
  return [0, 1, 2].map(j => M[0][j] * d[0] + M[1][j] * d[1] + M[2][j] * d[2]);
}
function depthAt(x, y) { const i = (y * W + x) * D.ch; const n = (D.data[i] * 256 + D.data[i + 1]) / 65535; return n >= 1 ? Infinity : zmin + n * (zmax - zmin); }
let sky = 0; for (let i = 0; i < W * H; i++) if (D.data[i * D.ch] === 255 && D.data[i * D.ch + 1] === 255) sky++;
console.log('sky pixels', sky, (100 * sky / (W * H)).toFixed(1) + '%');
const rows = [];
for (const m of meta.movers) {
  const c = toCam(m.location);
  const px = (c[0] / ow + 0.5) * W, py = (0.5 - c[1] / oh) * H;
  const x = Math.round(px), y = Math.round(py);
  const inside = x >= 0 && y >= 0 && x < W && y < H;
  // look at a small window just below the foot point in the image (ground right under / in front of the feet)
  let best = Infinity;
  if (inside) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const d = depthAt(Math.min(W - 1, Math.max(0, x + dx)), Math.min(H - 1, Math.max(0, y + dy))); if (Math.abs(d - -c[2]) < Math.abs(best - -c[2])) best = d; }
  rows.push([m.name.padEnd(20), px.toFixed(1).padStart(7), py.toFixed(1).padStart(7), (-c[2]).toFixed(3), best.toFixed(3), (best - -c[2]).toFixed(3)]);
}
console.log('name                  px      py    footDepth  imgDepth(nearest in 5x5)  diff');
for (const r of rows) console.log(r.join('  '));
