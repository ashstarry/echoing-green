import {measureWalk} from './street-manners.mjs';
import {protectedNow} from './ensemble.mjs';
import {stableUnit} from './cadence.mjs';
import {walkPose} from './gait.mjs';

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
// Accumulate only the distance since the last simulation tick. Dividing lifetime
// distance by today's speed would jump to a different foot on every slowdown.
export function advanceStride(a,dt){
 const travelled = Number.isFinite(a.walked) ? a.walked : 0;
 const stride = Number.isFinite(a.stepStride) ? a.stepStride : 1;
 const last = Number.isFinite(a.stepAnchor) ? a.stepAnchor : travelled;
 if(!Number.isFinite(a.stepDistance) || travelled < last){
  // Begin with the planted shoe under the hips. Stagger which foot leads
  // so neighbors leaving a queue together don't march in unison.
  const lead=stableUnit(a.id||'walker','foot')<.5?.25:.75;
  a.stepDistance=travelled+lead*.56*(a.scale||1);
 }
 const delta = Math.max(0,travelled-last);
 // CP72b: a longer, slower step (adults stepped ~150 times a minute; a relaxed walk is nearer 110-130).
 const pace = Math.max(.80,Math.min(1.08,.80+.48*(a.actualSpeed || 0)/Math.max(.01,a.scale||1)));
 a.stepStride = stride + (pace-stride)*(1-Math.exp(-dt*9));
 a.stepDistance += delta / ((stride+a.stepStride)*.5);
 a.stepAnchor = travelled;
}

export function advanceMotion(s,spaces,dt=.05){
 const starts=[],arrivals=[];
 for(const [id,r] of Object.entries(s.residents)){
  r.restPosition??=spaces?.residents?.[id]?.position;
 }

 for(const a of s.actors){
  measureWalk(a,dt);advanceStride(a,dt);
  a.easedSpeed=(a.easedSpeed??0)+((a.actualSpeed||0)-(a.easedSpeed??0))*(1-Math.exp(-dt*3.2));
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
  // CP72b: a glance plays out in full (about 1.8 s, eased in and out) and the next one waits a while, so heads never flick.
  if(a.glance&&s.time-a.glance.at<7)continue;
  if(!moving||protectedNow(s,a.id)){delete a.glance;continue;}
  const close=s.actors.find(b=>a!==b&&b.actualSpeed>.018&&Math.hypot(b.p[0]-a.p[0],b.p[1]-a.p[1])<1.2);
  if(!close)delete a.glance;
  else a.glance={id:close.id,at:s.time,bearing:Math.atan2(close.p[1]-a.p[1],close.p[0]-a.p[0])};
 }
}
export function motionPose(s,id,spaces){
 if(protectedNow(s,id))return null;
 const a=s.actors.find(a=>a.id===id),g=s.eventGuests?.[id],r=s.residentActions[id];
 const seated=!g?.active&&(spaces?.residents?.[id]?.seated||s.diners?.[id]||id==='resident.cyclist'||s.eventGuests?.[id]?.stand===0&&s.eventGuests[id].seated);
 const p=g?.active?g.p:a?.p||spaces?.residents?.[id]?.position;
 if(!p||seated)return null;
 const phase=stableUnit(id),age=s.time-(a?.lookAtTime??-Infinity);
 // CP72: the look-before-turning belongs to someone standing. A change of plan in mid-stride used to flick the head
 // aside and drop the walking pose for a quarter of a second.
 const pre=age>=0&&age<.25-1e-8&&!((a?.actualSpeed||0)>.018),walking=!pre&&!a?.holdStep&&(a?.actualSpeed||0)>.018;
 // CP72: someone walking to or from an event is not idling either (their head used to wander up to 17° as they went).
 const idle=!walking&&!pre&&!r?.action&&!a?.interactionLock&&!s.localWalkers?.[id]?.clip&&!(g?.active&&(g.gaitWeight||0)>.05);
 const period=4+5*phase,cycle=Math.floor(s.time/period+phase);
 const fraction=s.time/period+phase-cycle;
 const ease=Math.min(1,fraction*period/.68);
 const idleGaze=stableUnit(id,cycle-1)+(stableUnit(id,cycle)-stableUnit(id,cycle-1))*ease*ease*(3-2*ease);
 let gaze=idle?.29*(idleGaze*2-1):0;
 const lead=s.cueSheet?.id===s.sceneEvent?.id&&s.cueSheet?.cast.find(c=>c.role==='lead'&&s.actors.some(b=>b.id===c.id&&b.actualSpeed>.018&&Math.hypot(p[0]-b.p[0],p[1]-b.p[1])<2));
 const other=s.actors.find(b=>b.id===(lead?.id||(s.time-a?.glance?.at<1?a.glance.id:null)));
 if(other&&!walking)gaze=clampYaw(Math.atan2(other.p[1]-p[1],other.p[0]-p[0])+Math.PI/2-(a?.yaw||0));
 // CP72b: while walking, a passer-by ahead may get one calm look: the head eases toward them and back over ~1.8 s.
 // The look's direction is fixed when it starts (it no longer chases a moving target) and is at most ~14°.
 const gl=walking&&!lead&&a?.glance&&Number.isFinite(a.glance.bearing)&&s.time-a.glance.at<1.6?a.glance:null;
 if(gl){const rel=Math.atan2(Math.sin(gl.bearing+Math.PI/2-a.yaw),Math.cos(gl.bearing+Math.PI/2-a.yaw));
  if(Math.abs(rel)<1.4){const t=s.time-gl.at,sm=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};gaze=Math.max(-.24,Math.min(.24,rel*.5))*sm(t/.45)*(1-sm((t-.95)/.65));}}
 if(pre)gaze=clampYaw(a.waypointYaw-a.yaw)*Math.sin(Math.PI*age/.25);
 const stepPhase=(a?.stepDistance??a?.walked??0)*2*Math.PI/(.56*(a?.scale||1));
 const strideWeight=Math.min(1,a?.gaitWeight||0);
 const settle=s.time-(a?.stoppedAt??-Infinity);
 // Steering already limits angular speed. Delaying that yaw again during
 // anticipation made the whole body catch up in one frame at the threshold.
 const bodyYaw=a?.yaw;
 const gait=walking?walkPose(a,stepPhase,strideWeight):null;
 if(gait&&!other)gaze=clampYaw(gaze+gait.head);
 return {pre,holdStep:a?.holdStep||false,walking,idle,bodyYaw,headAt:a?.lookAtTime??null,stepAt:a?.firstStepAt??null,gaze,
  weightShift:idle?.014*Math.sin(2*Math.PI*(s.time/(3+2*phase)+phase)):gait?gait.shift:0,
  twist:gait?.twist||0,lean:gait?.lean||0,
  dip:pre?-.006*Math.sin(Math.PI*Math.min(1,age/.25)):gait?gait.bob:0,
  sway:gait?gait.roll:settle<.4?.012*Math.exp(-10*settle)*Math.sin(12*settle):0,
  armSwing:0};
}
