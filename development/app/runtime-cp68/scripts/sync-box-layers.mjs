// UI6b: copies the music box's inside (the modeller's layered renders) into the app, in one command:
//   node scripts/sync-box-layers.mjs [source-layers-dir]
// Source (default): outputs/koyoi-2.0-model/box-v1/layers/{1x,2x}/*.webp + manifest.json (read-only there).
// Target: public/ui2/box/{1x,2x}/ (the room, fetched lazily by src/ui2/box-room.mjs) and the console crank sprites
// public/ui2/crank-{boss,arm}.webp (1x) + public/ui2/hd/crank-{boss,arm}.webp (2x). Only the WebP files that the
// manifest names are copied (no PNG, no beauty renders); stale files in public/ui2/box/ are removed.
import {copyFile,mkdir,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const app=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const src=resolve(process.argv[2]||resolve(app,'../../../outputs/koyoi-2.0-model/box-v1/layers'));
const out=resolve(app,'public/ui2/box');
if(!existsSync(resolve(src,'manifest.json')))throw Error('no manifest.json in '+src);
const manifest=JSON.parse(await readFile(resolve(src,'manifest.json'),'utf8'));
const names=new Set(manifest.layers.flatMap(l=>l.files));
let bytes={'1x':0,'2x':0},count=0;
for(const set of ['1x','2x']){
 const dir=resolve(out,set);await mkdir(dir,{recursive:true});
 for(const f of await readdir(dir))if(!names.has(f.replace(/\.webp$/,'')))await rm(resolve(dir,f));
 for(const n of names){const from=resolve(src,set,n+'.webp');if(!existsSync(from))throw Error('missing '+from);await copyFile(from,resolve(dir,n+'.webp'));bytes[set]+=(await readFile(from)).length;count++;}
}
await writeFile(resolve(out,'manifest.json'),JSON.stringify(manifest));
for(const f of manifest.crank?.files||[]){
 await copyFile(resolve(src,'1x',f+'.webp'),resolve(app,'public/ui2',f+'.webp'));
 await copyFile(resolve(src,'2x',f+'.webp'),resolve(app,'public/ui2/hd',f+'.webp'));
}
console.log(`box layers: ${count} files (1x ${(bytes['1x']/1e6).toFixed(2)} MB, 2x ${(bytes['2x']/1e6).toFixed(2)} MB) + manifest + crank sprites -> ${out}`);
