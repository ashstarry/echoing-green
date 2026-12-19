// PERF2: draw the residents' (and other many-part movers') rigid parts in a few BatchedMesh calls per pass.
// The original part meshes stay exactly where they are in the scene graph: every animation, wardrobe, hat, head
// scale, held prop, raycast (picking) and visibility toggle keeps acting on them. Only while the town frame is being
// drawn (renderTown) do they step out of the camera's layer test, and a batch, whose instances copy each part's world
// matrix and effective visibility, draws them instead. Outside that window (raycasts, the snow cover's top-depth
// render, compile warm-ups) the batches are invisible and the parts are ordinary meshes again.
//
// Grouping: the loader and the wardrobe give most parts their own material object, but many are equal in every
// property that reaches the shader. Parts whose materials are equal (all shader-relevant properties and textures,
// colour aside) and whose geometries carry the same attributes share one batch. The batch draws with its own copy
// of that material; where the members' colours differ, the copy's colour is white and each instance carries its
// member's colour (three.js multiplies it into vColor: white · (v · c) = c · v, the same product).
//
// A temporary material swap (e.g. the film's sky fade) may rejoin when the
// exact original material returns. Other changes are permanent ejections.
// A part is drawn on its own the moment anything about it changes that the
// batch cannot follow: its material or geometry object, any shader-relevant value of its material (checked every
// frame), the geometry's vertex data, its shadow flags, its render order or a per-object render hook. Pose,
// visibility, layers and colour are followed every frame.
import * as THREE from 'three';
import {grainProfile} from './plates/miniature-stock.mjs';

const active={on:false};
// Layers of a batched source part: hidden from cameras only while the town frame is drawn.
class SourceLayers extends THREE.Layers{
 constructor(mask){super();this.mask=mask;this.batched=true;}
 test(layers){return !(active.on&&this.batched)&&(this.mask&layers.mask)!==0;}
 baseTest(layers){return (this.mask&layers.mask)!==0;}
}
// Layers of a batch: visible to cameras only while the town frame is drawn (never to raycasters).
class BatchLayers extends THREE.Layers{test(layers){return active.on&&(this.mask&layers.mask)!==0;}}

const baseRender=THREE.Object3D.prototype.onBeforeRender,baseCompile=THREE.Material.prototype.onBeforeCompile,baseKey=THREE.Material.prototype.customProgramCacheKey;
function attributeSignature(g){
 return Object.keys(g.attributes).sort().map(k=>{const a=g.attributes[k];return `${k}:${a.itemSize}:${a.normalized?1:0}:${a.array.constructor.name}:${a.isInterleavedBufferAttribute?1:0}`;}).join(',')+(g.index?'|i':'|n');
}
const SCALARS=['vertexColors','flatShading','side','shadowSide','transparent','opacity','alphaTest','alphaHash','alphaToCoverage','depthWrite','depthTest','depthFunc','colorWrite','blending','premultipliedAlpha','dithering','toneMapped','fog','wireframe','visible','forceSinglePass','roughness','metalness','emissiveIntensity','envMapIntensity','aoMapIntensity','lightMapIntensity','bumpScale','displacementScale','displacementBias','polygonOffset','polygonOffsetFactor','polygonOffsetUnits','clipShadows','clipIntersection','stencilWrite','normalMapType'];
const TEXTURES=['map','normalMap','roughnessMap','metalnessMap','emissiveMap','aoMap','lightMap','bumpMap','displacementMap','alphaMap','envMap'];
// Everything about a standard material that reaches the shader, colour aside.
function materialSignature(m){
 if(m.type!=='MeshStandardMaterial'||(m.onBeforeCompile!==baseCompile&&!m.onBeforeCompile.plateHook)||(m.customProgramCacheKey!==baseKey&&!m.customProgramCacheKey.plateHook)||m.clippingPlanes)return 'own:'+m.uuid;// PL1: the plate lighting hook (plates/plate-lit.mjs) is the same for every material
 const surface=grainProfile(m).toArray().join('/');
 return [m.type,!!m.userData?.plNoPond,surface,JSON.stringify(m.defines||{}),...SCALARS.map(k=>String(m[k])),m.emissive.r,m.emissive.g,m.emissive.b,m.normalScale.x,m.normalScale.y,...TEXTURES.map(k=>m[k]?m[k].uuid+':'+m[k].version:'-')].join('|');
}
// Values a material can change at runtime. A change made to every member of a batch alike (the sky grading moves the
// emissive intensity of all paper together) is copied to the batch's material; a change made to some members only
// sends those members back to their own draws. The last three entries are the colour, which per-colour batches carry
// per instance instead.
const LIVE=['opacity','roughness','metalness','emissiveIntensity','envMapIntensity','aoMapIntensity','visible','transparent','side','version','alphaTest','wireframe','depthWrite','depthTest','colorWrite','lightMapIntensity','bumpScale','displacementScale','displacementBias','flatShading','vertexColors','toneMapped','fog','dithering'];
function liveValues(m,out){let i=0;for(const k of LIVE)out[i++]=+m[k];out[i++]=m.emissive.r;out[i++]=m.emissive.g;out[i++]=m.emissive.b;out[i++]=m.normalScale.x;out[i++]=m.normalScale.y;
 for(const k of ['map','normalMap','roughnessMap','metalnessMap','emissiveMap','aoMap','envMap'])out[i++]=m[k]?m[k].id*1e6+m[k].version:-1;out[i++]=m.color.r;out[i++]=m.color.g;out[i++]=m.color.b;return out;}
const LIVE_N=LIVE.length+5+7+3;
const sameLive=(a,b,n)=>{for(let i=0;i<n;i++)if(a[i]!==b[i]&&!(a[i]!==a[i]&&b[i]!==b[i]))return false;return true;};
function eligible(o){
 if(!o.isMesh||o.userData.deforms||o.isInstancedMesh||o.isSkinnedMesh||o.isBatchedMesh)return false;
 if(Array.isArray(o.material)||!o.material?.color?.isColor||o.material.transparent||o.material.transmission>0)return false;
 const g=o.geometry;if(!g?.attributes?.position||g.groups.length>1||g.morphAttributes&&Object.keys(g.morphAttributes).length)return false;
 if(g.drawRange.start!==0||g.drawRange.count!==Infinity)return false;
 if(o.renderOrder!==0||o.onBeforeRender!==baseRender||o.customDepthMaterial||o.customDistanceMaterial)return false;
 return true;
}
function owner(o){let p=o;while(p&&!p.userData?.entity_id)p=p.parent;return p;}

// With deferred, the batches are built but the parts keep drawing themselves until arm() is called (main.mjs arms
// them once the batched program variants have finished compiling in the background).
export function createPartBatches({scene,entities,camera,match=id=>/^resident\./.test(id),enabled=true,minGroup=2,deferred=false}){
 const stats={batches:0,instances:0,ejected:0,ejectReasons:{},syncMs:0};
 if(!enabled)return {sync(){},begin(){},end(){},arm(){},armed:()=>false,stats,batches:[],records:[],sources:()=>[]};
 const groups=new Map();
 for(const [id,root] of entities){
  if(!match(id))continue;
  root.traverse(o=>{if(!eligible(o)||owner(o)!==root)return;
   const key=materialSignature(o.material)+'#'+attributeSignature(o.geometry)+'#'+(o.castShadow?1:0)+(o.receiveShadow?1:0);
   let g=groups.get(key);if(!g)groups.set(key,g={key,items:[]});g.items.push(o);});
 }
 // Many hands, sleeves and shoe soles share one material. Read the mutable
 // fields once per material per frame. A newly reassigned material still
 // ejects its own record before the cache can be used.
 const sampled=new WeakMap();let serial=0;
 function watch(m){let entry=sampled.get(m);if(!entry){entry={serial:-1,values:new Float64Array(LIVE_N)};sampled.set(m,entry);}return entry;}
 const batches=[],records=[],states=[];const _m=new THREE.Matrix4();
 for(const g of groups.values()){
  if(g.items.length<minGroup)continue;// nothing to gain
  let verts=0,idx=0;const geos=new Map();
  for(const o of g.items){if(geos.has(o.geometry))continue;geos.set(o.geometry,-1);verts+=o.geometry.attributes.position.count;idx+=o.geometry.index?o.geometry.index.count:0;}
  const first=g.items[0].material,perColor=g.items.some(o=>!o.material.color.equals(first.color));
  const material=first.clone();material.name=(first.name||first.type)+' (PERF2 batch)';if(perColor)material.color.set(1,1,1);
  const b=new THREE.BatchedMesh(g.items.length,verts,Math.max(idx,1),material);
  const bs={b,material,perColor,recs:[],cur:liveValues(first,new Float64Array(LIVE_N)),n:perColor?LIVE_N-3:LIVE_N,name:material.name};
  b.name=`PERF2 part batch: ${first.name||first.type} x${g.items.length}`;
  b.layers=new BatchLayers();b.castShadow=g.items[0].castShadow;b.receiveShadow=g.items[0].receiveShadow;
  b.frustumCulled=false;b.perObjectFrustumCulled=false;b.sortObjects=false;b.matrixAutoUpdate=false;b.matrixWorldAutoUpdate=false;b.userData.perf2Batch=true;
  for(const [geo] of geos)geos.set(geo,b.addGeometry(geo));
  for(const o of g.items){
   const id=b.addInstance(geos.get(o.geometry));if(perColor)b.setColorAt(id,o.material.color);
   const a=o.geometry.attributes;
   const r={o,b,id,material:o.material,geometry:o.geometry,ver:[a.position.version,a.color?.version??-1,a.normal?.version??-1,a.uv?.version??-1,o.geometry.index?.version??-1],cs:o.castShadow,rs:o.receiveShadow,
    perColor,color:o.material.color.clone(),probe:watch(o.material),liveNow:null,vis:true,live:true,m:new Float32Array(16),bs:null};
   r.bs=bs;bs.recs.push(r);o.layers=new SourceLayers(o.layers.mask);o.layers.batched=false;records.push(r);
  }
  scene.add(b);b.updateMatrixWorld(true);batches.push(b);states.push(bs);
 }
 stats.batches=batches.length;stats.instances=records.length;
 let armed=false;
 function arm(){if(armed)return;armed=true;for(const r of records)if(r.live){r.o.layers.batched=true;r.o.userData.perf2Batched=true;}}
 if(!deferred)arm();
 const swapped=new Set();
 function eject(r,why){if(why==='material')swapped.add(r);r.live=false;r.o.layers.batched=false;delete r.o.userData.perf2Batched;if(r.vis)r.b.setVisibleAt(r.id,false);r.vis=false;stats.ejected++;stats.ejectReasons[why]=(stats.ejectReasons[why]||0)+1;}
 function effectiveVisible(o){let p=o;while(p){if(!p.visible)return false;if(p===scene)return true;p=p.parent;}return false;}
 const sameVer=(r,g)=>{const a=g.attributes,v=r.ver;return v[0]===a.position.version&&v[1]===(a.color?.version??-1)&&v[2]===(a.normal?.version??-1)&&v[3]===(a.uv?.version??-1)&&v[4]===(g.index?.version??-1);};
 // Called after scene.updateMatrixWorld(), before the town frame is drawn.
 function follow(bs){
  // material values: unchanged members are fine; if every live member changed in the same way, the batch follows.
  let live=0,changed=0,ref=null,uniform=true;
  for(const r of bs.recs){if(!r.live)continue;live++;
   if(r.probe.serial!==serial){liveValues(r.material,r.probe.values);r.probe.serial=serial;}
   const lv=r.liveNow=r.probe.values;if(sameLive(lv,bs.cur,bs.n))continue;changed++;if(!ref)ref=r;else if(uniform&&!sameLive(lv,ref.liveNow,bs.n))uniform=false;}
  if(!changed)return;
  if(changed===live&&uniform){const m=ref.o.material,recompile=m.version!==bs.cur[LIVE.indexOf('version')];
   bs.material.copy(m);bs.material.name=bs.name;if(bs.perColor)bs.material.color.set(1,1,1);if(recompile)bs.material.needsUpdate=true;bs.cur.set(ref.liveNow);stats.followed=(stats.followed||0)+1;return;}
  for(const r of bs.recs)if(r.live&&!sameLive(r.liveNow,bs.cur,bs.n))eject(r,'materialValues');
 }
 // Called after scene.updateMatrixWorld(), before the town frame is drawn.
 function sync(){
  const t0=performance.now();serial++;
  for(const r of swapped){
   if(r.o.material!==r.material)continue;
   swapped.delete(r);
   if(!(r.o.layers instanceof SourceLayers))continue;
   // Run all normal eligibility and material checks again before drawing.
   r.live=true;r.o.layers.batched=armed;
   if(armed)r.o.userData.perf2Batched=true;
   stats.rejoined=(stats.rejoined||0)+1;
  }
  for(const r of records){if(!r.live)continue;const o=r.o;
   if(o.material!==r.material){eject(r,'material');continue;}
   if(o.geometry!==r.geometry){eject(r,'geometry');continue;}
   if(!sameVer(r,o.geometry)){eject(r,'vertices');continue;}
   if(o.castShadow!==r.cs||o.receiveShadow!==r.rs){eject(r,'shadowFlags');continue;}
   if(o.renderOrder!==0||o.onBeforeRender!==baseRender){eject(r,'hook');continue;}
   if(!(o.layers instanceof SourceLayers)){eject(r,'layers');continue;}// someone replaced the Layers object
  }
  for(const bs of states)follow(bs);
  for(const r of records){if(!r.live)continue;const o=r.o,m=o.material;
   if(r.perColor&&!m.color.equals(r.color)){r.color.copy(m.color);r.b.setColorAt(r.id,r.color);}
   const vis=effectiveVisible(o)&&o.layers.baseTest(camera.layers);
   if(vis!==r.vis){r.vis=vis;r.b.setVisibleAt(r.id,vis);}
   if(!vis)continue;
   const e=o.matrixWorld.elements,mm=r.m;let same=true;for(let i=0;i<16;i++)if(mm[i]!==Math.fround(e[i])){same=false;break;}
   if(!same){for(let i=0;i<16;i++)mm[i]=e[i];r.b.setMatrixAt(r.id,_m.fromArray(e));}
  }
  stats.syncMs=+(performance.now()-t0).toFixed(3);
 }
 return {sync,arm,armed:()=>armed,begin(){active.on=armed;},end(){active.on=false;},stats,batches,records,sources:()=>records.filter(r=>r.live).map(r=>r.o)};
}
