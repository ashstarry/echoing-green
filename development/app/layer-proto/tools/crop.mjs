// node tools/crop.mjs in.png out.png x y w h [scale]   (nearest-neighbour upscale for inspection)
import { decodePNG, encodePNG } from './png.mjs';
const [inp, out, x, y, w, h, s = 1] = process.argv.slice(2);
const img = decodePNG(inp); const X = +x, Y = +y, Wd = +w, Ht = +h, S = +s;
const o = new Uint8Array(Wd * S * Ht * S * 3);
for (let j = 0; j < Ht * S; j++) for (let i = 0; i < Wd * S; i++) {
  const sx = Math.min(img.w - 1, X + Math.floor(i / S)), sy = Math.min(img.h - 1, Y + Math.floor(j / S));
  for (let c = 0; c < 3; c++) o[(j * Wd * S + i) * 3 + c] = img.data[(sy * img.w + sx) * img.ch + c];
}
encodePNG(out, Wd * S, Ht * S, 3, o);
