// PL5: loading order. The page used to fetch its parts one after another (registry, navigation data, town.glb,
// actors-hd.glb, then the plates), each waiting for the last to be parsed. In plate mode what the hand-over picture
// needs (town.glb, the actors, the plates) is requested from the boot script, four at a time (so the opening film's
// own stream keeps a connection), and the loaders take their bytes from here. A successful file is fetched once: take() hands
// each response over exactly once (a load that finds nothing here fetches normally).
const pending=new Map(),queue=[];let inFlight=0;const MAX=4;
const BASE=new URL('../../',import.meta.url).href,PLATES=BASE+'plates/';
export const HI_GROUPS=['sky','win','tree','tea','west','station','garden','hill'],LO_GROUPS=['key','fill','box'],EXTRA_GROUPS=['sunL','sunH','pit'];
export const depthFile=f=>f.replace(/\.png$/,'.webp');
function pump(){while(inFlight<MAX&&queue.length){const e=queue.shift();if(e.started)continue;run(e);}}
function run(e){e.started=true;inFlight++;e.start();e.p.catch(()=>{}).finally(()=>{inFlight--;pump();});}
// Keep retries inside the same queue slot and promise. Only static
// assets use this code; in particular never retry a submitted decision.
export async function readSceneAsset(url,kind='blob',request=fetch,wait=ms=>new Promise(ok=>setTimeout(ok,ms))){
 for(let attempt=0;attempt<=2;attempt++){
  try{
   const res=await request(url,attempt?{priority:'high',cache:'reload'}:{priority:'high'});
   if(res.ok){
    if(kind==='buffer')return await res.arrayBuffer();
    if(kind==='json')return await res.json();
    return await res.blob();
   }
   const temporary=res.status===408||res.status>=500&&res.status<=599;
   if(!temporary||attempt===2)throw new Error('Asset '+res.status+': '+url);
   await res.body?.cancel?.().catch(()=>{});
  }catch(err){
   if(attempt===2||!(err instanceof TypeError||err?.name==='NetworkError'))throw err;
  }
  await wait(attempt===0?220:700);
 }
}
export function prefetch(url,kind='blob'){
 const key=new URL(url,location.href).href;if(pending.has(key))return pending.get(key).p||Promise.resolve(null);
 let start;const gate=new Promise(r=>start=r);
 const p=gate.then(()=>readSceneAsset(key,kind));
 p.catch(()=>{});const e={p,kind,start,started:false};pending.set(key,e);queue.push(e);pump();return p;
}
// The prefetched body of url (blob, buffer or json), started at once if it was still queued; null if it was never
// requested here (the caller fetches it itself, and it is then never prefetched). Each body is handed over once.
export function take(url){
 const key=new URL(url,location.href).href,e=pending.get(key);
 pending.set(key,{p:null,taken:true});
 if(!e||e.taken)return null;
 if(!e.started){e.started=true;e.start();}   // jumps the queue (outside the four slots)
 return e.p;
}
export const prefetchStats=()=>({waiting:[...pending.values()].filter(e=>!e.taken).length,queued:queue.filter(e=>!e.started).length,inFlight});
// everything the first live frame needs, biggest pieces first: the model, the plates (albedo, depth, normal and the
// 'hi'/'lo' light layers of the four sets, LUT, jacks, box parts), the HD actors. The sun and workshop layers
// ('extra') are not requested: they load only when their weight leaves zero.
export async function prefetchFirstFrame(){
 prefetch(BASE+'assets/town.glb','buffer');
 const manifest=await prefetch(PLATES+'manifest.json','json');if(!manifest)return 0;const files=['lut.png'];
 for(const name of ['S','BG','P','W']){const set=manifest.sets[name];files.push(set.files.albedo);if(name!=='P')files.push(depthFile(set.files.depth));if(name==='S')files.push(set.files.normal);
  for(const g of manifest.groups)if(set.layers[g]&&(HI_GROUPS.includes(g)||LO_GROUPS.includes(g)))files.push(set.layers[g].file);}
 prefetch(PLATES+'actors-hd.glb','buffer');prefetch(PLATES+'actors-hd.json','json');
 for(const f of files)prefetch(PLATES+f);
 prefetch(PLATES+'jacks.json','json');prefetch(PLATES+'box-parts.json','json');
 return files.length+5;
}
