// PERF1: render-cost reductions that leave the picture the same. Exact (pixel-identical in a frozen frame): 1, 2, 3
// (except the documented light tolerance), 4 (culling and scissor). Two bounded approximations, both invisible in
// motion and absent from still captures: the glass's screen copy may be one frame old (4), and a cached static
// shadow may be drawn from a light pose up to 0.001 rad old while the sky eases (3).
import * as THREE from 'three';
import {Pass,FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {CopyShader} from 'three/addons/shaders/CopyShader.js';

// 1. Point and spot lights: skip the BRDF where the light contributes exactly zero. three.js already sets
// directLight.visible = (color != 0) after the distance cutoff / cone test; RE_Direct adds irradiance*color,
// which is exactly 0 there, so skipping it changes no pixel. Lights at intensity 0 (fireworks glow, marker
// lamps, follow-spot at rest) become a uniform branch and cost almost nothing. Directional lights untouched.
export function patchLightLoops(){
 const key='lights_fragment_begin';const src=THREE.ShaderChunk[key];if(src.includes('/*perf1-visible*/'))return true;
 const call='RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
 const point=src.indexOf('#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )'),spot=src.indexOf('#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )'),dir=src.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )');
 if(point<0||spot<0||dir<0||!(point<spot&&spot<dir))return false;
 const head=src.slice(0,point),mid=src.slice(point,dir),tail=src.slice(dir);
 if(mid.split(call).length!==3)return false;
 THREE.ShaderChunk[key]=head+mid.split(call).join(`if ( directLight.visible ) { /*perf1-visible*/ ${call} }`)+tail;return true;
}
// 2. Multisampling only where it matters: the scene is drawn into its own 4x MSAA target and resolved once;
// the post chain (AO blend, bloom add, output) then runs on single-sample targets. Full-screen quads have no
// geometric edges, so a 4x target only multiplied their bandwidth and added resolves; the result is the same.
export class SceneMSAAPass extends Pass{
 constructor(scene,camera,samples=4){
  super();this.scene=scene;this.camera=camera;this.needsSwap=false;this.clear=true;
  this.target=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples});this.target.texture.name='perf1.sceneMSAA';
  this.copy=new FullScreenQuad(new THREE.ShaderMaterial({uniforms:THREE.UniformsUtils.clone(CopyShader.uniforms),vertexShader:CopyShader.vertexShader,fragmentShader:CopyShader.fragmentShader,blending:THREE.NoBlending,depthTest:false,depthWrite:false}));
 }
 setSize(w,h){this.target.setSize(w,h);}
 render(renderer,writeBuffer,readBuffer){
  const auto=renderer.autoClear;renderer.autoClear=false;
  renderer.setRenderTarget(this.target);if(this.clear)renderer.clear(renderer.autoClearColor,renderer.autoClearDepth,renderer.autoClearStencil);
  this.before?.();try{renderer.render(this.scene,this.camera);}finally{this.after?.();}
  this.copy.material.uniforms.tDiffuse.value=this.target.texture;renderer.setRenderTarget(this.renderToScreen?null:readBuffer);this.copy.render(renderer);
  renderer.autoClear=auto;
 }
 dispose(){this.target.dispose();this.copy.dispose();}
}

// 3. Static caches. Most of the town does not move between frames. A tracker compares every renderable's world
// matrix, effective visibility, geometry and depth-relevant material state with the previous frame (exact
// equality, no tolerance). Objects unchanged for a while join a static set that is drawn once into a cached
// buffer; each frame the cache is copied (blit) and only the remaining objects are drawn on top with the depth
// test, which composes exactly the same depth as drawing everything. Any change of a cached object, of the camera
// or of the buffer size rebuilds the cache in that same frame, so no stale pixel is ever shown (the light has a
// small tolerance, see LIGHT_EPS). While the camera or light keeps moving the caches step aside entirely.
// Used for the sun's shadow map and for GTAO's normal/depth pre-pass. Objects that keep changing (residents,
// animals, vehicles, sway) stay in the per-frame set after a few demotions.
const HIDDEN_LAYER=1<<31;
function rec(o){return o.userData.__perf??=({m:new Float64Array(16),key:[],vis:false,since:0,strikes:0,moves:0,shadow:false,normal:false,seen:-1});}
// Everything besides the world matrix that changes what an object writes into a depth or normal buffer. Written
// into a reused array and compared in place (no per-frame allocation for ~2000 objects).
const _k=[];
function stateKey(o){
 const g=o.geometry,p=g?.attributes?.position,mats=Array.isArray(o.material)?o.material:[o.material];_k.length=0;
 _k.push(g?.id??0,p?.version??0,g?.drawRange?.start??0,g?.drawRange?.count??0,o.castShadow?1:0,o.layers.mask,o.frustumCulled?1:0,mats.length);
 if(o.isInstancedMesh||o.isBatchedMesh)_k.push(NaN);// never equal: instanced effects are always redrawn
 if(o.morphTargetInfluences)for(const v of o.morphTargetInfluences)_k.push(v);
 for(const m of mats){if(!m){_k.push(-1);continue;}_k.push(m.id,m.visible?1:0,m.side,m.shadowSide??-1,m.alphaTest,m.wireframe?1:0,m.depthWrite?1:0,m.depthTest?1:0,m.map?.id??0,m.alphaMap?.id??0,m.displacementMap?.id??0);}
 return _k;}
function sameKey(r,k){const a=r.key;if(a.length!==k.length){r.key=k.slice();return false;}let same=true;for(let i=0;i<k.length;i++)if(a[i]!==k[i]){same=false;a[i]=k[i];}return same;}
export function createRenderCache({renderer,scene,camera,sun,ao,enabled={}}){
 const gl=renderer.getContext(),state=renderer.state,props=renderer.properties;let frame=0;
 // Objects that have never changed join after STABLE frames; anything that has moved before (a resident's arm, a
 // swaying lantern) must rest for MOVER_STABLE frames, and after MAX_STRIKES demotions stays in the per-frame set.
 const STABLE=90,MOVER_STABLE=600,MAX_STRIKES=2,PROMOTE_EVERY=240;const all=[];const stats={why:{},shadowRebuilds:0,normalRebuilds:0,shadowStatic:0,normalStatic:0,bypass:0};
 function scan(){
  all.length=0;frame++;
  // PERF2: parts drawn by a part batch (src/part-batches.mjs) are never drawn themselves; tracking them would only
  // invalidate caches they are not in. Their children (held props) are still walked.
  const walk=(o,vis)=>{vis=vis&&o.visible;if((o.isMesh||o.isLine||o.isPoints)&&!o.userData.perf2Batched){const r=rec(o);const e=o.matrixWorld.elements;let moved=false;for(let i=0;i<16;i++)if(r.m[i]!==e[i]){moved=true;r.m[i]=e[i];}
    const same=sameKey(r,stateKey(o));if(moved||!same||vis!==r.vis||r.seen!==frame-1){if(r.seen===frame-1)r.moves++;r.since=frame;r.vis=vis;if(r.shadow){shadow.valid=false;r.strikes++;}if(r.normal){normal.valid=false;r.strikes++;}r.shadow=r.normal=false;}
    r.seen=frame;all.push(o);}
   for(const c of o.children)walk(c,vis);};
  walk(scene,true);
 }
 const stable=r=>r.vis&&frame-r.since>=(r.moves?MOVER_STABLE:STABLE)&&r.strikes<MAX_STRIKES;
 function fbo(rt){return props.get(rt).__webglFramebuffer;}
 function blit(src,dst,bits){
  state.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo(src));state.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fbo(dst));
  state.setScissorTest(false);state.buffers.color.setMask(true);state.buffers.depth.setMask(true);
  gl.blitFramebuffer(0,0,src.width,src.height,0,0,dst.width,dst.height,bits,gl.NEAREST);
  state.bindFramebuffer(gl.READ_FRAMEBUFFER,null);state.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fbo(dst));
 }
 // after-clear hook: when the armed target is cleared, copy the cached static content into it.
 let armed=null;const clear=renderer.clear.bind(renderer);
 renderer.clear=function(c=true,d=true,s=true){if(frozen&&renderer.getRenderTarget()===sun.shadow.map)shadowStarted=true;const r=clear(c,d,s);if(armed&&renderer.getRenderTarget()===armed.target){const a=armed;armed=null;blit(a.source,a.target,a.bits);}return r;};
 const hide=list=>{const saved=[];for(const o of list){saved.push(o.layers.mask);o.layers.mask=HIDDEN_LAYER;}return saved;};
 const unhide=(list,saved)=>{for(let i=0;i<list.length;i++)list[i].layers.mask=saved[i];};
 // ---- shadow map ----
 const shadow={valid:false,rt:null,lightKey:'',members:[],lastBuild:-1e9};
 const void0=new THREE.OrthographicCamera(-.001,.001,.001,-.001,.1,.2);void0.position.set(0,-1e5,0);void0.lookAt(0,-2e5,0);void0.updateMatrixWorld();const void0rt=new THREE.WebGLRenderTarget(1,1);void0rt.texture.name='perf1.void';
 function lightKey(){const s=sun.shadow,c=s.camera;return [c.left,c.right,c.top,c.bottom,c.near,c.far,c.zoom,s.mapSize.x,s.mapSize.y,sun.visible?1:0].join();}
 // The sky eases the sun asymptotically for many seconds after a change. A cached static shadow is kept while
 // the light has turned by less than LIGHT_EPS (0.001 rad: a 5-unit-tall roof's shadow edge moves < 0.3 px at
 // the default zoom); during such frames the whole shadow pass (static and moving casters alike) is drawn from
 // the light pose of the cache, so both halves agree, and shading still uses the current light.
 const LIGHT_EPS=.001,_a=new THREE.Vector3(),_b=new THREE.Vector3();
 const lightDir=(m,t,out)=>out.setFromMatrixPosition(t).sub(_b.setFromMatrixPosition(m)).normalize();
 const SETTLE=12,lastLight={key:'',dir:new THREE.Vector3(),moved:-1e9};let frozen=null,shadowStarted=false;const pose={sun:new THREE.Matrix4(),target:new THREE.Matrix4(),dir:new THREE.Vector3()};
 function otherShadowLights(){let n=0;scene.traverseVisible(o=>{if(o.isLight&&o.castShadow&&o!==sun)n++;});return n;}
 function buildShadow(promote){
  const map=sun.shadow.map;if(!shadow.rt||shadow.rt.width!==map.width||shadow.rt.height!==map.height){shadow.rt?.dispose();shadow.rt=new THREE.WebGLRenderTarget(map.width,map.height,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});shadow.rt.texture.name='perf1.staticShadow';}
  // a demotion keeps the remaining members; new members join only on the periodic promotion
  shadow.members=promote?all.filter(o=>o.castShadow&&stable(rec(o))):shadow.members.filter(o=>rec(o).shadow&&o.castShadow&&rec(o).vis);for(const o of all)rec(o).shadow=false;
  // draw only the static members into the cache target
  const ms=new Set(shadow.members);const dyn=all.filter(o=>o.castShadow&&!ms.has(o));for(const o of dyn)o.castShadow=false;
  // The shadow map can only be drawn inside renderer.render(); render the scene once through a camera that sees
  // nothing (far below the stage, 1x1 target) so the only real work is the shadow pass into the cache target.
  void0.layers.mask=camera.layers.mask;const prevRT=renderer.getRenderTarget();
  const saved=sun.shadow.map;sun.shadow.map=shadow.rt;renderer.shadowMap.needsUpdate=true;renderer.setRenderTarget(void0rt);renderer.render(scene,void0);sun.shadow.map=saved;renderer.setRenderTarget(prevRT);
  for(const o of dyn)o.castShadow=true;renderer.shadowMap.needsUpdate=true;
  for(const o of shadow.members)rec(o).shadow=true;shadow.valid=true;shadow.lightKey=lightKey();pose.sun.copy(sun.matrixWorld);pose.target.copy(sun.target.matrixWorld);lightDir(sun.matrixWorld,sun.target.matrixWorld,pose.dir);shadow.lastBuild=frame;stats.shadowRebuilds++;stats.shadowStatic=shadow.members.length;
 }
 let shadowHidden=null;
 function beforeScene(){
  if(enabled.shadow===false||!sun.castShadow||!sun.shadow.map||!renderer.shadowMap.enabled||!renderer.shadowMap.needsUpdate||otherShadowLights()){shadow.valid=false;stats.bypass++;return;}
  // While the light is swinging (sky transitions) a cache would be rebuilt every frame and only add work: draw the
  // shadow map the ordinary way until the light has been (nearly) still for SETTLE frames.
  lightDir(sun.matrixWorld,sun.target.matrixWorld,_a);const lk=lightKey();if(lk!==lastLight.key||_a.angleTo(lastLight.dir)>LIGHT_EPS*.25){lastLight.key=lk;lastLight.dir.copy(_a);lastLight.moved=frame;}
  if(frame-lastLight.moved<SETTLE){shadow.valid=false;stats.lightBypass=(stats.lightBypass||0)+1;return;}
  const why=!shadow.valid?'member':'';if(shadow.valid&&(lk!==shadow.lightKey||_a.angleTo(pose.dir)>LIGHT_EPS)){shadow.valid=false;}
  const promote=frame-shadow.lastBuild>=PROMOTE_EVERY&&all.some(o=>o.castShadow&&!rec(o).shadow&&stable(rec(o)));
  if(!shadow.valid||promote){const k=why||(shadow.valid?'promote':'light');stats.why[k]=(stats.why[k]||0)+1;buildShadow(promote||k==='light'||!shadow.rt);}
  shadowHidden=shadow.members;for(const o of shadowHidden)o.castShadow=false;
  armed={target:sun.shadow.map,source:shadow.rt,bits:gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT};
  if(!sun.matrixWorld.equals(pose.sun)||!sun.target.matrixWorld.equals(pose.target)){frozen={sun:sun.matrixWorld.clone(),target:sun.target.matrixWorld.clone()};sun.matrixWorld.copy(pose.sun);sun.target.matrixWorld.copy(pose.target);shadowStarted=false;stats.frozen=(stats.frozen||0)+1;}
 }
 function thaw(){if(frozen){sun.matrixWorld.copy(frozen.sun);sun.target.matrixWorld.copy(frozen.target);frozen=null;}}
 function afterScene(){thaw();if(shadowHidden){for(const o of shadowHidden)o.castShadow=true;shadowHidden=null;}armed=null;}
 // the shadow pass ends by restoring the previous render target: give the light back its current pose there,
 // before three.js reads it for shading.
 const setRT=renderer.setRenderTarget.bind(renderer);
 renderer.setRenderTarget=function(t,...a){if(frozen&&shadowStarted&&t!==sun.shadow.map){shadowStarted=false;thaw();}return setRT(t,...a);};
 // ---- GTAO normal/depth pre-pass ----
 const normal={valid:false,rt:null,camKey:'',members:[],lastBuild:-1e9};
 const lastCam={key:'',moved:-1e9};const camKey=()=>camera.matrixWorld.elements.join()+'|'+camera.projectionMatrix.elements.join()+'|'+camera.layers.mask;
 const drawOverride=ao._renderOverride.bind(ao);
 function buildNormal(args,promote){
  const t=ao.normalRenderTarget;if(!normal.rt||normal.rt.width!==t.width||normal.rt.height!==t.height){normal.rt?.dispose();const d=new THREE.DepthTexture();d.format=THREE.DepthStencilFormat;d.type=THREE.UnsignedInt248Type;normal.rt=new THREE.WebGLRenderTarget(t.width,t.height,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,type:THREE.HalfFloatType,depthTexture:d});normal.rt.texture.name='perf1.staticNormal';}
  normal.members=promote?all.filter(o=>o.isMesh&&stable(rec(o))):normal.members.filter(o=>rec(o).normal&&rec(o).vis);for(const o of all)rec(o).normal=false;const ms=new Set(normal.members);const dyn=all.filter(o=>!ms.has(o));
  const saved=hide(dyn);drawOverride(args[0],args[1],normal.rt,args[3],args[4]);unhide(dyn,saved);
  for(const o of normal.members)rec(o).normal=true;normal.valid=true;normal.camKey=camKey();normal.lastBuild=frame;stats.normalRebuilds++;stats.normalStatic=normal.members.length;
 }
 ao._renderOverride=function(r,material,target,clearColor,clearAlpha){
  if(enabled.normal===false||target!==ao.normalRenderTarget)return drawOverride(r,material,target,clearColor,clearAlpha);
  const ck=camKey();if(ck!==lastCam.key){lastCam.key=ck;lastCam.moved=frame;}
  if(frame-lastCam.moved<SETTLE){normal.valid=false;stats.cameraBypass=(stats.cameraBypass||0)+1;return drawOverride(r,material,target,clearColor,clearAlpha);}
  if(normal.valid&&(ck!==normal.camKey||normal.rt.width!==target.width||normal.rt.height!==target.height))normal.valid=false;
  const promote=frame-normal.lastBuild>=PROMOTE_EVERY&&all.some(o=>o.isMesh&&!rec(o).normal&&stable(rec(o)));
  if(!normal.valid||promote)buildNormal([r,material,target,clearColor,clearAlpha],promote||!normal.rt||normal.camKey!==ck||normal.rt.width!==target.width||normal.rt.height!==target.height);
  // The cached copy already holds the background; drawing it again after the copy would cover the town.
  const saved=hide(normal.members),bg=scene.background;scene.background=null;armed={target,source:normal.rt,bits:gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT};
  try{return drawOverride(r,material,target,clearColor,clearAlpha);}finally{armed=null;scene.background=bg;unhide(normal.members,saved);}
 };
 return {scan,beforeScene,afterScene,stats,enabled,objects:()=>all,_debug:{shadow,normal,all},invalidate(){shadow.valid=false;normal.valid=false;}};
}

// 4. Transmission pre-pass culling. A transmissive material (the greenhouse glass and the tram window, transmission
// 0.14) makes three.js redraw every opaque object into a 4x multisampled screen copy each frame, although the glass
// only reads that copy around its own pixels. Objects whose bounding sphere lies farther than a safety margin from
// every transmissive object's screen rectangle are skipped in that copy only. The margin covers the mip level and
// bicubic footprint the glass samples (thickness 0: no refraction offset), so the pixels the glass reads are the same.
export function createTransmissionCull({renderer,scene,camera,enabled={}}){
 const rects=[];let frameId=0;const v=new THREE.Vector3(),s=new THREE.Sphere(),box=new THREE.Box3();
 const isTransmissionTarget=t=>t&&t.samples>0&&t.texture.generateMipmaps===true&&t.texture.minFilter===THREE.LinearMipmapLinearFilter;
 let target=null,reuse=false,lastKey='',refreshTick=0;
 // Live frames may reuse the previous frame's copy on every other frame (half the draws). Only when the camera,
 // the buffer size and the glass rectangles are unchanged; still captures (force) always redraw it.
 function prepare(force=false){
  frameId++;rects.length=0;if(enabled.transmission===false){if(target)target.scissorTest=false;return;}
  const size=renderer.getDrawingBufferSize(new THREE.Vector2());
  scene.traverseVisible(o=>{if(!o.isMesh)return;const mats=Array.isArray(o.material)?o.material:[o.material];let lod=-1;for(const m of mats)if(m?.transmission>0){const r=(m.roughness??0)*THREE.MathUtils.clamp((m.ior??1.5)*2-2,0,1);lod=Math.max(lod,Math.log2(size.x)*r);}if(lod<0)return;
   if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
   let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(let i=0;i<8;i++){v.set(i&1?box.max.x:box.min.x,i&2?box.max.y:box.min.y,i&4?box.max.z:box.min.z).project(camera);x0=Math.min(x0,v.x);x1=Math.max(x1,v.x);y0=Math.min(y0,v.y);y1=Math.max(y1,v.y);}
   const px=Math.max(96,1.5*2**(Math.ceil(lod)+2)),mx=px/size.x*2,my=px/size.y*2;rects.push([x0-mx,y0-my,x1+mx,y1+my]);});
  // Scissor the screen copy to the same rectangles' bounds: clear, background, draws and the MSAA resolve then
  // touch only the part the glass reads (pixels outside keep older content that nothing samples).
  if(target){if(rects.length){let a=1,b=1,cx=-1,d=-1;for(const r of rects){a=Math.min(a,r[0]);b=Math.min(b,r[1]);cx=Math.max(cx,r[2]);d=Math.max(d,r[3]);}
    const W=target.width,H=target.height,x0=Math.max(0,Math.floor((a+1)/2*W)),y0=Math.max(0,Math.floor((b+1)/2*H)),x1=Math.min(W,Math.ceil((cx+1)/2*W)),y1=Math.min(H,Math.ceil((d+1)/2*H));
    if(x1>x0&&y1>y0&&W===size.x&&H===size.y){target.scissor.set(x0,y0,x1-x0,y1-y0);target.scissorTest=true;}else target.scissorTest=false;}else target.scissorTest=false;}
  const key=camera.matrixWorld.elements.join()+camera.projectionMatrix.elements.join()+size.x+'x'+size.y+JSON.stringify(rects);
  refreshTick++;reuse=!force&&enabled.reuse!==false&&key===lastKey&&refreshTick%2===1;lastKey=key;if(reuse)stats.reused++;
 }
 function needed(o){
  if(!o.parent)return true;// three.js internals (background plane)
  const c=o.userData.__tx??={id:-1,keep:true};if(c.id===frameId)return c.keep;c.id=frameId;
  let sphere;if(o.isInstancedMesh||o.isBatchedMesh){if(!o.boundingSphere)o.computeBoundingSphere();sphere=s.copy(o.boundingSphere).applyMatrix4(o.matrixWorld);}else{const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();sphere=s.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);}
  if(!Number.isFinite(sphere.radius)){c.keep=true;return true;}
  v.copy(sphere.center).project(camera);const rx=sphere.radius*Math.abs(camera.projectionMatrix.elements[0]),ry=sphere.radius*Math.abs(camera.projectionMatrix.elements[5]);
  c.keep=rects.some(r=>v.x+rx>=r[0]&&v.x-rx<=r[2]&&v.y+ry>=r[1]&&v.y-ry<=r[3]);return c.keep;
 }
 const rbd=renderer.renderBufferDirect.bind(renderer);const stats={skipped:0,kept:0,reused:0};
 const clear=renderer.clear.bind(renderer);renderer.clear=function(...a){if(reuse&&isTransmissionTarget(renderer.getRenderTarget()))return;return clear(...a);};
 renderer.renderBufferDirect=function(cam,sc,geometry,material,object,group){
  if(enabled.transmission!==false&&camera.isOrthographicCamera&&cam===camera&&isTransmissionTarget(renderer.getRenderTarget())){target=renderer.getRenderTarget();if(reuse||!needed(object)){stats.skipped++;return;}stats.kept++;}
  return rbd(cam,sc,geometry,material,object,group);
 };
 return {prepare,stats,enabled};
}


// 5. Show start-up. Shows build or reveal props whose shaders have never been compiled; drawing them right away
// makes the GPU process compile and link synchronously (the 70–600 ms gaps at show start). A newly visible object
// with an uncompiled material is compiled in parallel (KHR_parallel_shader_compile through compileAsync) and kept
// out of the frame for the few frames that takes; still captures pass force and compile synchronously as before.
export function createCompileGate({renderer,scene,camera,enabled={}}){
 const props=renderer.properties,pending=new Map(),ready=new WeakSet(),known=new WeakMap();const stats={gated:0,objects:0,maxWaitMs:0};
 const compiled=m=>!m||ready.has(m)||!!props.get(m).currentProgram;
 function needs(o){const mats=Array.isArray(o.material)?o.material:[o.material];return mats.some(m=>!compiled(m));}
 function beforeRender(list,force){
  if(force||enabled.gate===false){pending.clear();return null;}
  const hidden=[];
  for(const o of list){const r=o.userData.__perf;if(!r||!r.vis)continue;if(pending.has(o)){hidden.push(o);continue;}
   if(!(o.isMesh||o.isPoints||o.isLine)||!o.material||known.get(o)===o.material)continue;if(!needs(o)){known.set(o,o.material);continue;}
   const t0=performance.now();pending.set(o,t0);hidden.push(o);stats.objects++;
   renderer.compileAsync(o,camera,scene).then(()=>{const mats=Array.isArray(o.material)?o.material:[o.material];for(const m of mats)if(m)ready.add(m);stats.maxWaitMs=Math.max(stats.maxWaitMs,performance.now()-t0);pending.delete(o);if(enabled.touch!==false)touchPrograms(renderer);}).catch(()=>pending.delete(o));}
  if(!hidden.length)return null;stats.gated++;
  const saved=hidden.map(o=>o.layers.mask);for(const o of hidden)o.layers.mask=HIDDEN_LAYER;return ()=>{for(let i=0;i<hidden.length;i++)hidden[i].layers.mask=saved[i];};
 }
 return {beforeRender,stats,enabled,pending};
}

// PERF2: a program's first use reads its link log, uniforms and attributes back from the GPU process (three.js
// onFirstUse). Those are synchronous round trips: the page waits until the GPU process has executed everything queued
// so far, which in a busy frame is most of a frame of rendering (the trace showed a 24–29 ms GetProgramiv wait inside
// shadow play's first frames for programs that compileAsync had linked at load but nothing had drawn yet). Reading
// them right after they are linked, outside the frame, moves that wait to loading or to an idle moment.
const touched=new WeakSet();
export function touchPrograms(renderer){
 let n=0;for(const p of renderer.info.programs){if(touched.has(p)||p.isReady?.()===false)continue;touched.add(p);p.getUniforms();p.getAttributes();n++;}return n;
}

// PERF2: shadow depth programs. compileAsync prepares each object's own material, but not the depth-material
// variant three.js picks for it in the shadow pass (MeshDepthMaterial with the caster's shadow side, map, alpha map,
// alpha test, displacement, and batching / instancing), so the first time such a caster enters the shadow map (the
// fox's runtime parts 8–12 s into every show did) its depth program is compiled and linked inside that frame. Here
// every distinct depth variant of the current casters, plus stand-ins of each kind (plain / instanced / batched, front
// / back / double sided, with and without a map) for casters that do not exist yet, gets a probe mesh with a
// MeshDepthMaterial configured exactly as WebGLShadowMap configures its own, and all of them are compiled in parallel
// (KHR_parallel_shader_compile) through compileAsync. three.js caches programs by their parameters, so the shadow pass
// later finds them ready. The probes are never drawn and stay referenced so their programs are not released.
const SHADOW_SIDE={[THREE.FrontSide]:THREE.BackSide,[THREE.BackSide]:THREE.FrontSide,[THREE.DoubleSide]:THREE.DoubleSide};
const keepProbes=[];
export function prepareShadowPrograms({renderer,scene,camera}){
 if(!renderer.shadowMap.enabled||renderer.shadowMap.type===THREE.VSMShadowMap)return Promise.resolve(0);
 const variants=new Map();
 const add=(kind,geometry,m)=>{const side=m.shadowSide!==null&&m.shadowSide!==undefined?m.shadowSide:SHADOW_SIDE[m.side];
  const attrs=Object.keys(geometry.attributes).sort().map(k=>k+geometry.attributes[k].itemSize).join(',');
  const key=[kind,side,m.map?m.map.channel+':'+m.map.matrixAutoUpdate:'-',m.alphaMap?1:0,m.alphaTest>0?1:0,m.displacementMap&&m.displacementScale!==0?1:0,m.alphaToCoverage?1:0,attrs,geometry.index?1:0].join('|');
  if(!variants.has(key))variants.set(key,{kind,geometry,m,side});};
 scene.traverse(o=>{if(!(o.isMesh)||!o.castShadow||o.isSkinnedMesh||(o.geometry.morphAttributes&&Object.keys(o.geometry.morphAttributes).length))return;
  const kind=o.isBatchedMesh?'batched':o.isInstancedMesh?'instanced':'mesh';for(const m of [].concat(o.material))if(m)add(kind,o.geometry,m);});
 // stand-ins for casters that do not exist yet
 const tri=new THREE.BufferGeometry();tri.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,.001,0,0,0,0,.001],3));tri.setAttribute('normal',new THREE.Float32BufferAttribute([0,1,0,0,1,0,0,1,0],3));tri.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,0,1],2));tri.setIndex([0,1,2]);
 const map=new THREE.Texture();
 for(const kind of ['mesh','instanced','batched'])for(const side of [THREE.FrontSide,THREE.BackSide,THREE.DoubleSide])for(const m of [new THREE.MeshStandardMaterial({side}),new THREE.MeshStandardMaterial({side,map})])add(kind,tri,m);
 const group=new THREE.Group();group.name='perf2-shadow-program-probes';group.visible=false;
 for(const v of variants.values()){
  const d=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});const m=v.m;
  d.side=v.side;d.map=m.map;d.alphaMap=m.alphaMap;d.alphaTest=m.alphaToCoverage===true?.5:m.alphaTest;d.displacementMap=m.displacementMap;d.displacementScale=m.displacementScale;d.displacementBias=m.displacementBias;
  d.clipShadows=m.clipShadows;d.clippingPlanes=m.clippingPlanes;d.clipIntersection=m.clipIntersection;
  let o;if(v.kind==='mesh')o=new THREE.Mesh(v.geometry,d);else if(v.kind==='instanced')o=new THREE.InstancedMesh(v.geometry,d,1);
  else{const g=new THREE.BufferGeometry();for(const [k,a] of Object.entries(v.geometry.attributes))g.setAttribute(k,new THREE.BufferAttribute(new a.array.constructor(a.itemSize*3),a.itemSize,a.normalized));if(v.geometry.index)g.setIndex([0,1,2]);o=new THREE.BatchedMesh(1,3,3,d);o.addInstance(o.addGeometry(g));}
  o.castShadow=true;group.add(o);}
 keepProbes.push(group);group.visible=true;
 // one probe per idle slot: building a program's source and issuing its compile costs a few ms of main thread each
 return idleEach(group.children.slice(),o=>renderer.compileAsync(o,camera,scene)).then(()=>variants.size);
}
// Runs task(item) for each item, one per idle period of the page (requestIdleCallback, or a short timeout where it is
// missing), and resolves when every returned promise has settled. Keeps one-off preparation out of the frames.
export function idleEach(items,task){
 const idle=globalThis.requestIdleCallback?f=>requestIdleCallback(f,{timeout:200}):f=>setTimeout(f,16);
 return new Promise(resolve=>{const pending=[];let i=0;const next=()=>{if(i>=items.length){Promise.allSettled(pending).then(()=>resolve());return;}pending.push(Promise.resolve().then(()=>task(items[i++])).catch(()=>{}));idle(next);};idle(next);});
}

// 6. Adaptive resolution (the "Smooth" preset). Watches the average frame interval over each second and lowers the
// internal render scale one small step when it is above 20 ms, raises it one step after three consecutive seconds
// below max(14 ms, 1.1 x the display's own refresh interval) — a 60 Hz display can never show less than 16.7 ms.
// Never below 0.6 of the preset's pixel ratio. Hysteresis: at least 1.5 s between changes, and a level that had to
// be left again within 30 s of being reached is not retried for 30 s (doubling up to 4 min; PERF2: was 5 s, which let
// a machine whose frames sit near 20 ms ping-pong between two levels every 10–20 s under 2x CPU throttling). A step that brings no
// gain (main-thread or externally limited frames) is undone. Only the WebGL buffer changes size; the canvas keeps
// its CSS size, so the DOM console stays sharp.
export const GOVERNOR_STEPS=[1,.9,.8,.7,.6];const RECENT_RAISE=30000;
export function createGovernor({apply,low=20,high=14,steps=GOVERNOR_STEPS,patience=1}){
 // start-up frames (first upload, warm caches) are not representative: no decision in the first 4.5 s.
 const stats={noGain:0};let on=true,i=0,acc=0,n=0,slow=0,started=false,lastChange=-1e9,lastRaise=-1e9,good=0,blockIndex=-1,blockUntil=0,backoff=30000,lastAvg=null,changes=0;const ring=[];
 // display refresh: the shortest intervals seen (p2 of the last ~4 s), clamped to 6–17 ms so a page that is slow
 // throughout does not mistake its own slowness for the display rate.
 let currentRefresh=16.7;
 function refresh(){if(ring.length<30)return 16.7;const s=[...ring].sort((a,b)=>a-b);return Math.min(17,Math.max(6,s[Math.floor(s.length*.02)]));}
 function set(k,now){i=k;lastChange=now;good=0;changes++;apply(steps[i]);}
 // A lower scale only helps when the GPU's pixel work is the limit. If a step down did not make frames at least 10%
 // faster (main-thread or other-program bound), go back up and do not try lowering again for a while.
 let trial=null,noGainUntil=0,noGainBackoff=30000;
 function sample(now,dtMs){
  if(!on)return;if(!started){started=true;lastChange=now+4500;}if(!(dtMs>0)||dtMs>500){acc=0;n=0;return;}
  ring.push(dtMs);if(ring.length>240)ring.shift();acc+=Math.min(dtMs,100);n++;if(acc<1000)return;
  const avg=acc/n;acc=0;n=0;lastAvg=avg;currentRefresh=refresh();if(now-lastChange<1500)return;
  // frame intervals snap to whole display refreshes, so one step may show no gain: probe up to two steps.
  if(trial){const t=trial;trial=null;if(avg>t.before*.9){if(t.depth<2&&i<steps.length-1){trial={...t,depth:t.depth+1};set(i+1,now);return;}set(t.from,now);noGainUntil=now+noGainBackoff;noGainBackoff=Math.min(noGainBackoff*2,300000);stats.noGain++;return;}noGainBackoff=30000;}
  // patience: so many 1-second averages in a row above `low` before a step down (PL5 plate mode: 2)
  slow=avg>low?slow+1:0;
  if(avg>low&&slow>=patience&&i<steps.length-1&&now>=noGainUntil){slow=0;if(now-lastRaise<RECENT_RAISE){blockIndex=i;blockUntil=now+backoff;backoff=Math.min(backoff*2,240000);}trial={from:i,before:avg,depth:1};set(i+1,now);return;}
  const raiseAt=Math.max(high,currentRefresh*1.1);
  if(avg<raiseAt&&i>0){good++;if(good>=3&&!(i-1<=blockIndex&&now<blockUntil)){set(i-1,now);lastRaise=now;}}else good=0;
 }
 return {sample,state:()=>({on,scale:steps[i],index:i,avgMs:lastAvg&&+lastAvg.toFixed(2),refreshMs:+currentRefresh.toFixed(2),changes,noGain:stats.noGain}),
  enable(v){on=!!v;if(!on&&i!==0){i=0;apply(steps[0]);}acc=0;n=0;good=0;},
  force(scale){on=false;i=Math.max(0,steps.indexOf(scale));apply(scale);}};
}
