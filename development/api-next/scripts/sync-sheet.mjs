// Run from the release checkout before packaging the standalone worker source.
import {readFile,writeFile,mkdir,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root=new URL('../../app/runtime-cp67/',import.meta.url);
const output=new URL('../server/sheet/',import.meta.url);
const manifest=new URL('../server/sheet-manifest.json',import.meta.url);
const digest=async name=>createHash('sha256').update(await readFile(new URL(name,output))).digest('hex');
try{await access(new URL('decision-api.mjs',root));}
catch(error){
 if(error.code!=='ENOENT'||!process.argv.includes('--build'))throw error;
 const hashes=JSON.parse(await readFile(manifest));
 for(const [name,hash] of Object.entries(hashes))if(await digest(name)!==hash)throw Error('Stale compiler module '+name);
 console.log('Verified bundled sheet compiler.');process.exit(0);
}
const {contract,MODEL}=await import(new URL('decision-api.mjs',root));
const {objectCatalog}=await import(new URL('src/object-actions.mjs',root));
await mkdir(output,{recursive:true});
const seen=new Set();
async function copyModule(name){
 if(seen.has(name))return;
 seen.add(name);
 const source=await readFile(new URL('src/'+name,root),'utf8');
 for(const match of source.matchAll(/from\s*['"]\.\/([^'"]+\.mjs)['"]/g))await copyModule(match[1]);
 await writeFile(new URL(name,output),source);
}
await copyModule('sheet-compiler.mjs');
const registry=JSON.parse(await readFile(new URL('public/assets/runtime-registry.json',root)));
const data={contract,model:MODEL,registry:{entities:registry.entities.map(({id})=>({id}))},selectedCatalog:
 Object.fromEntries(Object.entries(objectCatalog(registry)).map(([id,o])=>[id,{id,actions:o.actions.map(({id,label})=>({id,label}))}]))};
await writeFile(new URL('data.json',output),JSON.stringify(data));
const hashes={};
for(const name of [...seen,'data.json'].sort())hashes[name]=await digest(name);
await writeFile(manifest,JSON.stringify(hashes,null,2)+'\n');
