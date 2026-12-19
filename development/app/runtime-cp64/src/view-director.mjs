import * as THREE from 'three';
export function focusPlaneOffset(camera,zoom){return (camera.top+camera.bottom)/2+(camera.top-camera.bottom)/zoom*.06;}
export function createViewDirector({camera,controls,entities,sourceCamera,sourceTarget,now=()=>performance.now(),viewport=()=>({width:innerWidth,height:innerHeight})}){
 let motion=null,follow=null,lastInteraction=-Infinity,focusOffset=new THREE.Vector3();const anchors=new Map();
 // VF5b: a show may glide the whole view sideways (same angle, same zoom; the frustum the page framing sets is never
 // touched). `stage` is that offset in world units; "home" (the overview) is the source target plus it. The offset is
 // applied as a delta, so it composes with whatever the visitor has panned; it is not applied while following a
 // close-up (the follow would fight it), but home moves either way, so "back to the whole town" lands in the glided view.
 const stage=new THREE.Vector3(),home=()=>sourceTarget.clone().add(stage);
 controls.addEventListener('start',()=>{lastInteraction=now();motion=null;follow=null;});
 function fit(){const {width:vw,height:vh}=viewport();const aspect=vw/vh,stageAspect=vw/Math.max(1,vh-(globalThis.koyoiUI?.ledgeHeight?.()||0)),width=29.4*Math.max(1,stageAspect/1.80);camera.left=-width/2;camera.right=width/2;camera.top=width/stageAspect*.55;camera.bottom=camera.top-width/aspect;camera.updateProjectionMatrix();}
 function point(id,recalculate=false){const o=entities.get(id);if(!o)return null;o.updateWorldMatrix(true,true);if(recalculate||!anchors.has(id)){const box=new THREE.Box3().setFromObject(o),center=box.isEmpty()?o.getWorldPosition(new THREE.Vector3()):box.getCenter(new THREE.Vector3());anchors.set(id,o.worldToLocal(center));}const p=o.localToWorld(anchors.get(id).clone());if(id==='weather.cp02_paper_cloud')p.y-=2.3;return p.sub(focusOffset);}
 function focus(id){const toZoom=viewport().width<650?7:2.5;focusOffset.set(0,1,0).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())).multiplyScalar(focusPlaneOffset(camera,toZoom));const target=point(id,true);if(!target)return false;motion={started:now(),from:controls.target.clone(),to:target,zoom:camera.zoom,toZoom,id};follow=id;return true;}
 function overview(){motion={started:now(),from:controls.target.clone(),to:home(),zoom:camera.zoom,toZoom:1,id:null};follow=null;}
 function setStage(v){
  const delta=new THREE.Vector3().copy(v).sub(stage);if(delta.lengthSq()<1e-12)return;stage.copy(v);
  if(motion&&!motion.id){motion.to.add(delta);motion.from.add(delta);}
  if(!follow&&!(motion&&motion.id)){camera.position.add(delta);controls.target.add(delta);}
 }
 function frame(){if(motion){const u=Math.min(1,(now()-motion.started)/(motion.ms||1050)),e=motion.ease?motion.ease(u):u*u*(3-2*u),target=motion.from.clone().lerp(motion.to,e),delta=target.clone().sub(controls.target);camera.position.add(delta);controls.target.copy(target);camera.zoom=motion.zoom+(motion.toZoom-motion.zoom)*e;camera.updateProjectionMatrix();if(u===1)motion=null;}else if(follow){const target=point(follow);if(target){const delta=target.sub(controls.target).multiplyScalar(.055);camera.position.add(delta);controls.target.add(delta);}}}
 // VF7: an arbitrary framing (same angle): move the view so `target` is the orbit target at `zoom`, at once, or glide
 // home from wherever the view is over `ms` with an ease (used by the zoomed-out music-box opening, not wired to UI).
 function jump(target,zoom){motion=null;follow=null;const delta=new THREE.Vector3().copy(target).sub(controls.target);camera.position.add(delta);controls.target.copy(target);camera.zoom=zoom;camera.updateProjectionMatrix();}
 function glideHome(ms=2600,ease=null){motion={started:now(),from:controls.target.clone(),to:home(),zoom:camera.zoom,toZoom:1,id:null,ms,ease};follow=null;}
 fit();return{fit,focus,overview,frame,setStage,jump,glideHome,stage:()=>stage.clone(),state:()=>({follow,transitioning:!!motion,returning:!!motion&&!motion.id,away:!!follow||Math.abs(camera.zoom-1)>.025||controls.target.distanceToSquared(home())>.01,lastInteraction}),resetImmediate(){motion=null;follow=null;camera.position.copy(sourceCamera.position).add(stage);camera.quaternion.copy(sourceCamera.quaternion);controls.target.copy(home());camera.zoom=1;fit();controls.update();}};
}
