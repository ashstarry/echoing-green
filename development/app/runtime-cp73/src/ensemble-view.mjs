import {replyPose} from './reply-actions.mjs';
import {playReply} from './reply-poses.mjs';
import {passingPose} from './street-manners.mjs';
import * as THREE from 'three';
import {motionPose} from './living-motion.mjs';
import {ensemblePose} from './ensemble.mjs';

// Restore the underlying animation before sampling the next frame. This keeps
// additive gestures independent of frame rate and leaves authored roots alone.
export function createEnsembleView(parts,entities,activities){
 const offset=new THREE.Quaternion(),angles=new THREE.Euler();
 const fans=[];
 const saved=new Map(),up=new THREE.Vector3(0,1,0);
 function remember(o){
  if(!saved.has(o))saved.set(o,{p:o.position.clone(),q:o.quaternion.clone(),m:o.matrix.clone()});
 }
 function restore(){
  for(const [o,base] of saved){o.position.copy(base.p);o.quaternion.copy(base.q);o.matrix.copy(base.m);o.matrixWorldNeedsUpdate=true;}
  saved.clear();
 }
 function frame(s){
  fans.length=0;
  for(const id of Object.keys(s.residents)){
   const a=s.actors.find(x=>x.id===id);
   const reply=replyPose(s,a,id);
   const existing=ensemblePose(s,id,activities.spaces);
   const waiting=s.inputSession?.phase==='running'&&s.inputSession?.echo?.roles.some(item=>item.id===id);
   const pose=waiting&&existing?.mood!=='bow'?null:existing;
   const m=motionPose(s,id,activities.spaces);
   if(m&&parts.has(id+'/anim_arm_left')){
    // Rigid CP rigs keep the torso, head and arms as siblings of the legs.
    if(!parts.has(id+'/anim_torso')&&(m.dip||m.weightShift||m.sway||m.lean)){
     const shift=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(m.lean||0,m.twist||0,m.sway,'YXZ'));shift.setPosition(m.weightShift,m.dip,0);
     for(const o of entities.get(id)?.children||[]){
      // CP72b: the loader strips '/' from node names, so the coat is found by its batch key (it used to stay still while
      // the shoulders and head swayed around it).
      if(!(o.name.endsWith('/body')||o.userData?.batch_key===`entity/${id}/body`)&&!['head','arm_left','arm_right'].some(k=>parts.get(id+'/anim_'+k)===o))continue;
      remember(o);
      // CP71: the head rides on the neck but stays level and keeps facing the way they walk; it takes the body's
      // movement, not its tilt and twist.
      // CP72b: and not its sideways sway either: the head keeps a steady line and only bobs softly with the step.
      if(o.matrixAutoUpdate&&parts.get(id+'/anim_head')===o)o.position.y+=(m.dip||0)*.8;
      else if(o.matrixAutoUpdate)o.applyMatrix4(shift);else{o.matrix.premultiply(shift);o.matrixWorldNeedsUpdate=true;}
     }
    }
    const stacked=parts.has(id+'/anim_torso');
    const headJoint=stacked&&parts.get(id+'/anim_head'),hy=headJoint?headJoint.position.y:0;
    // CP72b: on a figure whose head sits on the torso, cancel the torso's sideways shift and roll at the head.
    for(const [name,x,y,z,dx,dy] of [['head',stacked?-(m.lean||0)*.45:0,stacked?m.gaze-(m.twist||0):m.gaze,stacked?-m.sway*(m.walking?1:0):0,stacked&&m.walking?-(m.weightShift||0)+hy*(m.sway||0):0,0],['torso',m.lean||0,m.twist||0,m.sway,m.weightShift,m.dip],['arm_left',m.armSwing,0,0,0,0],['arm_right',-m.armSwing,0,0,0,0]]){
     const joint=parts.get(id+'/anim_'+name);
     if(!joint||!(x||y||z||dx||dy))continue;
     remember(joint);offset.setFromEuler(angles.set(x,y,z));
     if(joint.matrixAutoUpdate){joint.quaternion.multiply(offset);joint.position.x+=dx;joint.position.y+=dy;}
     else{const matrix=new THREE.Matrix4().makeRotationFromQuaternion(offset);matrix.setPosition(dx,dy,0);joint.matrix.multiply(matrix);joint.matrixWorldNeedsUpdate=true;}
    }
   }
   let w=1;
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
   const pass=m&&passingPose(s,a);
   if(pass&&!s.localWalkers?.[id]?.clip&&!s.residentActions[id]?.requested){
    // CP72: passing someone no longer turns or nods the head (it read as the neck swinging while walking).
    // CP72b: a small shoulder turn (it was up to 18°), and the head stays facing the way they walk.
    bend('torso',.012*pass.weight,pass.shoulder,-pass.shoulder*.08);if(parts.has(id+'/anim_torso'))bend('head',0,-pass.shoulder,pass.shoulder*.08);
   }
   if(reply&&existing?.mood!=='bow'){
    w=reply.weight*(reply.walking?.79:1)*(pass?.weight>.5?.73:1);
    // CP72: answering while walking keeps the head facing forward (it may still tip up or down).
    playReply(reply,reply.walking||(a?.actualSpeed||0)>.18?(key,x,y,z)=>key==='head'?bend(key,x,0,0):bend(key,x,y,z):bend,arm);
    if(['fan','signalTrain'].includes(reply.action)&&parts.has(id+'/anim_elbow_right')){
     fans.push({id,side:reply.side?'left':'right',open:reply.weight,flag:reply.action==='signalTrain'});
    }
    continue;
   }
   if(!pose)continue;
   const {mood,t,duration,turn,body,child}=pose;
   w=Math.min(1,(t+.025)/.14,(duration-t)/.2);
   const sky=['rain','snow','festival'].includes(mood);
   const quiet=mood==='quiet',lantern=['lantern','homecoming'].includes(mood);
   const nod=quiet?.23*Math.sin(t/duration*Math.PI*2):mood==='greeting'&&child?-.3*Math.sin(Math.PI*Math.min(1,t/.6)):0;
   const seated=activities.seatedRigs?.[id]&&!s.eventGuests?.[id]?.active;
   const torsoYaw=body&&!seated?turn*.55:0;
   const hasTorso=parts.has(id+'/anim_torso');
   const bowing=mood==='bow'?Math.sin(Math.PI*Math.min(1,t/duration))*(pose.walking?.45:1):0;
   bend('torso',quiet?.1*Math.sin(t/duration*Math.PI):bowing*.5,torsoYaw);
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
   bend('head',mood==='shadow'?-.25:mood==='sea'?-.3:sky?-.45:mood==='bow'?bowing*(hasTorso?.3:.55):nod,turn-(hasTorso?torsoYaw:pivot)+(lantern?.12*Math.sin(t*2):0));
   if(['listening','watch','quiet','shadow','sea'].includes(mood)||mood==='bow'&&!child)continue;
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
 return {restore,frame,fans};
}
