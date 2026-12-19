// Tiny static server for local testing. Serves ROOT (default: development/app, so the prototype lives at the
// sub-path /layer-proto/). Test-only extra: POST /__save?name=x&w=&h=&flip=1 with raw RGBA bytes writes a PNG into
// OUT_DIR; POST /__log?name=x with JSON writes x.json. Both endpoints exist only in this dev tool, never in the page.
import { createServer } from 'node:http';
import { readFile, stat, writeFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { encodePNG } from './png.mjs';

const ROOT = process.env.ROOT || new URL('../../', import.meta.url).pathname;
const OUT = process.env.OUT_DIR || new URL('../../../../outputs/koyoi-2.0-frontend/layer-proto/', import.meta.url).pathname;
const PORT = +(process.env.PORT || 4371);
const TYPES = { '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.glb': 'model/gltf-binary', '.css': 'text/css' };

function body(req) { return new Promise((res, rej) => { const parts = []; req.on('data', d => parts.push(d)); req.on('end', () => res(Buffer.concat(parts))); req.on('error', rej); }); }

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'POST' && url.pathname === '/__save') {
      const b = await body(req); const w = +url.searchParams.get('w'), h = +url.searchParams.get('h');
      const name = url.searchParams.get('name').replace(/[^\w.-]/g, '_');
      let data = new Uint8Array(b.buffer, b.byteOffset, b.length);
      if (url.searchParams.get('flip') === '1') { const f = new Uint8Array(data.length), s = w * 4; for (let y = 0; y < h; y++) f.set(data.subarray((h - 1 - y) * s, (h - y) * s), y * s); data = f; }
      // drop alpha (canvas is opaque)
      const rgb = new Uint8Array(w * h * 3); for (let i = 0, j = 0; i < data.length; i += 4, j += 3) { rgb[j] = data[i]; rgb[j + 1] = data[i + 1]; rgb[j + 2] = data[i + 2]; }
      const dir = join(OUT, url.searchParams.get('dir') || 'shots'); await mkdir(dir, { recursive: true });
      encodePNG(join(dir, name + '.png'), w, h, 3, rgb);
      res.writeHead(200).end('ok'); console.log('[save]', name, w, h); return;
    }
    if (req.method === 'POST' && url.pathname === '/__log') {
      const b = await body(req); const name = url.searchParams.get('name').replace(/[^\w.-]/g, '_');
      await mkdir(join(OUT, 'raw'), { recursive: true }); await writeFile(join(OUT, 'raw', name + '.json'), b);
      res.writeHead(200).end('ok'); console.log('[log]', name, b.length > 400 ? b.length + ' bytes' : b.toString()); return;
    }
    let p = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
    let f = join(ROOT, p);
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    let s = await stat(f).catch(() => null);
    if (s && s.isDirectory()) { f = join(f, 'index.html'); s = await stat(f).catch(() => null); }
    if (!s) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'content-length': s.size, 'cache-control': 'no-store' });
    res.end(await readFile(f));
  } catch (e) { console.error(e); res.writeHead(500).end(String(e)); }
}).listen(PORT, '127.0.0.1', () => console.log('serving', ROOT, 'on http://127.0.0.1:' + PORT + '/layer-proto/'));
