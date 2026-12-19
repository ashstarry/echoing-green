import {protectedNow} from './ensemble.mjs';
import {stableUnit} from './cadence.mjs';

const clampYaw=x=>Math.max(-.65,Math.min(.65,Math.atan2(Math.sin(x),Math.cos(x))));
export function prepareStep(s,a,goal,waypoint,dt,scheduled){
 if(protectedNow(s,a.id))return false;
 if(a.motionGoal!==goal){
  a.motionGoal=goal;a.lookAtTime=Math.max(s.time,scheduled??s.time);a.initialYaw=a.yaw;a.firstStepAt=null;
  a.waypointYaw=Math.atan2(waypoint[1]-a.p[1],waypoint[0]-a.p[0])+Math.PI/2;
 }
 const age=s.time-a.lookAtTime;
 if(scheduled==null||age>=.25-1e-8)return false;
 if(age>=.12)a.yaw+=Math.max(-3*dt,Math.min(3*dt,clampYaw(a.waypointYaw-a.yaw)));
 a.speed=0;a.actualSpeed=0;a.gaitWeight=0;
 return true;
}
export function advanceMotion(s,spaces){
 const starts=[],arrivals=[];
 for(const [id,r] of Object.entries(s.residents)){
  r.restPosition??=spaces?.residents?.[id]?.position;
 }

 for(const a of s.actors){
  const e=s.sceneEvent;
  const standing=e&&['gather','active','closing'].includes(e.phase)&&e.slots?.[a.id]===a.node&&!a.path.length&&a.mode==='idle'&&(!s.eventGuests?.[a.id]?.active||s.eventGuests[a.id].phase==='hold');
  if(!standing)a.heldPose=null;
  else if(a.heldPose!==e.id&&!arrivals.some(p=>Math.hypot(p[0]-a.p[0],p[1]-a.p[1])<=2)){
   a.heldPose=e.id;arrivals.push(a.p);
  }
  const trying=a.actualSpeed>.018&&!(s.time-a.lookAtTime<.25-1e-8);
  const clash=trying&&!a.wasMoving&&starts.some(p=>Math.hypot(a.p[0]-p[0],a.p[1]-p[1])<=2);
  a.holdStep=clash;const moving=trying&&!clash;
  if(moving&&!a.wasMoving)starts.push(a.p);
  if(moving&&a.firstStepAt===null&&s.time-a.lookAtTime>=.25-1e-8)a.firstStepAt=s.time;
  if(!moving&&a.wasMoving)a.stoppedAt=s.time;
  a.wasMoving=moving;
  if(!a.path.length&&!moving&&s.time-a.lookAtTime>.45)a.motionGoal=null;
  if(!moving||protectedNow(s,a.id)){delete a.glance;continue;}
  const close=s.actors.find(b=>a!==b&&b.actualSpeed>.018&&Math.hypot(b.p[0]-a.p[0],b.p[1]-a.p[1])<1.2);
  if(!close)delete a.glance;
  else if(close.id!==a.glance?.id)a.glance={id:close.id,at:s.time};
 }
}
export function motionPose(s,id,spaces){
 if(protectedNow(s,id))return null;
 const a=s.actors.find(a=>a.id===id),g=s.eventGuests?.[id],r=s.residentActions[id];
 const seated=!g?.active&&(spaces?.residents?.[id]?.seated||s.diners?.[id]||id==='resident.cyclist'||s.eventGuests?.[id]?.stand===0&&s.eventGuests[id].seated);
 const p=g?.active?g.p:a?.p||spaces?.residents?.[id]?.position;
 if(!p||seated)return null;
 const phase=stableUnit(id),age=s.time-(a?.lookAtTime??-Infinity);
 const pre=age>=0&&age<.25-1e-8,walking=!pre&&!a?.holdStep&&(a?.actualSpeed||0)>.018;
 const idle=!walking&&!pre&&!r?.action&&!a?.interactionLock&&!s.localWalkers?.[id]?.clip;
 const period=4+5*phase,cycle=Math.floor(s.time/period+phase);
 let gaze=idle?.32*(stableUnit(id,cycle)*2-1):0;
 const lead=s.cueSheet?.id===s.sceneEvent?.id&&s.cueSheet?.cast.find(c=>c.role==='lead'&&s.actors.some(b=>b.id===c.id&&b.actualSpeed>.018&&Math.hypot(p[0]-b.p[0],p[1]-b.p[1])<2));
 const other=s.actors.find(b=>b.id===(lead?.id||(s.time-a?.glance?.at<1?a.glance.id:null)));
 if(other)gaze=clampYaw(Math.atan2(other.p[1]-p[1],other.p[0]-p[0])+Math.PI/2-(a?.yaw||0));
 if(pre)gaze=clampYaw(a.waypointYaw-a.yaw);
 const settle=s.time-(a?.stoppedAt??-Infinity);
 const bodyYaw=pre&&Number.isFinite(a.initialYaw)?a.initialYaw+clampYaw(a.yaw-a.initialYaw)*Math.max(0,(age-.12)/.13):a?.yaw;
 return {pre,holdStep:a?.holdStep||false,walking,idle,bodyYaw,headAt:a?.lookAtTime??null,stepAt:a?.firstStepAt??null,gaze,
  weightShift:idle?.015*Math.sin(2*Math.PI*(s.time/(3+2*phase)+phase)):0,
  dip:pre&&age>=.13?-.03*Math.sin(Math.PI*(age-.13)/.12):0,
  sway:settle<.4?.045*Math.exp(-9*settle)*Math.sin(16*settle):0,
  armSwing:walking?.16*Math.min(1.45,a.actualSpeed)*Math.sin(a.walked*10):0};
}
