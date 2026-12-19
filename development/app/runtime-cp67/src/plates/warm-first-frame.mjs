// PERF (opening film): the first live frames are drawn behind the playing film. Every shader program they need that was
// not compiled at load (the plate passes, the box (BG) pass, the live-field and lamp quads, bloom, the final pass, the
// shadow depth variants, the hand-over fade's transparent clones ...) used to be compiled and linked INSIDE that frame.
// Linking makes the GPU process wait (Program::MainLinkLoadEvent::wait), and while it waits it cannot put the film's
// next video frames on screen: on a first visit (cold shader caches) the first live frame took 2.8-3.3 s and the film
// froze for most of it, then the next frames linked a few more.
//
// warmFirstFrame() runs the page's own frame drawing `passes` times with every draw call recorded instead of drawn
// (renderer.renderBufferDirect is the one place three.js draws), then compiles exactly what was recorded, for the
// same scene (lights, shadows), camera and render target, through KHR_parallel_shader_compile, and resolves once every
// program is linked. Nothing is drawn and no picture changes: the loop's real first frame simply finds its programs
// ready. Two frame-cached plate helpers would otherwise believe the recorded pass had drawn: the live field rebuilds
// when its light arrays change, and the lamp maps redraw when a lamp changes; both are given that change (and the
// real values back) so the first real frame draws them exactly as before.
// Linked is not yet drawable: the GPU process builds each program's pipeline state (and uploads each texture) at its
// first draw, again blocking the film for ~10-30 ms per program; all of them in the first frame cost the film about a
// second. So the frame is then drawn a few more times, unseen under the film's opaque cover, each time letting only
// `perFrame` draws with a program/target pair not drawn before through (the rest are skipped), until a frame needs
// nothing new. Every target these frames touch is redrawn by the real first frame (the cached field and lamp maps are
// redrawn as above), so nothing of them is ever shown.
import {touchPrograms} from '../render-perf.mjs';

export async function warmFirstFrame({renderer,draw,plates=null,passes=3,timeout=20000,perFrame=3,spreadMs=8000,covered=()=>false}){
 const t0=performance.now(),stats={records:0,compiled:0,programs:0,ms:0,timedOut:false,spreadFrames:0,firstDraws:0,spreadMs:0};
 const records=[],stack=[];
 const rbd=renderer.renderBufferDirect,rnd=renderer.render;
 // the shadow pass draws with scene = null: its programs belong to the scene being rendered
 renderer.render=function(scene,camera){stack.push(scene);try{return rnd.call(this,scene,camera);}finally{stack.pop();}};
 renderer.renderBufferDirect=function(camera,scene,geometry,material,object){records.push({camera,scene:scene||stack[stack.length-1],material,object,target:renderer.getRenderTarget()});};
 // the live field: let the recorded pass see stand-in light arrays, so the real first frame sees the real ones change
 const live=plates?.field?plates.live:null,keys=['plLA','plLB','plLC','plSDepth'];
 const unseen=fn=>{const saved=live?keys.map(k=>live[k].value):null;if(live)for(const k of keys)live[k].value=live.plBlankArray.value;try{return fn();}finally{if(live)keys.forEach((k,i)=>{live[k].value=saved[i];});}};
 try{unseen(()=>{for(let i=0;i<passes;i++)draw(i);});}
 finally{renderer.renderBufferDirect=rbd;renderer.render=rnd;}
 // compile each recorded (material, scene, camera, target kind) once, with the target it is drawn into bound
 stats.records=records.length;
 const seen=new Set(),prevTarget=renderer.getRenderTarget();
 try{
  for(const r of records){
   if(!r.material||!r.object||!r.scene||!r.camera)continue;
   const key=r.material.uuid+'|'+r.scene.uuid+'|'+(r.target?'t':'s')+'|'+r.camera.type+'|'+r.object.type;if(seen.has(key))continue;seen.add(key);
   const own=r.object.material;r.object.material=r.material;
   try{renderer.setRenderTarget(r.target);renderer.compile(r.object,r.camera,r.scene);stats.compiled++;}catch{}finally{r.object.material=own;}
  }
 }finally{renderer.setRenderTarget(prevTarget);}
 // wait (without blocking) until every program the renderer holds has linked; programs started in the background at
 // load (shadow depth variants, part batches) are waited for too, since the first frames draw with them
 await new Promise(resolve=>{
  const check=()=>{
   const all=renderer.info.programs;let ready=true;for(const p of all)if(p.isReady&&!p.isReady()){ready=false;break;}
   if(ready){resolve();return;}
   if(performance.now()-t0>timeout){stats.timedOut=true;resolve();return;}
   setTimeout(check,24);
  };check();
 });
 // read each program's uniforms back now, outside any frame (otherwise the first frame does it)
 stats.programs=renderer.info.programs.length;touchPrograms(renderer);
 // first draws, a few per frame, only while the film covers the canvas (these frames are incomplete) and the page is shown
 const props=renderer.properties,gl=renderer.getContext(),drawn=new Set(),s0=performance.now();
 const key=(material,target)=>{const p=props.get(material)?.currentProgram;return (p?p.id:material.uuid)+'|'+(target?target.texture?.uuid??'t':'screen');};
 while(covered()&&!document.hidden&&performance.now()-s0<spreadMs){
  await new Promise(r=>requestAnimationFrame(r));if(!covered())break;
  let fresh=0,skipped=0;
  renderer.renderBufferDirect=function(camera,scene,geometry,material,object,group){
   const k=key(material,renderer.getRenderTarget());
   if(drawn.has(k))return rbd.call(this,camera,scene,geometry,material,object,group);
   if(fresh>=perFrame){skipped++;return;}drawn.add(k);fresh++;stats.firstDraws++;
   // each first draw in its own command-buffer flush: the GPU process then builds one pipeline per task and can put a
   // video frame on screen between them, instead of building several in one long task
   gl.flush();const r=rbd.call(this,camera,scene,geometry,material,object,group);gl.flush();return r;};
  try{unseen(()=>draw(passes+stats.spreadFrames));}finally{renderer.renderBufferDirect=rbd;}
  stats.spreadFrames++;
  if(!skipped&&!fresh)break;
 }
 stats.spreadMs=Math.round(performance.now()-s0);
 // the lamp maps: mark them for redrawing (one lamp nudged and set straight back)
 const lamp=plates?.lamps?.items?.[0];if(lamp){const f=lamp.f;plates.lamps.setMany(x=>x===lamp?f+1:null);plates.lamps.setMany(x=>x===lamp?f:null);}
 stats.ms=Math.round(performance.now()-t0);
 return stats;
}
