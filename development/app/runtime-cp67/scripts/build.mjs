import './prepare-stages.mjs';
import {footprintHash} from '../src/town-footprint.mjs';
import {constants} from 'node:fs';
import{mkdir,copyFile,link,readFile,readdir,rm,writeFile}from'node:fs/promises';import{resolve,dirname}from'node:path';import{fileURLToPath}from'node:url';import{execFileSync}from'node:child_process';
await import('./prepare-assets.mjs');
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),dist=resolve(root,'dist');
const stageSites=JSON.parse(await readFile(resolve(root,'public/assets/stage-sites.json'),'utf8'));
if(footprintHash!==stageSites.hash)throw Error('Rebuild the measured cabinet and weather columns with fit-p3.mjs');
await rm(dist,{recursive:true,force:true});await mkdir(dist,{recursive:true});
async function copyTree(from,to,shareAssets=false){
 await mkdir(to,{recursive:true});
 for(const entry of await readdir(from,{withFileTypes:true})){
  const source=resolve(from,entry.name),target=resolve(to,entry.name);
  if(entry.isDirectory())await copyTree(source,target,shareAssets);
  else if(shareAssets&&!entry.name.endsWith('.html')){
   // Both paths are in CP64. The build recreates dist and never rewrites these payloads.
   await link(source,target);
  }else await copyFile(source,target,constants.COPYFILE_FICLONE);
 }
}
const criticalCSS=await readFile(resolve(root,'src/style.css'),'utf8');
await writeFile(resolve(dist,'index.html'),(await readFile(resolve(root,'index.html'),'utf8')).replace('<link rel="stylesheet" href="/src/style.css">',()=>'<style id="town-style">'+criticalCSS+'</style>').replaceAll('href="/src/','href="./src/').replaceAll('href="/assets/','href="./assets/').replaceAll('src="/src/','src="./src/').replaceAll('"/vendor/','"./vendor/').replace('<script type="module"','<script>window.BORROWED_WIND_STATIC=true;</script><script type="module"'));await copyTree(resolve(root,'src'),resolve(dist,'src'));await copyTree(resolve(root,'public/assets'),resolve(dist,'assets'),true);await copyTree(resolve(root,'public/ui2'),resolve(dist,'ui2'));await copyTree(resolve(root,'public/plates'),resolve(dist,'plates'),true);await copyTree(resolve(root,'public/film'),resolve(dist,'film'),true);for(const f of await readdir(resolve(dist,'plates')))if(f.startsWith('preview_'))await rm(resolve(dist,'plates',f),{force:true});
const mainPath=resolve(dist,'src/main.mjs');await writeFile(mainPath,(await readFile(mainPath,'utf8')).replaceAll("'/assets/","'./assets/").replaceAll("'/vendor/","'./vendor/"));
const three=resolve(root,'node_modules/three'),seen=new Set();async function dependency(file){file=resolve(file);if(seen.has(file))return;seen.add(file);const rel=file.slice(three.length+1),to=resolve(dist,'vendor/three',rel);await mkdir(dirname(to),{recursive:true});await copyFile(file,to);const source=await readFile(file,'utf8');for(const m of source.matchAll(/(?:from\s*|import\s*)['"]([^'"]+)['"]/g)){const spec=m[1];if(spec.startsWith('.'))await dependency(resolve(dirname(file),spec));else if(spec==='three')await dependency(resolve(three,'build/three.module.js'));}}
await dependency(resolve(three,'build/three.module.js'));for(const f of await readdir(resolve(root,'src'))){if(!f.endsWith('.mjs'))continue;execFileSync(process.execPath,['--check',resolve(root,'src',f)]);const s=await readFile(resolve(root,'src',f),'utf8');for(const m of s.matchAll(/from\s*['"]three\/addons\/([^'"]+)['"]/g))await dependency(resolve(three,'examples/jsm',m[1]));}
await copyTree(resolve(three,'examples/jsm/libs/draco/gltf'),resolve(dist,'vendor/three/examples/jsm/libs/draco/gltf'));await copyFile(resolve(three,'LICENSE'),resolve(dist,'vendor/three/LICENSE'));console.log(`Built local static preview. ${seen.size} dependency modules; API proxy and private files excluded.`);

for(const name of ['动作总表.html','review.html']){const file=resolve(dist,'assets',name);try{await writeFile(file,(await readFile(file,'utf8')).replaceAll('http://127.0.0.1:4240/','../'));}catch{}}
