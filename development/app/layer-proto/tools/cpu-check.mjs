// CPU reference of the composite: decode layers, sum, apply lut.png (both row orders), compare with beauty_static.png.
// Usage: node tools/cpu-check.mjs assets/
import { decodePNG } from './png.mjs';
import { readFileSync } from 'node:fs';
const A = process.argv[2] || new URL('../assets/', import.meta.url).pathname;
const meta = JSON.parse(readFileSync(A + '/layers.json'));
const beauty = decodePNG(A + '/beauty_static.png');
console.log('beauty', beauty.w, beauty.h, 'ch', beauty.ch, 'depth', beauty.depth, 'chunks', [...new Set(beauty.chunks)].join(','));
if (beauty.ch === 4) { let mn = 255, mx = 0; for (let i = 3; i < beauty.data.length; i += 4) { mn = Math.min(mn, beauty.data[i]); mx = Math.max(mx, beauty.data[i]); } console.log('beauty alpha range', mn, mx); }
const W = beauty.w, H = beauty.h, N = W * H;
const sum = new Float32Array(N * 3);
for (const g of meta.groups) {
  const L = meta.layers[g]; const img = decodePNG(A + '/' + L.file);
  if (img.w !== W || img.h !== H) throw new Error('size mismatch ' + g);
  let sat = 0;
  for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) { const v = img.data[i * img.ch + c]; if (v === 255) sat++; const f = v / 255; sum[i * 3 + c] += f * f * L.scale; }
  console.log('layer', g, 'chunks', [...new Set(img.chunks)].join(','), 'saturated(255) channel-samples', sat, (100 * sat / (N * 3)).toFixed(3) + '%');
}
const lut = decodePNG(A + '/lut.png');
console.log('lut', lut.w, lut.h, lut.ch, [...new Set(lut.chunks)].join(','));
function lutAt(x, y, c) { return lut.data[(y * lut.w + x) * lut.ch + c]; }
// trilinear lookup; flip=true means g row index counted from the BOTTOM of the file
function apply(r, g, b, flip, out) {
  const t = [r, g, b].map(v => Math.cbrt(Math.min(Math.max(v / 16, 0), 1)) * 31);
  const [tr, tg, tb] = t;
  const r0 = Math.floor(tr), g0 = Math.floor(tg), b0 = Math.floor(tb);
  const r1 = Math.min(r0 + 1, 31), g1 = Math.min(g0 + 1, 31), b1 = Math.min(b0 + 1, 31);
  const fr = tr - r0, fg = tg - g0, fb = tb - b0;
  const row = gi => flip ? 31 - gi : gi;
  for (let c = 0; c < 3; c++) {
    const s = (bi) => {
      const x0 = r0 + bi * 32, x1 = r1 + bi * 32;
      const a = lutAt(x0, row(g0), c) * (1 - fr) + lutAt(x1, row(g0), c) * fr;
      const d = lutAt(x0, row(g1), c) * (1 - fr) + lutAt(x1, row(g1), c) * fr;
      return a * (1 - fg) + d * fg;
    };
    out[c] = s(b0) * (1 - fb) + s(b1) * fb;
  }
}
// grey ramp check: neutral grey linear values through both orientations
console.log('grey ramp (linear -> display) rowsFromTop vs rowsFromBottom:');
const o = [0, 0, 0];
for (const v of [0.001, 0.01, 0.05, 0.18, 0.5, 1, 4]) { apply(v, v, v, false, o); const a = o.map(Math.round); apply(v, v, v, true, o); console.log(' ', v, a.join('/'), '|', o.map(Math.round).join('/')); }
for (const flip of [false, true]) {
  let err = [0, 0, 0], maxe = 0, over3 = 0;
  for (let i = 0; i < N; i++) {
    apply(sum[i * 3], sum[i * 3 + 1], sum[i * 3 + 2], flip, o);
    for (let c = 0; c < 3; c++) { const e = Math.abs(Math.round(o[c]) - beauty.data[i * beauty.ch + c]); err[c] += e; maxe = Math.max(maxe, e); if (e > 3) over3++; }
  }
  console.log(flip ? 'g counted from BOTTOM row of file' : 'g counted from TOP row of file', 'MAE per channel', err.map(e => (e / N).toFixed(3)).join(' '), 'max', maxe, '>3 samples', over3);
}
