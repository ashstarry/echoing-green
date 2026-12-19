import {layerGain} from '../daylight.mjs';
import {syncPond} from './pond-light.mjs';
// PL1: the plate renderer. Everything that never moves is shown as the pre-rendered plate sets; moving things are
// drawn live and lit from the plates. See outputs/koyoi-2.0-frontend/opus-pl1-plate-renderer-spec.md.
//
// Sets: BG (the box; drawn with the page camera), S (the static stage), P (props: their real meshes, projected),
// W (see-through overlay). The town (S, P, W and every live thing) is drawn with a copy of the page camera moved
// DOWN by `lift`: the town appears to rise by `lift` while nothing in the scene graph moves (picking, simulation and
// every module keep working in their own coordinates). BG and the jacks' middle tubes use the page camera itself.
//
// API (window.__town.plates): setWeights({group: number|[r,g,b]}), setLamp(id, f), setWindow(i, f), setLift(x),
// setSnow(x), setManual(on), setAsleep(x), setQuality('high'|'low'|'full'), plus diagnostics (stats(), compare()).
//
// PL2: plates-v2, tiered light arrays + lazy sun/pit layers (VRAM), deferred lights, every sky (plate-sky.mjs),
// snow/rain on the plates, the lid's moon and stars pinned to the lid lining, fish visible under the baked water.
import * as THREE from 'three';
import {loadManifest,loadPlateSet,loadLut,loadJacks,PLATE_BASE} from './plate-assets.mjs';
import {plateMaterial,plateQuad,propMaterial,PLATE_COMMON,lightUniforms,lightSum as lightSumGLSL} from './plate-shaders.mjs';
import {createDeferredLights} from './plate-deferred.mjs';
import {createPlateLit} from './plate-lit.mjs';
import {createLiveField} from './plate-field.mjs';
import {createPitCast} from './pit-cast.mjs';
import {createPlatePipeline} from './plate-pipeline.mjs';
import {createLampMaps} from './plate-lamps.mjs';
import {createPlateSky} from './plate-sky.mjs';
import {take} from './prefetch.mjs';

export const plateModeRequested=q=>new URLSearchParams(q).get('render')!=='classic';
const HIDDEN_LAYER=29;
const SWEEP_BACK=+(new URLSearchParams(globalThis.location?.search||'').get('sweepback')??13),SWEEP_FRONT=-(+(new URLSearchParams(globalThis.location?.search||'').get('sweepfront')??15));
// Layers that hide an object from cameras only while a plate frame is drawn (raycasts, sightlines and the snow
// cover's top render still see it).
const frame={on:false};
class FrameHiddenLayers extends THREE.Layers{constructor(mask){super();this.mask=mask;}test(l){return !frame.on&&(this.mask&l.mask)!==0;}}

const toThree=b=>new THREE.Vector3(b[0],b[2],-b[1]).normalize();
// light directions (towards the light) in Blender axes, from box-v4/src/lr.py (stage spot) and plates.py (suns)
const KEY_DIR_BLENDER=[-.46,-.71,.53],KEY_AIM_BLENDER=[0,-.5,.5];
const SUN_L_BLENDER=[-.78,-.42,.46],SUN_H_BLENDER=[-.32,-.46,.83];

export async function createPlateMode({renderer,scene,camera,asset,entities,registry,art,environment,partBatchesRef,query=location.search}){
 const q=new URLSearchParams(query),t0=performance.now();
 const manifest=await loadManifest();
 const basis={R:new THREE.Vector3(...manifest.camera.right_three),U:new THREE.Vector3(...manifest.camera.up_three),F:new THREE.Vector3(...manifest.camera.forward_three)};
 // the page camera must look exactly along the plates' direction
 camera.updateMatrixWorld(true);
 const cR=new THREE.Vector3(),cU=new THREE.Vector3(),cB=new THREE.Vector3();camera.matrixWorld.extractBasis(cR,cU,cB);
 const basisError=Math.max(cR.distanceTo(basis.R),cU.distanceTo(basis.U),cB.clone().negate().distanceTo(basis.F));
 // Quality tiers (VRAM; see the PL2 report). Light arrays: hi = lamp districts + win, lo = sky/fill/key/box,
 // extra = sunL/sunH/pit (loaded only when needed). 'low' is used on iPads (and when the governor gives up).
 const ipad=/iPad|Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1;
 let quality=q.get('plateq')||(ipad?'low':'high');
 const tierOpts=qual=>{
  const T={
   full:{S:{alb:1,dep:1,nrm:.5,hi:1,lo:1,ex:1},P:{alb:1,hi:1,lo:1,ex:1},BG:{alb:1,dep:.5,hi:1,lo:1,ex:1,noMips:false},W:{alb:1,dep:1,hi:1,lo:1,ex:1}},
   high:{S:{alb:1,dep:1,nrm:.5,hi:.75,lo:.375,ex:.375},P:{alb:.7,hi:.5,lo:.25,ex:.25},BG:{alb:.5,dep:.4,hi:.25,lo:.25,ex:.25,noMips:true},W:{alb:.5,dep:.5,hi:.35,lo:.35,ex:.35}},
   low:{S:{alb:.5,dep:.5,nrm:.25,hi:.5,lo:.25,ex:.25},P:{alb:.5,hi:.375,lo:.25,ex:.25},BG:{alb:.4,dep:.5,hi:.2,lo:.2,ex:.2,noMips:true},W:{alb:.5,dep:.5,hi:.5,lo:.5,ex:.5}},
  }[qual]||null;
  if(!T)return tierOpts('high');
  // ?platecfg={"S":{"lo":.75}} overrides single entries (used for the VRAM/quality steps in the PL2 report)
  try{const o=JSON.parse(q.get('platecfg')||'null');if(o)for(const k of Object.keys(o))Object.assign(T[k],o[k]);}catch{}
  const t=o=>({hi:{scale:o.hi},lo:{scale:o.lo},extra:{scale:o.ex}});
  return {BG:{albedoScale:T.BG.alb,depthScale:T.BG.dep,noMips:T.BG.noMips,tiers:t(T.BG)},S:{albedoScale:T.S.alb,depthScale:T.S.dep,normalScale:T.S.nrm,tiers:t(T.S)},
   P:{albedoScale:T.P.alb,crop:true,noDepth:true,tiers:t(T.P)},W:{albedoScale:T.W.alb,depthScale:T.W.dep,crop:true,tiers:t(T.W)}};
 };
 const loadSets=qual=>Promise.all(['BG','S','P','W'].map(name=>loadPlateSet({renderer,manifest,name,opts:tierOpts(qual)[name]})));
 const [lut,jacksSpec,boxParts,sets]=await Promise.all([loadLut(),loadJacks(),(take(PLATE_BASE+'box-parts.json')||fetch(PLATE_BASE+'box-parts.json').then(r=>r.ok?r.json():null)).catch(()=>null),loadSets(quality)]);
 let S=Object.fromEntries(sets.map(s=>[s.name,s]));
 const tLoad=performance.now()-t0;

 // ---- shared uniforms
 const blank=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);blank.needsUpdate=true;
 const blankArray=new THREE.WebGLArrayRenderTarget(1,1,1,{depthBuffer:false});blankArray.texture.name='plate blank array';
 const keyDir=toThree(KEY_DIR_BLENDER),sunL=toThree(SUN_L_BLENDER),sunH=toThree(SUN_H_BLENDER);
 const lamps=createLampMaps({renderer,manifest,rect:S.S.rectHi,basis});
 const shared={
  plDay:{value:new THREE.Vector3()},plSeason:{value:new THREE.Vector2()},plR:{value:basis.R},plU:{value:basis.U},plF:{value:basis.F},
  plLampRect:{value:lamps.rect},plLampA:{value:lamps.textures[0]},plLampB:{value:lamps.textures[1]},plLampOn:{value:0},
  plKeyMap:{value:blank},plContactMap:{value:blank},plKeyMatrix:{value:new THREE.Matrix4()},plContactMatrix:{value:new THREE.Matrix4()},
  plKeyTexel:{value:new THREE.Vector2(1/2048,1/2048)},plContactTexel:{value:new THREE.Vector2(1/1024,1/1024)},plKeyOn:{value:0},plContactOn:{value:0},
  plTreeMap:{value:blank},plTreeMatrix:{value:new THREE.Matrix4()},plTreeTexel:{value:new THREE.Vector2(1/1024,1/1024)},plTreeOn:{value:0},plTreeStrength:{value:.85},plContactRange:{value:59},plProj:{value:new THREE.Matrix4()},plNoMip:{value:0},plRestPose:{value:0},plKeyStrength:{value:.9},plContactStrength:{value:.78},plSnow:{value:0},plSnowDepth:{value:blank},
  plBlankArray:{value:blankArray.texture},plWet:{value:0},plSnowOn:{value:0},plDN:{value:0},plDGain:{value:+(q.get('pldgain')||.32)},
  plRim:{value:new THREE.Vector4(0,5,11,0)},plRimC:{value:new THREE.Vector2()},plRimTint:{value:new THREE.Vector3(.85,1,1.35)},plSweep:{value:new THREE.Vector4(0,2.5,0,0)},plLiveSky:{value:new THREE.Vector3(...(q.get('livesky')||'1,1,1').split(',').map(Number))},plLiveRim:{value:+(q.get('liverim')??.35)},plLiveFloor:{value:+(q.get('livefloor')??.2)},plRoof:{value:new THREE.Vector3(...(q.get('roofcut')||'1.45,1.7,.9').split(',').map(Number))},plTreeTop:{value:new THREE.Vector3(...(q.get('treetop')||'4,1,1.6').split(',').map(Number))},plProbeOwn:{value:+(q.get('probeown')??1)},plProbeRefine:{value:+(q.get('proberefine')??1)},plProbeStep:{value:+(q.get('probestep')??.02)},plProbeWin:{value:+(q.get('probewin')??.2)},plProbeY:{value:+(q.get('probey')??0)},plShadowOff:{value:+(q.get('shadowoff')??.03)},plLiveTree:{value:new THREE.Vector2(...(q.get('livetree')||'1.6,2.6').split(',').map(Number))},plSweepTint:{value:new THREE.Vector3(.7,.93,1.6)},plDPos:{value:Array.from({length:12},()=>new THREE.Vector4())},plDCol:{value:Array.from({length:12},()=>new THREE.Vector4())},plDDir:{value:Array.from({length:12},()=>new THREE.Vector4(0,0,0,-2))},plDPen:{value:new Array(12).fill(1)},
 };
 const live={
  ...shared,
  ...lightUniforms(S.S,'pl',blankArray.texture),
  plSDepth:{value:S.S.depth},plSRect:{value:new THREE.Vector4(...S.S.rectHi)},plSDR:{value:new THREE.Vector2(...S.S.depthRange)},
  plKeyDir:{value:keyDir.clone()},plSunLDir:{value:sunL},plSunHDir:{value:sunH},plFallback:{value:new THREE.Vector3()},plPondLight:{value:new THREE.Vector3()},plPond:{value:new THREE.Vector4(0,-1,0,-1)},plPondY:{value:0},plEmissive:{value:+(q.get('plemit')||1.6)},plGloss:{value:+(q.get('plgloss')??1)},plLiveGain:{value:+(q.get('livegain')??1.07)},
  // PL5 item 9 (see plate-shaders plLive): ?form=step,lat,floor,gain ?tone=desat,knee,pond,ponddesat (?form=0 = PL4)
  plForm:{value:new THREE.Vector4(...(q.get('form')==='0'?[0,0,0,1]:(q.get('form')||'.35,.9,.15,1.4').split(',').map(Number)))},
  plTone:{value:new THREE.Vector4(...(q.get('tone')==='0'?'0,1,1,0':q.get('tone')||'.05,1.6,.95,.45').split(',').map(Number))},plPondDef:{value:+(q.get('ponddef')??.5)},plFloorTint:{value:new THREE.Vector3(...(q.get('floortint')||'1.03,1,.94').split(',').map(Number))},
 };
 // ---- plate quads and the prop material
 const mats={BG:plateMaterial(S.BG,shared),S:plateMaterial(S.S,shared),W:plateMaterial(S.W,shared,{overlay:true}),P:propMaterial(S.P,shared)};
 for(const k of ['BG','S','W','P'])mats[k].uniforms.sCh.value=S[k].groups.map(g=>lamps.channel(g));
 live.plCh.value=S.S.groups.map(g=>lamps.channel(g));
 const quads={BG:plateQuad(S.BG,mats.BG,basis),S:plateQuad(S.S,mats.S,basis),W:plateQuad(S.W,mats.W,basis)};
 quads.S.renderOrder=-900;quads.W.renderOrder=900;quads.BG.renderOrder=-900;
 for(const o of Object.values(quads))o.userData.plateSkip=true;
 const bgScene=new THREE.Scene();bgScene.name='plate BG pass';bgScene.add(quads.BG);
 scene.add(quads.S,quads.W);
 // ---- classify the GLB: static (drawn only as plates), props (projected), live (real materials, plate light)
 // P: the bake's prop list, plus registry entities of a prop kind the bake classified by another name (the nine tree
 // lanterns: their shapes are in P_albedo; the manifest lists them under no class because their Blender names differ)
 const P_KINDS=new Set(['light','plant','tree','door','seat','windmill','workstation','curtain','hanging_ornament']),D=new Set(manifest.classes.D);
 const P=new Set([...manifest.classes.P,...registry.entities.filter(e=>P_KINDS.has(e.kind)&&!D.has(e.id)&&entities.has(e.id)).map(e=>e.id)]),owner=o=>{let p=o;while(p&&!p.userData?.entity_id)p=p.parent;return p;};
 const counts={static:0,props:0,live:0,propVertices:0};const geomUse=new Map();
 asset.updateMatrixWorld(true);
 asset.traverse(o=>{if(o.isMesh)geomUse.set(o.geometry,(geomUse.get(o.geometry)||0)+1);});
 const propMeshes=new Set();
 asset.traverse(o=>{
  if(!o.isMesh)return;const e=owner(o),id=e?.userData.entity_id;
  if(!id){o.layers=new FrameHiddenLayers(o.layers.mask);o.castShadow=false;o.receiveShadow=false;counts.static++;return;}
  if(P.has(id)&&!o.userData.foldedLotus){
   if(geomUse.get(o.geometry)>1){o.geometry=o.geometry.clone();}
   const pos=o.geometry.attributes.position,rest=new Float32Array(pos.count*4),v=new THREE.Vector3();
   const plant=id.startsWith('tree.')?1:id.startsWith('plant.')?.36:0;
   for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);v.toArray(rest,i*4);rest[i*4+3]=plant;}
   o.geometry.setAttribute('plateRest',new THREE.BufferAttribute(rest,4));
   o.userData.plateOriginalMaterial=o.material;o.material=Array.isArray(o.material)?o.material.map(()=>mats.P):mats.P;
   o.castShadow=false;o.receiveShadow=false;o.userData.plateSkip=true;propMeshes.add(o);counts.props++;counts.propVertices+=pos.count;return;
  }
  o.receiveShadow=false;counts.live++;
 });
 // the old 3D walnut body and plinth: the BG plate replaces them (kept loaded: rim-view still reads its profile)
 if(art.base)art.base.visible=false;if(art.shadow)art.shadow.visible=false;if(art.musicBox?.shadow)art.musicBox.shadow.visible=false;
 // the paper-room backdrop quad (screen space) is drawn behind the BG plate, in the BG pass
 {const found=[];scene.traverse(o=>{if(o.name==='CP24 paper room atmosphere')found.push(o);});for(const o of found)bgScene.attach(o);}
 // ---- live lighting
 // lead: live things read a smooth light field (plate-field.mjs); ?livefield=0 = the per-pixel walk of PL5c
 const field=q.get('livefield')==='0'?null:createLiveField({renderer,live,n:Math.max(1,S.S.groups.length)});
 if(field)Object.assign(live,field.uniforms);
 const lit=createPlateLit({uniforms:live,set:S.S,keyIndex:S.S.index.key,field:!!field});
 // ---- live-only shadow maps: the key (stage spot) and a contact map seen from below
 const aim=new THREE.Vector3(KEY_AIM_BLENDER[0],KEY_AIM_BLENDER[2],-KEY_AIM_BLENDER[1]);
 const keyLight=new THREE.DirectionalLight(0xffffff,0);keyLight.name='plate key shadow (live things only)';keyLight.position.copy(aim).addScaledVector(keyDir,40);keyLight.target.position.copy(aim);
 keyLight.castShadow=true;keyLight.shadow.mapSize.set(2048,2048);Object.assign(keyLight.shadow.camera,{left:-17,right:17,top:17,bottom:-17,near:5,far:80});keyLight.shadow.camera.updateProjectionMatrix();keyLight.shadow.bias=0;keyLight.shadow.normalBias=0;
 const contactLight=new THREE.DirectionalLight(0xffffff,0);contactLight.name='plate contact shadow (from below)';contactLight.position.set(0,-30,-1);contactLight.target.position.set(0,0,-1);
 contactLight.shadow.camera.up.set(0,0,1);contactLight.castShadow=true;contactLight.shadow.mapSize.set(1024,1024);Object.assign(contactLight.shadow.camera,{left:-17,right:17,top:17,bottom:-17,near:1,far:60});contactLight.shadow.camera.updateProjectionMatrix();
 shared.plContactRange.value=59;
 // the lantern tree's lamps: a spot looking down from the crown (centroid of the manifest's tree lamps near the tree)
 const treeLamp=(()=>{const t=entities.get('tree.lantern_tree');const c=t?new THREE.Box3().setFromObject(t).getCenter(new THREE.Vector3()):new THREE.Vector3();
  const near=manifest.lamps.filter(l=>l.group==='tree').map(l=>new THREE.Vector3(l.pos[0],l.pos[2],-l.pos[1])).filter(p=>Math.hypot(p.x-c.x,p.z-c.z)<2.2&&p.y>c.y-1);
  const m=near.length?near.reduce((a,b)=>a.add(b),new THREE.Vector3()).multiplyScalar(1/near.length):c.clone().setY(c.y+.6);return {pos:m,count:near.length};})();
 const treeLight=new THREE.SpotLight(0xffffff,0,0,1.25,0,0);treeLight.name='plate tree-pool shadow (live things only)';treeLight.position.copy(treeLamp.pos);treeLight.target.position.copy(treeLamp.pos).add(new THREE.Vector3(0,-5,0));
 treeLight.castShadow=true;treeLight.shadow.mapSize.set(1024,1024);treeLight.shadow.camera.near=.2;treeLight.shadow.camera.far=14;treeLight.shadow.bias=0;
 for(const l of [keyLight,contactLight,treeLight]){l.userData.plateLight=true;scene.add(l,l.target);}
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.BasicShadowMap;renderer.shadowMap.autoUpdate=false; // one shadow update per frame, in the town pass (render())
 // ---- the jacks' middle tubes (not in any plate): brass cylinders in the BG pass, rising at half the lift
 let jacksMaterial=null;const jacks=new THREE.Group();jacks.name='plate jacks (middle tubes)';bgScene.add(jacks);
 {const jm=new THREE.ShaderMaterial({uniforms:{...shared,...lightUniforms(S.BG,'s',blankArray.texture),colour:{value:new THREE.Vector3(...jacksSpec.jacks[0].colour_linear)}},
   vertexShader:'varying vec3 vW;varying vec3 vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}',
   fragmentShader:`precision highp float;precision highp sampler2DArray;
    #include <packing>
    ${PLATE_COMMON}
    ${lightSumGLSL(S.BG.groups.length,'s')}
    uniform vec3 colour;
    varying vec3 vW;varying vec3 vN;
    void main(){vec2 uv=vec2(dot(vW,plR),dot(vW,plU));vec3 kp;vec3 L=sLight(uv,1.,1.,kp);
     vec3 n=normalize(vN),v=-plF;float f=.55+.45*max(dot(n,normalize(v+vec3(0.,.6,0.))),0.);
     float spec=pow(max(dot(reflect(-v,n),normalize(vec3(-.3,.8,.5))),0.),24.);
     gl_FragColor=vec4(colour*L*(f*.6)+colour*L*spec*1.5,1.);}`});jacksMaterial=jm;
  for(const j of jacksSpec.jacks){const g=new THREE.Group();g.userData.base=j.base_three;g.position.fromArray(j.base_three);
   const tube=new THREE.Mesh(new THREE.CylinderGeometry(j.radius,j.radius,j.length,40,1,false).translate(0,j.length/2,0),jm);
   const collar=new THREE.Mesh(new THREE.CylinderGeometry(j.collar_radius,j.collar_radius,.16,40).translate(0,j.length-.08,0),jm);
   g.add(tube,collar);jacks.add(g);}}
 // lead: the crew under the town, live (flip-book stand-ups on the pit floor, see pit-cast.mjs)
 const pitCast=q.get('pitcast')==='0'?null:createPitCast({bgScene,manifest,lightUniformsFrom:()=>jacksMaterial.uniforms,lightGroups:S.BG.groups.length,lift:()=>state.lift,renderer});
 // ---- render state
 // PL5 item 9: the water surface plate a little lighter, towards the film's pond (measured at the hand-over); the
 // floaters' pond light (plPondLight) is not scaled by it
 const W_SCALE=+(q.get('wscale')??1.6);
 const pipeline=createPlatePipeline({renderer,lut});
 const liftCam=camera.clone();liftCam.name='plate lift camera';liftCam.matrixAutoUpdate=false;liftCam.matrixWorldAutoUpdate=false;
 /* lead (owner's review: only the middle was sharp): the tilt-shift is off unless asked for (?dof=1); the film is sharp everywhere and the page now matches it */const state={lift:+(q.get('lift')||0),snow:0,weights:{...manifest.night_weights,pit:0},lampF:new Map(),windowF:new Map(),dof:q.get('dof')==='1',hideLive:q.get('plates')==='only'};
 // weight of a group as RGB; extra groups (sunL, sunH, pit) are forced to 0 until their layers are loaded
 const extraState={zeroSince:new Map(),loaded:new WeakMap()};
 function setMaterialsFor(k){return [mats[k],...(k==='BG'&&jacksMaterial?[jacksMaterial]:[])];}
 function applyWeights(){
  const now=performance.now();
  const fade=k=>{
   const atlas=S[k].arrays[2];
   if(!atlas)return 0;
   const t=extraState.loaded.get(atlas);
   if(t==null)return 1;
   return layerGain(now-t);
  };
  const sunlight={BG:fade('BG'),S:fade('S'),W:fade('W'),P:fade('P')};
  // PL3b: 'boxBG' (when given) is the console's own light on the box plate only (the box group also reaches the stage)
  // PL5 item 4: 'bgScale' (when given) scales every group on the box plate: the film's last frame has a darker surround
  const val=(g,k,layer=k)=>{const w=(k==='BG'&&g==='box'&&state.weights.boxBG!=null)?state.weights.boxBG:state.weights[g]??0;const v=Array.isArray(w)?w:[w,w,w];const sun=(g==='sunL'||g==='sunH')?sunlight[layer||'S']:1;const b=sun*(k==='BG'?state.weights.bgScale??1:k==='W'?W_SCALE:1);const cap=k==='BG'?state.weights.bgCap?.[g]:null;const v2=cap==null?v:v.map((x,i)=>Math.min(x,Array.isArray(cap)?cap[i]:cap));return b===1?v2:v2.map(x=>x*b);};
  // PL5c item 3: 'bgCap' (group -> max weight) holds the daylight groups down on the box plate only: the lacquer frame
  // and the console band are the box, lit by the room, never brighter than the town under a bright sky
  for(const k of ['BG','S','W','P']){const set=S[k];
   for(const m of setMaterialsFor(k))set.layers.forEach((l,i)=>{const v=l.arr===2&&!set.arrays[2]?[0,0,0]:val(l.g,k);m.uniforms.sW.value[i].fromArray(v);});}
  // PL5c item 4: 'liveCap' (group -> max weight, when given) holds a bright sky and sun down on live things only (the
  // plates keep them): under the day sky a red tram or a coat keeps its paint instead of washing out to pink-grey
  const lcap=state.weights.liveCap,capped=(g,v)=>{const c=lcap?.[g];return c==null?v:v.map((x,i)=>Math.min(x,Array.isArray(c)?c[i]:c));};
  S.S.layers.forEach((l,i)=>{const v=l.arr===2&&!S.S.arrays[2]?[0,0,0]:capped(l.g,val(l.g));live.plW.value[i].fromArray(v);});
  // fallback for live things away from the stage (cloud, birds, moon): 1.5 x the stage's mean light of every group
  const fb=[0,0,0];S.S.groups.forEach((g,i)=>{const w=val(g);for(let c=0;c<3;c++)fb[c]+=S.S.means[i][c]*w[c]*1.5;});live.plFallback.value.fromArray(fb);
  const pw=[0,0,0];S.W.groups.forEach((g,i)=>{const w=S.W.layers[i].arr===2&&!S.W.arrays[2]?[0,0,0]:val(g,undefined,'W');for(let c=0;c<3;c++)pw[c]+=S.W.means[i][c]*w[c]*.7;});live.plPondLight.value.fromArray(pw);
  // load sun/pit layers when their weight leaves zero; free them after 20 s at zero
  for(const k of ['BG','S','W','P']){const set=S[k];if(!set.extraGroups.length)continue;
   const need=set.extraGroups.some(g=>{
    const weight=state.weights[g]??0;
    return Array.isArray(weight)?weight.some(x=>x>0):weight>0;
   });
   if(need){extraState.zeroSince.delete(k);if(!set.arrays[2]&&!set._loading)set.loadExtra().then(()=>{
    if(S[k]!==set||!set.arrays[2])return;
    extraState.loaded.set(set.arrays[2],performance.now());bindArrays();applyWeights();
   });}
   else if(set.arrays[2]){if(!extraState.zeroSince.has(k))extraState.zeroSince.set(k,now);else if(now-extraState.zeroSince.get(k)>20000){set.freeExtra();extraState.zeroSince.delete(k);bindArrays();}}
  }
 }
 // (re)bind every texture of the current sets to the materials (after loading extras or a quality change)
 function bindArrays(){
  const tex=(set,i)=>set.arrays[i]?.rt.texture||blankArray.texture;
  for(const k of ['BG','S','W','P'])for(const m of setMaterialsFor(k)){const u=m.uniforms;u.sLA.value=tex(S[k],0);u.sLB.value=tex(S[k],1);u.sLC.value=tex(S[k],2);
   if(u.pAlb)u.pAlb.value=S[k].albedo;if(u.pDepth)u.pDepth.value=S[k].depth;if(u.pNormal){u.pNormal.value=S[k].normal;u.pHasNormal.value=S[k].normal?1:0;}}
  live.plLA.value=tex(S.S,0);live.plLB.value=tex(S.S,1);live.plLC.value=tex(S.S,2);live.plSDepth.value=S.S.depth;
 }
 applyWeights();
 let lights=[],lightScan=0;
 function hideThreeLights(){
  if(lightScan--<=0){lights=[];scene.traverse(o=>{if(o.isLight&&!o.userData.plateLight)lights.push(o);});lightScan=60;}
  for(const l of lights)if(l.layers.mask!==1<<HIDDEN_LAYER)l.layers.set(HIDDEN_LAYER);
 }
 function placeJacks(){for(const g of jacks.children)g.position.y=g.userData.base[1]+state.lift*.5;}
 placeJacks();
 const stats={basisError,load:{ms:Math.round(tLoad),sets:Object.fromEntries(sets.map(s=>[s.name,{...s.ms,size:s.size,crop:s.crop}]))},counts,get vramMB(){return vramMB();}};
 function vramMB(){const per=Object.fromEntries(Object.values(S).map(s=>{const v=s.vram();return [s.name,+((v.albedo+v.depth+v.normal+v.light)/1048576).toFixed(1)];}));return {total:+Object.values(per).reduce((a,b)=>a+b,0).toFixed(1),...per,quality};}
 // cam: the page camera (or a test camera); out: render target instead of the screen
 function render({partBatches,cam=camera,out=null,bloomOn=true,width=null}={}){
  hideThreeLights();lit.scan(scene);
  liftCam.copy(cam);liftCam.matrixAutoUpdate=false;liftCam.matrixWorldAutoUpdate=false;liftCam.matrixWorld.copy(cam.matrixWorld);liftCam.matrixWorld.elements[13]-=state.lift;liftCam.matrixWorldInverse.copy(liftCam.matrixWorld).invert();liftCam.projectionMatrix.copy(cam.projectionMatrix);liftCam.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
  if(state.hideLive)shared.plDN.value=0;else deferred.frame();
  // shadow uniforms (maps exist after the first frame)
  for(const [l,map,mat,tex] of [[keyLight,'plKeyMap','plKeyMatrix','plKeyTexel'],[contactLight,'plContactMap','plContactMatrix','plContactTexel'],[treeLight,'plTreeMap','plTreeMatrix','plTreeTexel']]){
   if(l.shadow.map){shared[map].value=l.shadow.map.texture;shared[mat].value.copy(l.shadow.matrix);shared[tex].value.set(1/l.shadow.mapSize.x,1/l.shadow.mapSize.y);}
  }
  shared.plKeyOn.value=keyLight.shadow.map&&!state.hideLive?1:0;shared.plTreeOn.value=treeLight.shadow.map&&!state.hideLive?1:0;shared.plContactOn.value=contactLight.shadow.map&&!state.hideLive?1:0;
  lamps.update();shared.plLampOn.value=lamps.active()?1:0;
  pitCast?.update();
  if(field&&!state.hideLive)field.update();
  // the plaza is in focus: view depth of a point on the plaza (moved with the lift)
  const focus=new THREE.Vector3(0,.55,1.2),camPos=new THREE.Vector3().setFromMatrixPosition(liftCam.matrixWorld);
  pipeline.uniforms.focusZ.value=focus.clone().sub(camPos).dot(basis.F);
  {const g=Math.hypot(basis.F.x,basis.F.z)||1,fx=-basis.F.x/g,fz=-basis.F.z/g;pipeline.uniforms.frontAxis.value.set(fx,fz,-(fx*focus.x+fz*focus.z));}
  pipeline.uniforms.dofOn.value=state.dof?1:0;
  // CoC grows with zoom (a lens would): pixels per world unit at this zoom
  const pxPerUnit=(out?out.width:renderer.getDrawingBufferSize(new THREE.Vector2()).x)/((cam.right-cam.left)/cam.zoom);
  pipeline.uniforms.dofPerUnit.value=dofK*pxPerUnit/49;pipeline.uniforms.dofMax.value=Math.min(16,dofMax*pxPerUnit/49);
  shared.plProj.value.copy(cam.projectionMatrix);
  renderer.shadowMap.needsUpdate=true;
  const bg=scene.background;scene.background=null;
  frame.on=true;partBatches?.begin();
  try{
   pipeline.render(()=>{
    renderer.render(bgScene,cam);
    if(state.hideLive){const vis=[];scene.traverse(o=>{if(o!==scene&&o.visible&&(o.isMesh||o.isPoints||o.isLine||o.isSprite)&&!o.userData.plate&&!propMeshes.has(o)){vis.push(o);o.visible=false;}});try{renderer.render(scene,liftCam);}finally{for(const o of vis)o.visible=true;}}
    else{
     // things that must stand out over the box (the far-sea drawer, screen, waves, lighthouse): drawn after the town,
     // without a depth test against the plates, but with their own depth among themselves
     const over=overlayRoots().filter(o=>o.visible);for(const o of over)o.visible=false;
     // CP68: what comes out of the drawer is drawn after it, against the true depth of both the town and the drawer
     const late=scene.children.filter(o=>o.userData.plateLate&&o.visible);for(const o of late)o.visible=false;
     try{renderer.render(scene,liftCam);}finally{for(const o of over)o.visible=true;for(const o of late)o.visible=true;}
     if(over.length){
      // squeeze their depth into the front 1/10000 of the range (in front of everything, order among themselves kept),
      // then write their true depth (no colour) so the tilt-shift still focuses by real distance (clearing the depth
      // buffer instead left the whole town 'far' and blurred it)
      const priorPlanes=renderer.clippingPlanes;
      const edge=over[0].userData.drawerCutX;
      if(Number.isFinite(edge)){
       drawerMouth[0].constant=-edge;
       renderer.clippingPlanes=drawerMouth;
      }
      try{
       const gl=renderer.getContext();gl.depthRange(0,1e-4);
       try{for(const o of over)renderer.render(o,liftCam);}finally{gl.depthRange(0,1);}
       const swapped=[];overlayDepth.depthFunc=THREE.AlwaysDepth;
       for(const o of over)o.traverse(m=>{if((m.isMesh||m.isPoints)&&m.visible){swapped.push([m,m.material]);m.material=overlayDepth;}});
       try{for(const o of over)renderer.render(o,liftCam);}finally{for(const [m,mat] of swapped)m.material=mat;}
      }finally{renderer.clippingPlanes=priorPlanes;}
     }
     for(const o of late)renderer.render(o,liftCam);
    }
    // PL3b: the moon and stars stay crisp: their pixels get the focus distance in the depth the tilt-shift reads
    if(state.dof&&lid.items.length){const sky=lid.items.filter(o=>o.visible);if(sky.length){
     skySharp.uniforms.fd.value=Math.min(1,Math.max(0,(pipeline.uniforms.focusZ.value-cam.near)/(cam.far-cam.near)));
     const sw=[];for(const o of sky)o.traverse(m=>{if(m.isMesh&&m.visible){sw.push([m,m.material]);m.material=skySharp;}});
     try{for(const o of sky)renderer.render(o,cam);}finally{for(const [m,mat] of sw)m.material=mat;}}}
   },{camera:liftCam,out,bloomOn});
  }finally{frame.on=false;partBatches?.end();scene.background=bg;}
 }
 // Numerical check against the bake's own recomposition (preview_night.png: the S rect at 1816x1143, nearest LUT).
 // Renders the plates alone through a test camera framing exactly that rect and returns the mean absolute
 // difference per channel over the whole frame and over the stage (S coverage).
 async function compare({file='preview_night.png',nearest=true,w=1816,h=1143,keep=false,noMips=false,restPose=true}={}){
  // the bake's night picture exactly: manifest weights (pit included), sun/pit layers loaded, no lamp factors
  const wasManual=state.manual,wasWeights={...state.weights};state.manual=true;state.weights={...manifest.night_weights};
  await Promise.all(Object.values(S).map(s=>s.loadExtra()));bindArrays();applyWeights();
  shared.plNoMip.value=noMips?1:0;shared.plRestPose.value=restPose?1:0;
  const pondAlpha=mats.W.uniforms.pPondAlpha.value;mats.W.uniforms.pPondAlpha.value=1; // the bake composes the water at full alpha
  const r=S.S.rectHi,uc=(r[0]+r[1])/2,vc=(r[2]+r[3])/2,hw=(r[1]-r[0])/2,hh=(r[3]-r[2])/2;
  const cam=new THREE.OrthographicCamera(-hw,hw,hh,-hh,.1,200);
  cam.quaternion.copy(camera.getWorldQuaternion(new THREE.Quaternion()));cam.position.copy(basis.R).multiplyScalar(uc).addScaledVector(basis.U,vc).addScaledVector(basis.F,-60);cam.updateMatrixWorld(true);cam.updateProjectionMatrix();
  const out=new THREE.WebGLRenderTarget(w,h,{depthBuffer:false});
  const was={hide:state.hideLive,dof:state.dof,near:pipeline.uniforms.lutNearest.value,dither:pipeline.uniforms.dither.value};
  state.hideLive=true;state.dof=false;pipeline.uniforms.lutNearest.value=nearest?1:0;pipeline.uniforms.dither.value=0;
  const px=new Uint8Array(w*h*4),mask=new Uint8Array(w*h*4);
  try{
   render({cam,out,bloomOn:false});renderer.readRenderTargetPixels(out,0,0,w,h,px);
   // stage mask: S coverage (plate S drawn in mode 4 = white where S is in front)
   mats.S.uniforms.pMode.value=4;mats.BG.uniforms.pMode.value=5;mats.W.uniforms.pMode.value=5;mats.P.uniforms.pMode.value=5;pipeline.uniforms.lutNearest.value=0;
   render({cam,out,bloomOn:false});renderer.readRenderTargetPixels(out,0,0,w,h,mask);
  }finally{for(const k of ['BG','S','W','P'])mats[k].uniforms.pMode.value=0;state.hideLive=was.hide;state.dof=was.dof;pipeline.uniforms.lutNearest.value=was.near;pipeline.uniforms.dither.value=was.dither;out.dispose();shared.plNoMip.value=0;shared.plRestPose.value=0;state.manual=wasManual;state.weights=wasWeights;applyWeights();mats.W.uniforms.pPondAlpha.value=pondAlpha;}
  const {PLATE_BASE}=await import('./plate-assets.mjs');
  const bmp=await createImageBitmap(await fetch(PLATE_BASE+file).then(r=>r.blob()),{colorSpaceConversion:'none',premultiplyAlpha:'none'});
  const cv=new OffscreenCanvas(w,h),cx=cv.getContext('2d',{willReadFrequently:true});cx.drawImage(bmp,0,0);const ref=cx.getImageData(0,0,w,h).data;
  // readRenderTargetPixels rows start at the bottom
  const sum=[0,0,0],sumS=[0,0,0];let n=0,nS=0;const hist=new Uint32Array(256);const diff=new Uint8ClampedArray(w*h*4);const mine=new Uint8ClampedArray(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=((h-1-y)*w+x)*4,j=(y*w+x)*4;let m=0;const stage=mask[i]>127;
   for(let c=0;c<3;c++){const d=Math.abs(px[i+c]-ref[j+c]);sum[c]+=d;if(stage)sumS[c]+=d;m=Math.max(m,d);diff[j+c]=Math.min(255,d*8);mine[j+c]=px[i+c];}
   diff[j+3]=255;mine[j+3]=255;hist[m]++;n++;if(stage)nS++;}
  const res={size:[w,h],nearestLut:nearest,mad:sum.map(v=>+(v/n).toFixed(3)),madStage:sumS.map(v=>+(v/nS).toFixed(3)),stageFraction:+(nS/n).toFixed(3),
   over8:+(hist.slice(9).reduce((a,b)=>a+b,0)/n).toFixed(4),over24:+(hist.slice(25).reduce((a,b)=>a+b,0)/n).toFixed(4)};
  if(keep){const toUrl=async a=>{const c2=new OffscreenCanvas(w,h);c2.getContext('2d').putImageData(new ImageData(a,w,h),0,0);const b=await c2.convertToBlob({type:'image/png'});return new Promise(ok=>{const fr=new FileReader();fr.onload=()=>ok(fr.result);fr.readAsDataURL(b);});};res.mine=await toUrl(mine);res.diff=await toUrl(diff);}
  return res;
 }
 // ---- the lid's moon and stars (PL3): the page's own sky layout (celestial phases, twinkle, avoid-the-DOM), laid out
 // on the part of the lid's lining that the rest frame shows, at the lining's depth, so they pan and zoom with the
 // box; draw on the upright lining only when the whole disc fits above its lacquered trim.
 const lidSky=boxParts?.parts?.lid_sky,BACK_WALL_DEPTH=+(q.get('skywall')||((boxParts?.parts?.well?.depth?.[1]??9.6)-.5));
 const lid={items:[],lining:null,frame(){}};
 for(const [id,o] of entities)if(/^(moon|star)\./.test(id)){lid.items.push(o);bgScene.attach(o);}
 // PL4: the BG pass has no lights, so the moon's cut paper edge (lit, barely emissive) read as a dark rim; a soft warm
 // ambient there lights only the moon and stars (the BG plate, backdrop and jacks are unlit shader materials)
 {const amb=new THREE.AmbientLight(0xfff0d8,+(q.get('skyamb')??1.1));amb.name='plate sky items ambient';bgScene.add(amb);}
 if(lidSky&&environment.setSkyFrame){
  const depthAt=v=>lidSky.depth[0]+(v-lidSky.v[0])/(lidSky.v[1]-lidSky.v[0])*(lidSky.depth[1]-lidSky.depth[0]);
  // the clear-sky layout follows the town's skyline; on the lining a simpler one: the moon high on the right (it may
  // dip behind the rim), five stars spread over the band, all clear of the page's own corners
  const hit=(a,ks)=>ks.some(k=>a.x0<k.x1&&a.x1>k.x0&&a.y0<k.y1&&a.y1>k.y0);
  const liningLayout=(fr,keepOut)=>{
   const out={},h=fr.top-fr.bottom,placed=[];
   const s=Math.max(.6,Math.min(1,h*1.15/(2*.92))),hw=.76*s,hh=.92*s,y=fr.top-Math.max(hh+.23,h*.39);
   let x=fr.left+(fr.right-fr.left)*.81;while(x>fr.left+hw&&hit({x0:x-hw,x1:x+hw,y0:y-hh,y1:y+hh},keepOut))x-=.15;
   out['moon.paper_crescent']={x,y,scale:s,grow:1.1};placed.push({x0:x-hw-.3,x1:x+hw+.3,y0:y-hh,y1:y+hh});
   const stars=[['star.sky_star_04',.923,.62],['star.sky_star_03',.62,.3],['star.sky_star_00',.04,.42],['star.sky_star_01',.17,.72],['star.sky_star_02',.33,.5]];
   for(const [id,fx,fy] of stars){const r=.22*.85;let sx=fr.left+(fr.right-fr.left)*fx,sy=Math.min(fr.top-.1-r,Math.max(fr.bottom+.55+r,fr.bottom+h*fy));
    let n=0;while(n++<60&&hit({x0:sx-r,x1:sx+r,y0:sy-r,y1:sy+r},[...keepOut,...placed]))sx+=.2;
    out[id]={x:sx,y:sy,scale:.85,grow:1};placed.push({x0:sx-r-.2,x1:sx+r+.2,y0:sy-r,y1:sy+r});}
   return out;};
  // in front of the felt deck at the item's lowest point (the deck rises toward the back wall), never behind the wall
  const deck=boxParts?.parts?.deck,wallDepth=v=>deck?Math.min(BACK_WALL_DEPTH,deck.depth[0]+(v-deck.v[0])/(deck.v[1]-deck.v[0])*(deck.depth[1]-deck.depth[0])-.35):BACK_WALL_DEPTH;
  environment.setSkyFrame(fr=>{
   const bottom=lidSky.v[0]+.10,top=fr.top-.08,left=Math.max(fr.left,lidSky.u[0]+.5),right=Math.min(fr.right,lidSky.u[1]-.5);
   lid.lining={units:+(top-bottom).toFixed(2),top:+fr.top.toFixed(2),liningFrom:lidSky.v[0]};
   // PL3b: no lining in frame (16:10, 16:9): the classic corner layout, anchored on a plane just in front of the
   // box's inner back wall (the dark felt deck and wall read as night there), so they still pan and zoom with the box
   // With a narrow slice of lining (landscape tablet) neither the
   // crescent nor the lower edge of the sun should touch the red hinge.
   if(top-bottom<2.12||right-left<4){
    lid.lining.mode='back wall';return {frame:{...fr,top:Math.min(fr.top,10.16)},depth:wallDepth};
   }
   lid.lining.mode='lining';
   return {frame:{left,right,top,bottom},depth:depthAt(lidSky.v[0])-.3,layout:liningLayout};
  });
 }
 // ---- the pond (plates-v3): its water surface is in W, over a painted bed in S. Inside the pond's rectangle
 // (box-parts.json parts.pond) W is drawn at 0.75 of its alpha, so fish and what floats show through the water.
 {const pond=boxParts?.parts?.pond;const u=mats.W.uniforms;if(pond){live.plPond.value.set(pond.u[0],pond.u[1],pond.v[0],pond.v[1]);live.plPondY.value=pond.top_height_three_y;u.pPond.value.set(pond.u[0],pond.u[1],pond.v[0],pond.v[1]);mats.S.uniforms.pPond.value.copy(u.pPond.value);u.pPondD.value.set(pond.depth[0]-.05,pond.depth[1]+.05);}}
 // ---- lights that are not in the plates: deferred on the painting and on the live things
 const deferred=createDeferredLights({scene,art,uniforms:shared,exclude:new Set([keyLight,contactLight,treeLight])});
 // ---- quality switch (reloads every set; the old textures stay until the new ones are bound)
 let switching=null;
 async function setQuality(qual){
  if(qual===quality||switching)return switching;
  switching=(async()=>{const next=await loadSets(qual);const old=S;S=Object.fromEntries(next.map(s=>[s.name,s]));quality=qual;bindArrays();applyWeights();for(const s of Object.values(old))s.dispose();api.sets=S;switching=null;return qual;})();
  return switching;
 }
 // The side-stage pass is depth-independent of the baked lid and town.
 // Match its opening to the plinth, so the folded screen and runners slip
 // beneath the rim on the outward and return strokes. Keep the identical
 // cut for the true-depth pass or the hidden part blurs the pond.
 const drawerMouth=[new THREE.Plane(new THREE.Vector3(1,0,0),0)];
 let overlayRoots=()=>[];
 const skySharp=new THREE.ShaderMaterial({uniforms:{fd:{value:.5}},vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float fd;void main(){gl_FragDepth=fd;gl_FragColor=vec4(0.);}',colorWrite:false,depthWrite:true,depthFunc:THREE.AlwaysDepth});const overlayDepth=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:true});
 let dofK=+(q.get('dofk')||1.1),dofMax=+(q.get('dofmax')||6);pipeline.uniforms.band.value=+(q.get('dofband')||7);/* lead (owner's review: 'why is the person at the top right blurred, only the middle is sharp'): the focus band behind the plaza was 2.6, so the terrace, the far houses and everyone on them were soft; 7 keeps the whole inhabited stage sharp and leaves only the far rim and the box behind it soft */pipeline.uniforms.bandNear.value=+(q.get('dofnear')||5.4);
 // PL5 item 7: the front blur only reaches past the tram's loop (frontness 7.26 at most) — the rim plants (to ~8.2)
 pipeline.uniforms.frontFrom.value=+(q.get('dofff')??7.15);pipeline.uniforms.frontTo.value=+(q.get('dofft')??7.6);
 const api={
  manifest,sets:S,materials:mats,quads,pipeline,shared,live,lit,lamps,stats:()=>({...stats,lit:lit.stats,lamps:lamps.stats()}),bgScene,liftCam,keyLight,contactLight,treeLight,treeLamp,
  render,compare,
  async prepareCompile(){hideThreeLights();lit.scan(scene);},
  setSeason(amount,front){shared.plSeason.value.set(amount,front);},
  setDaylight(amount,disc){shared.plDay.value.set(disc?.x||0,disc?.y||0,amount);},
  setWeights(w){
   Object.assign(state.weights,w);applyWeights();
   // The existing live shadow map tracks the strongest blend of lamps
   // and sunlight. No extra shadow pass or texture for the daytime cast.
   const h=mats.S.uniforms.sW.value[S.S.index.sunH]?.y||0;
   const l=mats.S.uniforms.sW.value[S.S.index.sunL]?.y||0;
   const direct=live.plKeyDir.value.copy(keyDir).addScaledVector(sunH,1.15*h).addScaledVector(sunL,.9*l).normalize();
   keyLight.position.copy(aim).addScaledVector(direct,40);
  },
  weights:()=>({...state.weights}),
  setLamp(id,f){lamps.setLamp(id,f);},
  setWindow(i,f){lamps.setWindow(i,f);},
  setLift(x){state.lift=Math.max(0,Math.min(5,+x||0));placeJacks();},
  lift:()=>state.lift,field,pitCast,
  setSnow(x){state.snow=Math.max(0,Math.min(1,+x||0));shared.plSnow.value=state.snow;},
  setWet(x){shared.plWet.value=Math.max(0,Math.min(1,+x||0));},
  setAsleep(x){state.asleep=Math.max(0,Math.min(1,+x||0));},asleep:()=>state.asleep||0,
  setQuality,quality:()=>quality,vram:vramMB,
  setBackdrop({tint=[1,1,1],haze=0,hazeColor=[1,.62,.3],ink=[0,0,0],inkAmount=0}={}){const u=mats.BG.uniforms;u.pTint.value.fromArray(tint);u.pHaze.value.fromArray(hazeColor).multiplyScalar(haze);u.pInk.value.fromArray(ink);u.pInkAmount.value=inkAmount;},
  deferred,lid,boxParts,
  setOverlayRoots(fn){
   overlayRoots=fn;
   // The normal town pass has no clipping. Prepare the drawer's clipped
   // programs too, while the film still covers the canvas. Three establishes
   // global planes on render, not on compile. Bind an empty, offscreen pass
   // first, and leave both that state and the caller's target as we found them.
   const wing=fn()[0];if(!wing)return;
   const target=renderer.getRenderTarget(),planes=renderer.clippingPlanes;
   const empty=new THREE.Group();
   try{
    renderer.setRenderTarget(pipeline.target);
    renderer.clippingPlanes=drawerMouth;
    renderer.render(empty,camera);
    renderer.compile(wing,camera);
    const paper=wing.getObjectByProperty('isMesh',true);
    if(paper)renderer.compile(new THREE.Mesh(paper.geometry,overlayDepth),camera,wing);
   }finally{
    renderer.clippingPlanes=planes;
    try{renderer.render(empty,camera);}finally{renderer.setRenderTarget(target);}
   }
  },
  setDof(on,{k,max}={}){state.dof=!!on;if(k!=null)dofK=k;if(max!=null)dofMax=max;},
  setHideLive(v){state.hideLive=!!v;},
  setMode(m){for(const k of ['BG','S','W','P'])mats[k].uniforms.pMode.value=m;},
  setSnowDepth(tex){shared.plSnowDepth.value=tex||blank;},
  // PL5 rim moonlight (plate-shaders plRimF): k, the radii r0..r1 from the lantern tree (x, z), the cool tint
  setRim({k=0,r0,r1,center,tint}={}){const u=shared.plRim.value;u.x=Math.max(0,+k||0);if(r0!=null)u.y=r0;if(r1!=null)u.z=r1;if(center)shared.plRimC.value.set(center[0],center[1]);if(tint)shared.plRimTint.value.fromArray(tint);},
  // PL5b snow cue (plate-shaders plSweepF): front 0..1 moves the edge from behind the lid to past the front rim
  setSweep(front=0,amount=0,band=0){const u=shared.plSweep.value;u.w=Math.max(0,+band||0);u.x=SWEEP_BACK+(SWEEP_FRONT-SWEEP_BACK)*Math.max(0,Math.min(u.w>0?1.6:1,+front||0));u.z=Math.max(0,Math.min(1,+amount||0));},
  setSweepTint(t){const v=shared.plSweepTint.value;if(t)v.set(t[0],t[1],t[2]);else v.set(.7,.93,1.6);},
  sweep:()=>shared.plSweep.value.toArray(),
  rim:()=>({k:shared.plRim.value.x,r0:shared.plRim.value.y,r1:shared.plRim.value.z,center:shared.plRimC.value.toArray(),tint:shared.plRimTint.value.toArray()}),
 };
 const sky=createPlateSky({plates:api,scene,art,environment,entities});api.sky=sky;
 // called by main.mjs every frame with the presented state (skipped with ?platesky=0, then setWeights rules)
 const skyOn=q.get('platesky')!=='0';
 api.sync=s=>{
  syncPond(mats.W.uniforms,s,entities,!state.manual&&!state.hideLive&&!window.koyoiFilmHold);
  return sky.frame(s,{enabled:skyOn&&!state.manual});
 };api.setManual=v=>{state.manual=!!v;};
 return api;
}
