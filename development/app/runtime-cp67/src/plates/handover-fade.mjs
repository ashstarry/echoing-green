// PL5 item 4: nothing may differ at the first live frame except what the film cannot contain. The film is rendered
// from the town's own first-visit state (town.glb nodes), so what the page builds at runtime outside town.glb (street
// pennants and ropes, garland posts, streamers, craft props, the welcome door ...) and the sky things (the lid's moon
// and stars, the paper birds, the little cloud) are not in its last frame. On a first visit they come out after the
// hand-over: the dressing fades in over DRESS_MS starting DRESS_DELAY after it, the sky things over SKY_MS.
// Returning visitors and Skip get the film's soft 1.1 s cross-fade instead (film.mjs), with everything already there.
//
// A fade needs blending, and turning `transparent` on recompiles a program. So the faded meshes get transparent
// clones of their materials a few frames after start (compiled behind the film, at opacity 1), go to opacity 0 at the
// hand-over, ease in, and get their original materials back at the end (compiled before the swap).
const DRESS_DELAY=300,DRESS_MS=1000,SKY_MS=1500;
const ease=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
const drawable=o=>o.isMesh||o.isLine||o.isPoints||o.isSprite;
// PL5b item 5: Material.clone() does not carry the instance's shader hooks (snow cover, plate light, lantern warmth,
// steam ...). Every hook in the page only adds shared uniform objects / constants to the shader, none keeps the shader
// it is handed, so the clone can share them: the faded dressing keeps snowing / plate-lit during the fade.
function keepHooks(m,c){if(Object.hasOwn(m,'onBeforeCompile'))c.onBeforeCompile=m.onBeforeCompile;if(Object.hasOwn(m,'customProgramCacheKey'))c.customProgramCacheKey=m.customProgramCacheKey;}
function shown(o){for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;}

export function createHandoverFade({scene,asset,entities,lid,film=globalThis.window?.koyoiFilm,now=()=>performance.now()}){
 const stats={state:'off',dressing:0,sky:0,swapped:0};
 if(!film||film.state?.().handed)return {frame(){},stats:()=>({...stats})};
 const inAsset=o=>{for(let p=o;p;p=p.parent)if(p===asset)return true;return false;};
 const skyRoots=[...(lid?.items||[]),...[...entities].filter(([id])=>/^bird\./.test(id)||id==='weather.cp02_paper_cloud').map(([,o])=>o)];
 let groups=null,t0=null,soft=false,frames=0;
 const clones=new Map();
 function prepare(){
  const sky=new Set();for(const r of skyRoots)r.traverse(o=>{if(drawable(o))sky.add(o);});
  const dressing=new Set();
  // the merged part batches (part-batches.mjs) draw residents, animals, trams, bicycles and birds from outside the asset:
  // those are in the film (residents, trams ...) and stay; the birds' own batch comes out with the sky
  scene.traverse(o=>{if(!drawable(o)||o.userData.plate||sky.has(o)||inAsset(o)||!shown(o))return;
   if(o.userData.perf2Batch){if(/bird/i.test(o.name))sky.add(o);return;}dressing.add(o);});
  groups=[{list:[...dressing],delay:DRESS_DELAY,ms:DRESS_MS,meshes:[]},{list:[...sky],delay:0,ms:SKY_MS,meshes:[]}];
  for(const g of groups)for(const o of g.list){
   const mats=[].concat(o.material).filter(Boolean);if(!mats.length)continue;
   const copy=mats.map(m=>{if(!clones.has(m)){const c=m.clone();keepHooks(m,c);c.transparent=true;c.userData={...m.userData,handoverFade:true};clones.set(m,{clone:c,opacity:m.opacity??1});}return clones.get(m).clone;});
   g.meshes.push({o,orig:o.material,copy:Array.isArray(o.material)?copy:copy[0],base:mats.map(m=>clones.get(m).opacity)});
   o.material=Array.isArray(o.material)?copy:copy[0];stats.swapped++;
  }
  stats.dressing=groups[0].meshes.length;stats.sky=groups[1].meshes.length;stats.state='armed';
 }
 function restore(){for(const g of groups||[])for(const e of g.meshes)e.o.material=e.orig;groups=null;stats.state='done';}
 film.handedOver?.then(()=>{if(!groups)return;soft=!!film.state?.().soft;if(soft){restore();stats.state='soft';return;}t0=now();set(0);stats.state='fading';});
 function set(at){
  let finished=true;
  for(const g of groups){const u=ease((at-g.delay)/g.ms);if(u<1)finished=false;
   for(const e of g.meshes){const cs=[].concat(e.copy);cs.forEach((c,i)=>{c.opacity=e.base[i]*u;});}}
  return finished;
 }
 return {
  frame(){
   if(stats.state==='off'&&++frames>=3){prepare();return;}
   if(stats.state!=='fading')return;
   if(set(now()-t0))restore();
  },
  stats:()=>({...stats,t:t0==null?null:Math.round(now()-t0)}),
 };
}
