// Compare the browser composite (shots/match-composite.png, read back with readPixels at 2560x1440) with
// beauty_static.png. Writes shots/match-reference.png (RGB copy), shots/match-diff.png (|diff| x 8) and raw/match.json.
import { decodePNG, encodePNG } from './png.mjs';
import { writeFileSync } from 'node:fs';
const OUT = new URL('../../../../outputs/koyoi-2.0-frontend/layer-proto/', import.meta.url).pathname;
const A = new URL('../assets/', import.meta.url).pathname;
const compPath = process.argv[2] || OUT + 'shots/match-composite.png';
const tag = process.argv[3] || '';
const comp = decodePNG(compPath);
const ref = decodePNG(A + 'beauty_static.png');
if (comp.w !== ref.w || comp.h !== ref.h) throw new Error('size mismatch');
const N = ref.w * ref.h;
const refRGB = new Uint8Array(N * 3), diff = new Uint8Array(N * 3);
const sum = [0, 0, 0], hist = new Array(256).fill(0); let max = 0, over3 = 0, over8 = 0;
// dark blue region: reference luminance < 70/255 and blue the largest channel
const dark = { n: 0, sum: [0, 0, 0], max: 0 };
const big = []; // locations of large errors (for the report)
for (let i = 0; i < N; i++) {
  let pmax = 0;
  const r = ref.data[i * ref.ch], g = ref.data[i * ref.ch + 1], b = ref.data[i * ref.ch + 2];
  const isDark = (0.2126 * r + 0.7152 * g + 0.0722 * b) < 70 && b >= r && b >= g;
  if (isDark) dark.n++;
  for (let c = 0; c < 3; c++) {
    const rv = ref.data[i * ref.ch + c], cv = comp.data[i * comp.ch + c], e = Math.abs(rv - cv);
    refRGB[i * 3 + c] = rv; diff[i * 3 + c] = Math.min(255, e * 8);
    sum[c] += e; hist[e]++; pmax = Math.max(pmax, e);
    if (isDark) { dark.sum[c] += e; dark.max = Math.max(dark.max, e); }
  }
  max = Math.max(max, pmax); if (pmax > 3) over3++; if (pmax > 8) over8++;
  if (pmax > 24 && big.length < 2000) big.push([i % ref.w, Math.floor(i / ref.w), pmax]);
}
if (!tag) { encodePNG(OUT + 'shots/match-reference.png', ref.w, ref.h, 3, refRGB); encodePNG(OUT + 'shots/match-diff.png', ref.w, ref.h, 3, diff); }
const res = {
  size: [ref.w, ref.h],
  maePerChannel: sum.map(s => +(s / N).toFixed(4)),
  maxAbs: max,
  pixelsOver3: over3, pixelsOver3Pct: +(100 * over3 / N).toFixed(3),
  pixelsOver8: over8, pixelsOver8Pct: +(100 * over8 / N).toFixed(3),
  histogram0to10: hist.slice(0, 11).map(v => +(100 * v / (N * 3)).toFixed(3)),
  darkBlue: { pixels: dark.n, maePerChannel: dark.sum.map(s => +(s / Math.max(1, dark.n)).toFixed(4)), maxAbs: dark.max },
  sampleLargeErrors: big.slice(0, 40),
};
writeFileSync(OUT + 'raw/match' + tag + '.json', JSON.stringify(res, null, 1));
console.log(JSON.stringify(res, null, 1));
