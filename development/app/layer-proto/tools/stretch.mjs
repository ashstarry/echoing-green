// node tools/stretch.mjs a.png b.png out.png x y w h gain : side-by-side contrast-stretched crops (a | b), for banding checks
import { decodePNG, encodePNG } from './png.mjs';
const [a, b, out, x, y, w, h, gain = 6] = process.argv.slice(2);
const A = decodePNG(a), B = decodePNG(b); const X = +x, Y = +y, W = +w, H = +h, G = +gain;
// centre each channel on the reference crop's median, then amplify differences around mid grey
const mn = [0, 1, 2].map(c => { const v = []; for (let j = 0; j < H; j += 4) for (let i = 0; i < W; i += 4) v.push(B.data[((Y + j) * B.w + X + i) * B.ch + c]); v.sort((p, q) => p - q); return v[v.length >> 1] - 128 / G; });
const o = new Uint8Array(W * 2 * H * 3);
for (const [k, I] of [[0, A], [1, B]]) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) for (let c = 0; c < 3; c++)
  o[(j * W * 2 + k * W + i) * 3 + c] = Math.max(0, Math.min(255, (I.data[((Y + j) * I.w + X + i) * I.ch + c] - mn[c]) * G));
encodePNG(out, W * 2, H, 3, o); console.log('min', mn);
