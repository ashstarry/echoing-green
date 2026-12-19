// node tools/pick.mjs px,py [px,py ...]  -> Blender world position of the painted surface at those pixels (from depth.png)
// node tools/pick.mjs --path x0,y0,z x1,y1,z  -> samples a straight world path: foot depth vs painted depth (negative = hidden)
import { decodePNG } from './png.mjs';
import { readFileSync } from 'node:fs';
const A = new URL('../assets/', import.meta.url).pathname;
const meta = JSON.parse(readFileSync(A + 'layers.json'));
const D = decodePNG(A + 'depth.png');
const M = meta.camera.matrix_world_blender_zup; const [W, H] = meta.resolution; const ow = meta.camera.ortho_scale, oh = ow * H / W;
const { zmin, zmax } = meta.depth;
const depthAt = (x, y) => { const i = (y * W + x) * D.ch; const n = (D.data[i] * 256 + D.data[i + 1]) / 65535; return n >= 1 ? Infinity : zmin + n * (zmax - zmin); };
const toWorld = (cx, cy, d) => [0, 1, 2].map(r => M[r][0] * cx + M[r][1] * cy + M[r][2] * -d + M[r][3]);
const toCam = p => { const d = [0, 1, 2].map(r => p[r] - M[r][3]); return [0, 1, 2].map(j => M[0][j] * d[0] + M[1][j] * d[1] + M[2][j] * d[2]); };
const args = process.argv.slice(2);
if (args[0] === '--path') {
  const a = args[1].split(',').map(Number), b = args[2].split(',').map(Number);
  for (let i = 0; i <= 20; i++) {
    const s = i / 20, p = a.map((v, k) => v + (b[k] - v) * s), c = toCam(p);
    const px = Math.round((c[0] / ow + 0.5) * W), py = Math.round((0.5 - c[1] / oh) * H);
    const d = depthAt(px, py);
    console.log(s.toFixed(2), p.map(v => v.toFixed(2)).join(','), 'px', px, py, 'foot', (-c[2]).toFixed(2), 'painted', d.toFixed(2), 'diff', (d - -c[2]).toFixed(2));
  }
} else if (args[0] !== '--height') for (const a of args) {
  const [px, py] = a.split(',').map(Number); const d = depthAt(px, py);
  const cx = ((px + 0.5) / W - 0.5) * ow, cy = (0.5 - (py + 0.5) / H) * oh;
  console.log(a, 'depth', d.toFixed(3), 'blender', toWorld(cx, cy, d).map(v => v.toFixed(3)).join(','));
}
// --height x,y : highest painted surface on the vertical line through (x, y) that is visible (depth match within 0.05)
if (args[0] === '--height') for (const a of args.slice(1)) {
  const [x, y] = a.split(',').map(Number); let found = null;
  for (let z = 4; z >= -0.5; z -= 0.01) {
    const c = toCam([x, y, z]); const px = Math.round((c[0] / ow + 0.5) * W), py = Math.round((0.5 - c[1] / oh) * H);
    if (Math.abs(depthAt(px, py) - -c[2]) < 0.04) { found = z; break; }
  }
  console.log('height at', a, found === null ? 'hidden' : found.toFixed(2));
}
