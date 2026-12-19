// node tools/montage.mjs out.png cols scale a.png b.png ...  (box-downsampled grid of screenshots, for review)
import { decodePNG, encodePNG } from './png.mjs';
const [out, cols, scale, ...files] = process.argv.slice(2); const C = +cols, S = +scale;
const imgs = files.map(f => decodePNG(f)); const w = Math.floor(imgs[0].w / S), h = Math.floor(imgs[0].h / S);
const R = Math.ceil(imgs.length / C), o = new Uint8Array(C * w * R * h * 3);
imgs.forEach((im, k) => { const ox = (k % C) * w, oy = Math.floor(k / C) * h;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { let s = 0; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) s += im.data[((y * S + j) * im.w + x * S + i) * im.ch + c]; o[((oy + y) * C * w + ox + x) * 3 + c] = s / (S * S); } });
encodePNG(out, C * w, R * h, 3, o);
