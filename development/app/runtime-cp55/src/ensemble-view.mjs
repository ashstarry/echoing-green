import * as THREE from 'three';
import {ensemblePose} from './ensemble.mjs';

// Restore the underlying animation before sampling the next frame. This keeps
// additive gestures independent of frame rate and leaves authored roots alone.
export function createEnsembleView(parts,entities,activities){
 const offset=new THREE.Quaternion(),angles=new THREE.Euler();
 const saved=new Map(),up=new THREE.Vector3(0,1,0);
 function remember(o){
  if(!saved.has(o))saved.set(o,{p:o.position.clone(),q:o.quaternion.clone(),m:o.matrix.clone()});
 }
 function restore(){
  for(const [o,base] of saved){o.position.copy(base.p);o.quaternion.copy(base.q);o.matrix.copy(base.m);o.matrixWorldNeedsUpdate=true;}
  saved.clear();
 }
 function frame(s){
  for(const id of Object.keys(s.residents)){
   const pose=ensemblePose(s,id,activities.spaces);
   if(!pose)continue;
   const {mood,t,duration,turn,body,child}=pose;
   const w=Math.min(1,(t+.025)/.14,(duration-t)/.2);
   function bend(key,x=0,y=0,z=0){
    const joint=parts.get(id+'/anim_'+key);
    if(!joint)return;
    remember(joint);
    offset.setFromEuler(angles.set(x*w,y*w,z*w));
    if(joint.matrixAutoUpdate)joint.quaternion.multiply(offset);
    else {joint.matrix.multiply(new THREE.Matrix4().makeRotationFromQuaternion(offset));joint.matrixWorldNeedsUpdate=true;}
   }
   function arm(side,pitch,spread,elbow){
    bend('arm_'+side,pitch,0,spread);
    bend('elbow_'+side,elbow);
   }
   const sky=['rain','snow','festival'].includes(mood);
   const quiet=mood==='quiet',lantern=['lantern','homecoming'].includes(mood);
   const nod=quiet?.23*Math.sin(t/duration*Math.PI*2):mood==='greeting'&&child?-.3*Math.sin(Math.PI*Math.min(1,t/.6)):0;
   const seated=activities.seatedRigs?.[id]&&!s.eventGuests?.[id]?.active;
   const torsoYaw=body&&!seated?turn*.55:0;
   const hasTorso=parts.has(id+'/anim_torso');
   bend('torso',quiet?.1*Math.sin(t/duration*Math.PI):0,torsoYaw);
   const hop=child&&mood==='greeting'&&t<.6?.13*Math.sin(Math.PI*t/.6):0;
   const pivot=!hasTorso&&(!s.actors.find(a=>a.id===id)?.actualSpeed)&&!seated?torsoYaw:0;
   if(pivot||hop){
    // The original rigid rigs have sibling body and limb meshes. Apply the
    // same local visual pivot to those siblings without changing the entity.
    const shift=new THREE.Matrix4().makeRotationY(pivot*w);shift.setPosition(0,hop,0);
    for(const o of entities.get(id)?.children||[]){
     remember(o);
     if(o.matrixAutoUpdate){o.position.applyMatrix4(shift);o.quaternion.premultiply(offset.setFromAxisAngle(up,pivot*w));}
     else{o.matrix.premultiply(shift);o.matrixWorldNeedsUpdate=true;}
    }
   }
   bend('head',sky?-.45:nod,turn-(hasTorso?torsoYaw:pivot)+(lantern?.12*Math.sin(t*2):0));
   if(['listening','watch','quiet'].includes(mood))continue;
   if(mood==='festival'||['music','reunion','prepare'].includes(mood)){
    const clap=.18*Math.sin(4*Math.PI*t/duration);
    for(const [side,sign] of [['left',1],['right',-1]])arm(side,-.68,sign*(.46+clap),-.95);
   }else if(lantern||['market','supper'].includes(mood)){
    const rub=lantern?0:.08*Math.sin(t*10);
    arm('left',-.25,.18+rub,-1.05);arm('right',-.25,-.18-rub,-1.05);
   }else if(mood==='rain')arm('right',-.44,-.28,-1.35);
   else if(mood==='snow')arm('left',-.5,.25,-.68);
   else if(mood==='spring')arm('right',-.88,-.24,-.24);
   else arm('right',-.28,-.64,-(.58+.18*Math.sin(t*6)));
  }
 }
 return {restore,frame};
}
