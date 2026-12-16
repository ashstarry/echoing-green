import {carvedFoxHead} from './fox-carving.mjs';
import {dressResident} from './paper-residents.mjs';
import {bambooCrook} from './parasol.mjs';
import {canopy as parasol} from './folding-umbrella.mjs';
// PL1 (lead's addition): higher-detail geometry for the live entities (public/plates/actors-hd.glb). Each HD mesh
// carries extras.batch_key equal to a batch of town.glb and lives in the same local frame, with per-vertex colours
// and a finish named by its material ("HD figure paint", "HD enamel", ..., "HD glow <name>"). Only the geometry
// (and the material, by finish) is swapped: node names, pivots, extras and every piece of logic stay.
import * as THREE from 'three';
import {PLATE_BASE} from './plate-assets.mjs';
import {take} from './prefetch.mjs';

export const LIVE_ALBEDO={'boat.pond_boat':.52};
// PL5c item 1: the kite's diamond is one open sheet of paper whose front faces away from the fixed view (the film draws
// it from both sides); these entities get every triangle a reversed twin with the opposite normal, so the sheet is drawn
// and lit from whichever side the camera sees
export const TWO_SIDED=['kite.plaza_kite'];
export function twoSided(g){
 const src=g.index?g.toNonIndexed():g.clone(),n=src.attributes.position.count,out=new THREE.BufferGeometry();
 for(const [name,a] of Object.entries(src.attributes)){const w=a.itemSize,arr=new a.array.constructor(n*2*w);arr.set(a.array);
  for(let t=0;t<n;t+=3)for(const [k,from] of [[0,t],[1,t+2],[2,t+1]])for(let c=0;c<w;c++)arr[(n+t+k)*w+c]=(name==='normal'?-1:1)*a.array[from*w+c];
  out.setAttribute(name,new THREE.BufferAttribute(arr,w,a.normalized));}
 out.userData={...g.userData,twoSided:true};return out;
}
// a standard material whose emitted light is its vertex colour. A class, not an instance hook: the page copies
// glowing materials (life-view, the hand-over fade) and Material.clone() keeps the class but drops instance hooks
class SelfLit extends THREE.MeshStandardMaterial{
 onBeforeCompile(sh){sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance*=vColor.rgb;');}
 customProgramCacheKey(){return 'hd-self-lit';}
}
export async function swapHDActors({loader,asset,live}){
 const glb=take(PLATE_BASE+'actors-hd.glb'),json=take(PLATE_BASE+'actors-hd.json');
 const [gltf,spec]=await Promise.all([glb?glb.then(b=>loader.parseAsync(b,PLATE_BASE)):loader.loadAsync(PLATE_BASE+'actors-hd.glb'),json||fetch(PLATE_BASE+'actors-hd.json').then(r=>r.json())]);
 const hd=new Map();gltf.scene.traverse(o=>{if(o.userData.batch_key)hd.set(o.userData.batch_key,o);});
 // lead (owner's review: "the tram's windows look fake, the whole tram looks fake"): the tin tram rebuilt
 // (outputs/koyoi-2.0-model/tram-v2): its batches replace those of actors-hd.glb. Its finishes may be self-lit (the
 // car's interior carries its lamps' ray-traced light per vertex and shows it as its own light) or clear (the panes).
 // ?tram=old keeps the old tram; ?tramlit=k scales the interior's light, ?tramglass=opacity the panes, ?tramglow=k their own amber
 const tq=new URLSearchParams(globalThis.location?.search||'');
 let tramSpec=null;
 if(tq.get('tram')!=='old')try{
  const [tg,tj]=await Promise.all([loader.loadAsync(PLATE_BASE+'tram-hd.glb'),fetch(PLATE_BASE+'tram-hd.json').then(r=>r.json())]);
  tg.scene.traverse(o=>{if(o.userData.batch_key)hd.set(o.userData.batch_key,o);});tramSpec=tj;
 }catch(e){console.warn('tram-hd not loaded: the old tram stays',e);}
 const finishes=new Map();
 function finish(name){
  if(finishes.has(name))return finishes.get(name);
  const f=tramSpec?.finishes?.[name]||spec.finishes[name]||{roughness:.7,metallic:0};
  const m=new (f.selfLit?SelfLit:THREE.MeshStandardMaterial)({name:'HD '+name,vertexColors:true,roughness:f.roughness,metalness:f.metallic});
  m.userData.clearcoat=f.clearcoat||0;
  if(tramSpec?.finishes?.[name])m.userData.plNoPond=true;
  // a finish may carry a tint (the body's enamel under the page's light, matched to the film's tram); ?tramtint=r,g,b
  if(f.tint){const t=tq.get('tramtint')?tq.get('tramtint').split(',').map(Number):f.tint;m.color.setRGB(t[0],t[1],t[2]);}
  // shown by its own stored light: no paint for the town's light to fall on, the vertex colour is what it emits
  if(f.selfLit){m.color.setRGB(0,0,0);m.emissive.setRGB(1,1,1);m.emissiveIntensity=f.selfLit*(name==='tram lit'?+(tq.get('tramlit')??1):name==='tram glass'?+(tq.get('tramglow')??1):1);m.userData.selfLit=true;}
  if(f.opacity!=null){m.transparent=true;m.opacity=name==='tram glass'?+(tq.get('tramglass')??f.opacity):f.opacity;m.depthWrite=false;}
  finishes.set(name,m);return m;
 }
 // Tint both faces of the same crease together. The hash depends on
 // object-space vertex coordinates, so a moving puppet carries its paint.
 function dryPigment(g){
  const {position:p,color:c,normal:n}=g.attributes;
  if(!p||!c||!n)return;
  for(let i=0;i<p.count;i++){
   const x=Math.round(p.getX(i)*1100),y=Math.round(p.getY(i)*1100),z=Math.round(p.getZ(i)*1100);
   let h=Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791);
   h=Math.imul(h^(h>>>16),0x7feb352d);
   const grain=((h>>>0)/4294967296-.5)*.105;
   const tooth=1+grain+.035*n.getY(i);
   const fleck=Math.max(0,grain-.026)*.65;
   c.setXYZ(i,Math.min(1,c.getX(i)*tooth+fleck),Math.min(1,c.getY(i)*tooth+fleck*.78),Math.min(1,c.getZ(i)*tooth+fleck*.52));
  }
 }
 const painted=new WeakSet();
 let faceFinish=null;
 const coats=new Map();
 function clothFor(mat){
  if(!coats.has(mat)){
    const cloth=mat.clone();
    cloth.name='HD tailored coat';
    cloth.roughness=.88;cloth.userData.clearcoat=.035;
    coats.set(mat,cloth);
  }
  return coats.get(mat);
 }
 const prims=o=>o.isMesh?[o]:o.children.filter(c=>c.isMesh);
 const report={droppedTown:[],swapped:0,trianglesBefore:0,trianglesAfter:0,addedMeshes:0,hiddenMeshes:0,glowReused:0,glowUnmatched:0,unmatchedTown:[],unmatchedHD:[]};
 const tri=g=>(g.index?g.index.count:g.attributes.position.count)/3;
 const seen=new Set();
 asset.traverse(node=>{
  const key=node.userData.batch_key;if(!key)return;
  let e=node;while(e&&!e.userData.entity_id)e=e.parent;const id=e?.userData.entity_id;
  // PL3: the moon and stars are drawn with the box (BG pass, no lights there): they keep their own glowing washi
  if(!id||!live(id)||/^(moon|star)\./.test(id))return;
  const h=hd.get(key);if(!h){report.unmatchedTown.push(key);
   // PL5 item 4: with "variety" every resident is painted in the HD file; a resident batch it leaves out was dropped on
   // purpose (the gardener's old flat paper apron): hide it instead of leaving it floating
   if(spec?.variety===true&&/^resident\./.test(id)){for(const t of prims(node)){t.visible=false;report.hiddenMeshes++;}(report.droppedTown??=[]).push(key);}
   return;}
  seen.add(key);
  const town=prims(node),mine=prims(h);
  const townMats=town.flatMap(t=>[].concat(t.material));
  for(const t of town)report.trianglesBefore+=tri(t.geometry);
  const materialFor=hm=>{
   const name=hm.material.name||'';
   if(name.startsWith('HD glow ')){const want=name.slice(8);const own=townMats.find(m=>(m.name||'').endsWith(want))||townMats.find(m=>m.emissiveIntensity>0&&(m.name||'').replace(/^WEB emissive /,'').startsWith(want));if(own){report.glowReused++;return own;}
    // no glowing material of that name in this batch of town.glb: drawn as matte paint in its vertex colours (see report)
    // no glowing material of that name in this batch of town.glb: a new emissive paper in the primitive's own colour
    report.glowUnmatched++;(report.glowUnmatchedKeys??=new Set()).add(key+' <- '+want);
    const c=hm.geometry.attributes.color,avg=new THREE.Color(1,.7,.4);if(c){let r=0,g=0,b=0;for(let i=0;i<c.count;i++){r+=c.getX(i);g+=c.getY(i);b+=c.getZ(i);}avg.setRGB(r/c.count,g/c.count,b/c.count);}
    return new THREE.MeshStandardMaterial({name:'HD glow '+want,vertexColors:true,emissive:avg,emissiveIntensity:1.2,roughness:.9});}
   return finish(name.replace(/^HD /,''));
  };
  mine.forEach((hm,i)=>{
   let mat=materialFor(hm);
   hm.geometry=dressResident(key,hm.geometry,mat);
   if(id.startsWith('resident.')&&mat.name==='HD figure paint'){
    if(key.endsWith('/anim_head')||/upper_diner_[01]\/pose_(00|06|09|1[2345])$/.test(key)){
     if(!faceFinish){
      faceFinish=mat.clone();faceFinish.name='HD carved linden';
      faceFinish.roughness=.84;faceFinish.userData.clearcoat=.01;
     }
     mat=faceFinish;
    }else if(/\/(anim_(knee|leg|ankle)|event_(ankle|hip|knee)|tap_foot)_/.test(key))mat=clothFor(mat);
   }
   if(key==='part/animal.garden_fox/head'){
    hm.geometry=carvedFoxHead();mat=mat.clone();mat.name='HD fox felt';
   }
   if(key==='entity/umbrella.carried_umbrella/body'){
    hm.geometry=bambooCrook();mat=mat.clone();mat.name='HD wood';
   }
   if(key==='part/umbrella.carried_umbrella/fold_canopy'){
    hm.geometry=parasol(.56,.12,-.15);
    mat=mat.clone();mat.name='HD parasol silk';mat.roughness=.79;mat.flatShading=true;mat.side=THREE.DoubleSide;
   }
   if(!painted.has(hm.geometry)&&!mat.userData.plNoPond&&!mat.userData.selfLit&&
      /paper|figure paint|wood|cloth|fabric|washi|carved linden/i.test(mat.name)){
    dryPigment(hm.geometry);painted.add(hm.geometry);
   }

   if(id.startsWith('resident.')&&mat.name==='HD figure paint'&&
      /\/(body|anim_torso|anim_arm_.*|anim_elbow_.*|pose_05)$/.test(key))mat=clothFor(mat);
   const geo=TWO_SIDED.includes(id)?twoSided(hm.geometry):hm.geometry;report.trianglesAfter+=tri(geo);if(geo!==hm.geometry)report.twoSided=(report.twoSided||0)+1;
   if(i<town.length){const t=town[i];t.geometry=geo;t.material=mat;if(geo.userData.koyoiFold)t.updateMorphTargets();}
   else{const m=new THREE.Mesh(geo,mat);m.name=node.name+'_hd'+i;m.castShadow=town[0].castShadow;m.receiveShadow=town[0].receiveShadow;
    if(node.isMesh)node.add(m);else node.add(m);report.addedMeshes++;}
  });
  for(let i=mine.length;i<town.length;i++){town[i].visible=false;report.hiddenMeshes++;}
  report.swapped++;
 });
 for(const k of hd.keys())if(!seen.has(k))report.unmatchedHD.push(k);
 // PL5 item 9: the boat's hull interior and benches sit in their own shadow in the film (ambient occlusion the live
 // light has no term for); its paint is taken down to match (sRGB mean about 0.73x, measured against the film)
 for(const [id,k] of Object.entries(spec?.variety===true?LIVE_ALBEDO:{})){
  let e=null;asset.traverse(o=>{if(!e&&o.userData.entity_id===id)e=o;});if(!e)continue;const own=new Map();
  e.traverse(o=>{if(!o.isMesh)return;o.material=Array.isArray(o.material)?o.material.map(m=>clone(m)):clone(o.material);});
  function clone(m){if(!own.has(m)){const c=m.clone();c.color.multiplyScalar(k);own.set(m,c);}return own.get(m);}
  (report.albedo??={})[id]=k;
 }
 // lead (owner's review: the film must run into the page without a seam): in the film the tram's lamps shine through its
 // window panes; in the page the panes were lit only from outside and the tram went dull at the hand-over. The
 // panes (the tram's own "HD glass", amber) get the lamp's warm glow of their own. ?trampane=intensity (0 = off)
 {const q=new URLSearchParams(globalThis.location?.search||''),k=+(q.get('trampane')??.2);let pane=null;
  // the film's tram is a warm orange-red lacquer under the station lamps; here the roof takes mostly the cool sky, so the
  // tram's own enamel is warmed a little (its own clone: other enamel things keep theirs). ?enamel=r,g,b
  {const t=(q.get('enamel')||'1.25,.72,.5').split(',').map(Number);let en=null;
   for(const id of ['tram.tram_car_front','tram.tram_car_rear'])asset.traverse(e=>{if(e.userData.entity_id!==id)return;e.traverse(o=>{if(!o.isMesh||o.material?.name!=='HD enamel')return;
    if(!en){en=o.material.clone();en.name='HD tram enamel';en.color.setRGB(en.color.r*t[0],en.color.g*t[1],en.color.b*t[2]);}o.material=en;});});}
  if(k>0)for(const id of ['tram.tram_car_front','tram.tram_car_rear'])asset.traverse(e=>{if(e.userData.entity_id!==id)return;e.traverse(o=>{if(!o.isMesh||o.material?.name!=='HD glass')return;
   if(!pane){pane=Object.assign(o.material.clone(),{name:'HD tram pane',emissive:new THREE.Color(...(q.get('panecol')||'1,.36,.06').split(',').map(Number)),emissiveIntensity:k});pane.color.multiplyScalar(+(q.get('panebase')??.2));}o.material=pane;report.tramPanes=(report.tramPanes||0)+1;});});
  // owner's review ("a strange frame on the tram"): the tram never floats: its materials are its own copies and carry
  // plNoPond, so the pond's light (plate-shaders plLive) is never applied to it
  {const own=new Map(),mine=m=>{if(!m||m.userData?.plNoPond)return m;let c=own.get(m);if(!c){c=m.clone();c.userData={...m.userData,plNoPond:true};own.set(m,c);}return c;};
   asset.traverse(e=>{if(!String(e.userData.entity_id||'').startsWith('tram.'))return;e.traverse(o=>{if(!o.isMesh)return;o.material=Array.isArray(o.material)?o.material.map(mine):mine(o.material);});});report.tramOwnMaterials=own.size;}}
 // PL5 item 4: actors-hd.json "variety": true = the figures carry their own paint and hats (main.mjs then skips the
 // runtime wardrobe in plate mode)
 report.variety=spec?.variety===true;
 report.finishes=[...finishes.keys()];report.glowUnmatchedKeys=[...(report.glowUnmatchedKeys||[])];
 return report;
}
