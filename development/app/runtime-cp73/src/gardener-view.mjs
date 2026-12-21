import * as THREE from 'three';
import {makeArmSolver} from './arm-ik.mjs';
import {stableUnit} from './cadence.mjs';
import {protectedNow} from './ensemble.mjs';

// The gardener at his post: a whole-body tending routine drawn on top of the
// simulation's small actions (water_plants / inspect_leaf / greet and the gaps
// between them). Nothing here changes the simulation or the save.
//
// - Feet are planted in the world; the pelvis moves over them and he really
//   steps when he turns or reaches (two-bone legs solved to the planted feet).
// - The can hangs from his hand by its handle, and water only leaves the spout
//   while the can is tipped; drops end on the leaves below the spout.
// - He owns the body only while he is free at his post. Travelling to an
//   event, holding the rain umbrella or any locked interaction releases it.

const ID='resident.gardener',CAN='watering_can.garden_can';
const POST=[5.0058,-3.916];                         // his post, world x/z
const PLANTS=['plant.cp07_garden_cluster_069','plant.garden_planter_02'];
// Places on the bed the spout can reach from the post (world x, z).
const SPOT={A:[4.80,-3.46],B:[4.64,-3.42],C:[4.51,-3.40],D:[4.72,-3.31]};
const WATER=[
 {from:'A',to:'B',face:44,step:.07,lean:.27},
 {from:'B',to:'C',face:54,step:.13,lean:.17},
 {from:'D',to:'A',face:40,step:.09,lean:.26},
 {from:'C',to:'D',face:50,step:.13,lean:.18},
];
const LEAF_TALL=[4.795,1.15,-3.555],LEAF_LOW=[4.815,.93,-3.625];
const HAND={left:new THREE.Vector3(.02,-.19,.088),right:new THREE.Vector3(-.02,-.19,.088)};
const HANDLE=new THREE.Vector3(0,.062,0),SPOUT=new THREE.Vector3(0,-.061,.311);
const X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0),Z=new THREE.Vector3(0,0,1),DOWN=new THREE.Vector3(0,-1,0);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
const ramp=(c,a,b)=>ease((c-a)/(b-a)),span=(c,a,b,d,e)=>ramp(c,a,b)*(1-ramp(c,d,e));
const rad=deg=>-deg*Math.PI/180;                    // a bearing toward the bed is a negative turn about Y
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// stableUnit barely changes when only the last character of its key changes, so the cycle goes first.
const mixed=(name,cycle)=>stableUnit(`${cycle}:tend:${name}:${ID}`,0);
const registry=new WeakMap();
export const gardenerFor=parts=>registry.get(parts);

export function registerGardener({entities,parts,scene,pour}){
 const root=entities.get(ID),can=entities.get(CAN);
 const names=['anim_torso','anim_head','anim_arm_left','anim_elbow_left','anim_arm_right','anim_elbow_right','anim_leg_left','anim_knee_left','anim_ankle_left','anim_leg_right','anim_knee_right','anim_ankle_right'];
 const J=Object.fromEntries(names.map(n=>[n.slice(5),parts.get(ID+'/'+n)]));
 if(!root||!can||Object.values(J).some(o=>!o)||can.parent!==J.elbow_right)return null;
 const base=new Map(names.map(n=>[ID+'/'+n,{q:J[n.slice(5)].quaternion.clone(),p:J[n.slice(5)].position.clone(),s:J[n.slice(5)].scale.clone()}]));
 const solveArm=makeArmSolver({entities,parts,base,sockets:{[ID]:{hands:{left:{part_local:[HAND.left.x,-HAND.left.z,HAND.left.y]},right:{part_local:[HAND.right.x,-HAND.right.z,HAND.right.y]}}}}});
 root.updateWorldMatrix(true,true);
 const SCALE=root.getWorldScale(new THREE.Vector3()).y;
 const legs=['left','right'].map(side=>{const hip=J['leg_'+side].position.clone(),ankle=root.worldToLocal(J['ankle_'+side].getWorldPosition(new THREE.Vector3()));return {side,hip,ankle,upper:J['knee_'+side].position.length(),lower:J['ankle_'+side].position.length()};});
 const ARM=Object.fromEntries(['left','right'].map(side=>[side,J['elbow_'+side].position.length()+HAND[side].length()]));
 const REACH=legs[0].hip.distanceTo(legs[0].ankle)+.004;
 const canRest={p:can.position.clone(),q:can.quaternion.clone()};
 const springs=new Map(),feet=[null,null];
 let last=null,dt=0,snap=true,W=0,Wr=0,engaged=false,idleFrom=0,lastAction=null,wasActing=false,heights=null,seen=null,debug={};
 const v1=new THREE.Vector3(),v2=new THREE.Vector3(),q1=new THREE.Quaternion(),q2=new THREE.Quaternion();

 function sp(name,target,w){let st=springs.get(name);if(!st||snap){st={x:target,v:0};springs.set(name,st);return target;}
  if(dt>0){const d=st.x-target,tmp=(st.v+w*d)*dt,e=Math.exp(-w*dt);st.v=(st.v-w*tmp)*e;st.x=target+(d+tmp)*e;}return st.x;}
 const sp3=(name,p,w)=>[sp(name+'x',p[0],w),sp(name+'y',p[1],w),sp(name+'z',p[2],w)];

 // Leaf tops under the spout, read once from the real plants of the bed.
 function leafTop(x,z){
  if(!heights){const meshes=[];for(const id of PLANTS)entities.get(id)?.traverse(o=>{if(o.isMesh)meshes.push(o);});const ray=new THREE.Raycaster();ray.far=3.2;heights=new Map();
   for(let ix=0;ix<=20;ix++)for(let iz=0;iz<=18;iz++){ray.set(v1.set(4.2+ix*.05,3.6,-3.8+iz*.05),DOWN);const hit=ray.intersectObjects(meshes,false)[0];if(hit)heights.set(ix+','+iz,hit.point.y);}}
  return heights.get(Math.round((x-4.2)/.05)+','+Math.round((z+3.8)/.05))??null;}
 const spot=key=>{const [x,z]=SPOT[key];let top=0;for(const dx of [-.05,0,.05])for(const dz of [-.05,0,.05])top=Math.max(top,leafTop(x+dx,z+dz)??0);return [x,Math.max(top,.95),z];};

 function passerBy(s){let best=null,near=3.4;for(const a of s.actors){if(a.id===ID||!(a.mode==='walk'||a.actualSpeed>.08))continue;const d=Math.hypot(a.p[0]-POST[0],a.p[1]+POST[1]);if(d<near&&d>.7){near=d;best=a;}}
  return best?[best.p[0],best.p[2]+1.2,-best.p[1]]:null;}

 // What he is doing right now, as targets for the whole body. Springs below turn the targets into motion.
 function targets(s,ra){
  const t=s.time,cycle=ra.cycle||0,action=ra.cancelRemaining>0?null:ra.action,c=ra.clock||0,u=n=>mixed(n,cycle);
  const idleFace=[10,24,34][Math.floor(u('idle')*3)],along=[4.52+.3*(.5+.5*Math.sin(t*.43+u('p')*6)),1.12,-3.36-.12*Math.sin(t*.31)];
  const T={face:rad(idleFace),adv:[0,0],width:1,splay:0,crouch:0,shiftX:.02*Math.sin(t*.7+u('w')*6),shiftZ:0,lean:.03+.012*Math.sin(t*1.3),twist:0,roll:0,
   look:along,headW:1,headRoll:0,reach:0,aim:spot('A'),tilt:0,carry:[.075,-.33,.13],free:null,freeW:0,left:1,pour:0,beat:'idle'};
  if(action==='water_plants'){
   const plan=WATER[Math.floor(u('water')*WATER.length)],p0=spot(plan.from),p1=spot(plan.to),sweep=.5-.5*Math.cos(clamp((c-2.3)/3.2,0,1.4)*2*Math.PI),k=span(c,.2,1.4,7.4,8.5);
   const aim=[p0[0]+(p1[0]-p0[0])*sweep+.018*Math.sin(c*2.9),0,p0[2]+(p1[2]-p0[2])*sweep+.018*Math.cos(c*2.3)];aim[1]=p0[1]+(p1[1]-p0[1])*sweep+.09;
   const low=clamp((1.18-aim[1])/.2,0,1);
   Object.assign(T,{beat:'water',face:c<7.9?rad(plan.face):rad(idleFace),adv:c>.1&&c<7.5?[0,plan.step]:[0,0],width:1+.12*k,lean:(plan.lean+.10*low)*k+.03,crouch:(.015+.035*low)*k,shiftZ:-.035*k,
    twist:-.10*k+.10*(sweep-.5)*k,roll:.03*k,look:c<7.3?[aim[0],aim[1]-.06,aim[2]]:along,reach:span(c,.45,1.9,6.9,8.2),aim,tilt:(.47+.035*Math.sin(c*2.1))*span(c,1.7,2.4,6.5,7.1),pour:c>2.2&&c<6.75?1:0});
  }else if(action==='inspect_leaf'){
   const kind=ra.requested?(u('leaf')<.5?0:1):Math.floor(u('leaf')*3),k=span(c,.15,1.2,4.7,5.6),tail=clamp(c-5.5,0,9);
   if(kind===0){const lift=.05*span(c,1.5,2.3,3.5,4.1)+.03*span(c,4.2,4.6,4.9,5.3),slide=.035*ramp(c,2.6,3.3);
    Object.assign(T,{beat:'leaf',face:rad(12),adv:c>.1&&c<5.2?[.09,0]:[0,0],lean:.40*k+.03,crouch:.03*k,shiftZ:-.03*k,twist:.10*k,roll:-.04*k,
     look:[LEAF_TALL[0],LEAF_TALL[1],LEAF_TALL[2]],headRoll:.10*Math.sin(c*1.7)*k,free:{world:[LEAF_TALL[0]+slide,LEAF_TALL[1]-.05+lift,LEAF_TALL[2]]},freeW:span(c,.6,1.5,4.9,5.6)});}
   else if(kind===1){const lift=.045*span(c,1.8,2.5,3.4,4.0)+.03*span(c,4.1,4.4,4.7,5.0);
    Object.assign(T,{beat:'crouch',face:rad(20),adv:c>.1&&c<5.2?[.11,0]:[0,0],width:1.22,splay:.14,lean:.60*k+.03,crouch:.125*k,shiftZ:-.05*k,twist:.08*k,
     look:[LEAF_LOW[0],LEAF_LOW[1],LEAF_LOW[2]],headRoll:.09*Math.sin(c*1.5)*k,carry:[.10,-.28,.16],free:{world:[LEAF_LOW[0],LEAF_LOW[1]+lift,LEAF_LOW[2]]},freeW:span(c,.7,1.6,4.8,5.5)});}
   else{const walk=.5-.5*Math.cos(clamp(c/5.4,0,1)*2*Math.PI),closer=span(c,2.4,3.1,3.9,4.6);
    Object.assign(T,{beat:'survey',face:rad(34),lean:(.11+.20*closer)*k+.03,crouch:.02*closer,twist:(.24-.48*walk)*k,shiftZ:-.02*k,
     look:[4.80-.42*walk,1.05+.1*walk,-3.46+.22*walk],free:{local:[-.26,.60,.07]},freeW:span(c,.4,1.2,4.6,5.5)});}
   if(tail>0)Object.assign(T,after(T,cycle,tail,s,along,idleFace));
  }else if(action){
   // Any other small action keeps its own arm gesture; he straightens up and turns to the street for it.
   const greet=action==='greet';
   Object.assign(T,{beat:'other',face:rad(greet?22:8),left:0,look:greet?(passerBy(s)||[1.2,1.5,-1.2]):null,headW:greet?1:0});
  }else{
   const since=t-idleFrom;
   if(lastAction==='inspect_leaf')Object.assign(T,after(T,cycle,1.5+since,s,along,idleFace));
   else if(lastAction==='water_plants'&&since<1.1)Object.assign(T,{face:rad(WATER[Math.floor(u('water')*WATER.length)].face),look:[...T.aim]});
   else{const p=passerBy(s);if(p&&Math.sin(t*.9+u('g')*6)>-.3)T.look=p;}
  }
  return T;
 }
 // After checking the leaves he straightens: wipes his brow under the hat, or eases his back.
 function after(T,cycle,tau,s,along,idleFace){
  const ease4=span(tau,.3,1.0,2.7,3.6);
  if(mixed('tail',cycle)<.5){const wipe=.5-.5*Math.cos(clamp((tau-.9)/1.5,0,1)*Math.PI*2);
   return {beat:'wipe',face:rad(8),adv:[0,0],width:1,splay:0,crouch:0,lean:.03-.07*ease4,twist:.06*ease4,roll:-.03*ease4,shiftZ:0,look:null,headYaw:-.12*ease4,headPitch:-.16*ease4,headRoll:.05*ease4,
    free:{local:[-.16+.13*wipe,1.0,.255]},freeW:span(tau,.25,1.0,2.5,3.3),carry:[.075,-.33,.13],reach:0,tilt:0,pour:0};}
  const sway=Math.sin(clamp((tau-1)/1.8,0,1)*Math.PI*2);
  return {beat:'stretch',face:rad(4),adv:[0,0],width:1.12,splay:.08,crouch:0,lean:.03-.22*ease4,twist:.13*sway*ease4,roll:0,shiftZ:.035*ease4,look:null,headYaw:.10*sway*ease4,headPitch:-.30*ease4,headRoll:0,
   free:{local:[-.27,.62,.0]},freeW:span(tau,.2,.9,2.7,3.5),carry:[.12,-.31,.10],reach:0,tilt:0,pour:0};
 }

 // A hand target is eased in before the arm is fully straight, so the elbow never snaps open or shut.
 function within(side,target){const from=root.worldToLocal(J['arm_'+side].getWorldPosition(new THREE.Vector3())),v=target.clone().sub(from),d=v.length(),full=ARM[side],soft=.84*full,most=.965*full;
  if(d<=soft)return target;return from.addScaledVector(v,(soft+(most-soft)*(1-Math.exp(-(d-soft)/(most-soft))))/d);}
 function restFoot(i,face,width=1,adv=0){const leg=legs[i];v1.set(leg.ankle.x*width,leg.ankle.y,leg.ankle.z+adv).applyQuaternion(seen.q).multiplyScalar(SCALE).applyAxisAngle(Y,face);return new THREE.Vector3(seen.p.x+v1.x,seen.p.y+v1.y,seen.p.z+v1.z);}
 function plantFeet(){for(let i=0;i<2;i++)feet[i]={p:restFoot(i,0),face:0,yaw:0,step:null,from:null,done:-9};}
 function atRest(){return feet[0]&&feet.every((f,i)=>!f.step&&Math.abs(f.face)<.004&&f.p.distanceTo(restFoot(i,0))<.004);}
 function stepFeet(T,t){
  const want=[0,1].map(i=>({p:restFoot(i,T.face,T.width,T.adv[i]),face:T.face,yaw:T.face+(i?1:-1)*T.splay}));
  for(const f of feet)if(f.step){const k=(t-f.step.t0)/f.step.dur;if(k>=1||snap){f.p.copy(f.step.to.p);f.face=f.step.to.face;f.yaw=f.step.to.yaw;f.step=null;f.done=t;}}
  if(snap)for(let i=0;i<2;i++){feet[i].p.copy(want[i].p);feet[i].face=want[i].face;feet[i].yaw=want[i].yaw;feet[i].step=null;}
  if(!feet.some(f=>f.step)){const need=[0,1].map(i=>feet[i].p.distanceTo(want[i].p)+.25*Math.abs(wrap(feet[i].yaw-want[i].yaw)));
   let i=need[0]>=need[1]?0:1;if(need[i]>.018&&t-Math.max(feet[0].done,feet[1].done)>.06){
    // After one foot has stepped, the other follows, so a turn is left-right, not the same foot twice.
    const other=1-i;if(need[other]>.018&&feet[i].done>feet[other].done)i=other;
    feet[i].step={t0:t,dur:.46+clamp(need[i],0,.3)*.5,from:{p:feet[i].p.clone(),face:feet[i].face,yaw:feet[i].yaw},to:want[i]};}}
  return feet.map(f=>{if(!f.step)return {p:f.p,face:f.face,yaw:f.yaw,air:0};const k=ease((t-f.step.t0)/f.step.dur),a=f.step.from,b=f.step.to,air=Math.sin(Math.PI*clamp((t-f.step.t0)/f.step.dur,0,1));
   return {p:a.p.clone().lerp(b.p,k).add(v2.set(0,.03*SCALE*air,0)),face:a.face+wrap(b.face-a.face)*k,yaw:a.yaw+wrap(b.yaw-a.yaw)*k,air};});
 }
 function solveLeg(i,foot,yaw){
  const leg=legs[i],side=leg.side,local=root.worldToLocal(v1.copy(foot.p)).sub(leg.hip).applyAxisAngle(Y,-yaw);
  const roll=Math.atan2(local.x,-local.y),h=Math.hypot(local.x,local.y),f=local.z,a=leg.upper,b=leg.lower,D=clamp(Math.hypot(h,f),Math.abs(a-b)+.01,a+b-.0015);
  const knee=Math.PI-Math.acos(clamp((a*a+b*b-D*D)/(2*a*b),-1,1)),thigh=Math.atan2(-f,h)-Math.acos(clamp((a*a+D*D-b*b)/(2*a*D),-1,1));
  J['leg_'+side].quaternion.setFromAxisAngle(Y,yaw).multiply(q1.setFromAxisAngle(Z,roll)).multiply(q1.setFromAxisAngle(X,thigh));
  J['knee_'+side].quaternion.setFromAxisAngle(X,knee);
  J['ankle_'+side].quaternion.setFromAxisAngle(X,-thigh-knee).multiply(q1.setFromAxisAngle(Z,-roll));
 }

 function frame(s){
  const jump=last===null||s.time<last||s.time-last>.22;dt=jump?0:s.time-last;last=s.time;snap=jump;
  const a=s.actors?.find(x=>x.id===ID),ra=s.residentActions?.[ID],res=s.residents?.[ID],guest=s.eventGuests?.[ID];if(!a||!ra||!res)return;
  root.updateWorldMatrix(true,false);seen={p:root.getWorldPosition(new THREE.Vector3()),q:root.getWorldQuaternion(new THREE.Quaternion())};
  const scene=s.sceneEvent?.slots?.[ID]!==undefined&&['gather','active','closing'].includes(s.sceneEvent.phase);
  const free=!guest?.active&&!(res.umbrellaOpen>.02)&&!a.interactionLock&&!res.craftLock&&a.mode!=='walk'&&!scene&&!protectedNow(s,ID)&&Math.hypot(seen.p.x-POST[0],seen.p.z-POST[1])<.06;
  if(wasActing&&!ra.action)idleFrom=s.time;wasActing=!!ra.action;if(snap)idleFrom=s.time-9;
  if(ra.action)lastAction=ra.action;else if(ra.lastAction)lastAction=ra.lastAction;
  W=snap?(free?1:0):clamp(W+(free?dt/.7:-dt/.5),0,1);
  if(!engaged){if(!free||!(W>0)){can.position.copy(canRest.p);return;}engaged=true;plantFeet();Wr=snap?1:0;}
  const T=targets(s,ra);if(!free)Object.assign(T,{face:0,adv:[0,0],width:1,splay:0,crouch:0,shiftX:0,shiftZ:0,lean:0,twist:0,roll:0,reach:0,tilt:0,freeW:0,pour:0,headW:0,look:null,beat:'release'});
  // He lets go of the ground at once when something else walks him away, and otherwise steps home first.
  const home=atRest();Wr=snap?(free?1:0):clamp(Wr+(free?dt/.35:guest?.active||a.mode==='walk'?-dt/.4:home?-dt/.3:0),0,1);
  if(!free&&W<=0&&Wr<=0){engaged=false;can.position.copy(canRest.p);return;}
  const w=ease(W),wr=ease(Wr);

  // ---- feet, pelvis and legs
  const now=stepFeet(T,s.time),crouch=sp('crouch',T.crouch+.009,7),shiftX=sp('shiftX',T.shiftX,5),shiftZ=sp('shiftZ',T.shiftZ,6),face=(now[0].face+now[1].face)/2*wr;
  const mid=now[0].p.clone().add(now[1].p).multiplyScalar(.5),midRest=restFoot(0,face).add(restFoot(1,face)).multiplyScalar(.5);
  const pelvis=new THREE.Vector3(mid.x-midRest.x,0,mid.z-midRest.z);
  for(let i=0;i<2;i++)if(now[i].air>0)pelvis.add(v1.copy(now[1-i].p).sub(mid).setY(0).multiplyScalar(.18*now[i].air));
  pelvis.add(v1.set(shiftX,0,shiftZ).applyQuaternion(seen.q).multiplyScalar(SCALE).applyAxisAngle(Y,face)).multiplyScalar(wr);
  const world=seen.p.clone().add(pelvis),turn=q1.setFromAxisAngle(Y,face).clone();
  let height=seen.p.y-crouch*SCALE*wr;
  for(let i=0;i<2;i++){const hip=v1.copy(legs[i].hip).applyQuaternion(seen.q).multiplyScalar(SCALE).applyAxisAngle(Y,face).add(world),r=Math.hypot(now[i].p.x-hip.x,now[i].p.z-hip.z)/SCALE;
   height=Math.min(height,now[i].p.y-SCALE*(legs[i].hip.y-Math.sqrt(Math.max(.01,REACH*REACH-r*r))));}
  world.y=sp('height',height,30);
  const legWas=legs.map(l=>['leg_','knee_','ankle_'].map(k=>J[k+l.side].quaternion.clone()));
  root.parent.updateWorldMatrix(true,false);root.position.copy(root.parent.worldToLocal(world.clone()));
  const pq=root.parent.getWorldQuaternion(q2);root.quaternion.copy(pq.clone().invert().multiply(turn).multiply(seen.q));root.updateWorldMatrix(true,false);
  legs.forEach((l,i)=>{solveLeg(i,now[i],now[i].yaw*wr-face);if(wr<1)['leg_','knee_','ankle_'].forEach((k,n)=>J[k+l.side].quaternion.copy(legWas[i][n].slerp(J[k+l.side].quaternion,wr)));});

  // ---- body and head
  const lean=sp('lean',T.lean,6.5),twist=sp('twist',T.twist,6),roll=sp('roll',T.roll-.9*shiftX,6),torsoWas=J.torso.quaternion.clone();
  J.torso.quaternion.copy(base.get(ID+'/anim_torso').q).multiply(q1.setFromAxisAngle(Y,twist)).multiply(q1.setFromAxisAngle(X,lean)).multiply(q1.setFromAxisAngle(Z,roll));
  if(w<1)J.torso.quaternion.copy(torsoWas.slerp(J.torso.quaternion,w));
  root.updateWorldMatrix(true,true);
  const headWas=J.head.quaternion.clone(),headW=sp('headW',T.headW,7)*w;let yaw=T.headYaw??0,pitch=T.headPitch??0;
  if(T.look){const [lx,ly,lz]=sp3('look',T.look,6.5),dir=J.torso.worldToLocal(v1.set(lx,ly,lz)).sub(J.head.position);yaw=clamp(Math.atan2(dir.x,dir.z),-1.05,1.05);pitch=clamp(Math.atan2(-dir.y,Math.hypot(dir.x,dir.z)),-.35,.8);}
  yaw=sp('headYaw',yaw,7);pitch=sp('headPitch',pitch,7);const headRoll=sp('headRoll',T.headRoll||0,6);
  J.head.quaternion.setFromAxisAngle(Y,yaw).multiply(q1.setFromAxisAngle(X,pitch)).multiply(q1.setFromAxisAngle(Z,headRoll));
  J.head.quaternion.copy(headWas.slerp(J.head.quaternion,headW));

  // ---- the can hand: carried low at his side, or brought out over the leaves
  const armWas=['arm_left','elbow_left','arm_right','elbow_right'].map(k=>J[k].quaternion.clone());
  const shoulder=side=>root.worldToLocal(J['arm_'+side].getWorldPosition(new THREE.Vector3()));
  const reach=sp('reach',T.reach,6),tilt=sp('tilt',T.tilt,7),aim=sp3('aim',T.aim,7),carryOff=sp3('carry',T.carry,6),sr=shoulder('right');
  const carry=new THREE.Vector3(sr.x+carryOff[0],Math.max(sr.y+carryOff[1],.39+crouch),sr.z+carryOff[2]);
  const sw=J.arm_right.getWorldPosition(new THREE.Vector3()),bodyYaw=Math.atan2(v1.set(0,0,1).applyQuaternion(root.getWorldQuaternion(q2)).x,v1.z);
  const aimYaw=Math.atan2(aim[0]-sw.x,aim[2]-sw.z),canYaw=bodyYaw+wrap(aimYaw-bodyYaw)*ease(reach);
  const canQ=new THREE.Quaternion().setFromAxisAngle(Y,canYaw).multiply(q1.setFromAxisAngle(X,tilt));
  const spoutOff=SPOUT.clone().sub(HANDLE).applyQuaternion(canQ).multiplyScalar(SCALE);
  const grip=carry.clone().lerp(root.worldToLocal(v1.set(aim[0],aim[1],aim[2]).sub(spoutOff)),reach);
  solveArm(ID,'right',within('right',grip).toArray(),1,[.7,-.35,-.6]);
  // ---- the free hand: hanging from the shoulder, or busy with a leaf, his brow, his back
  const sl=shoulder('left'),hang=new THREE.Vector3(sl.x-.04,sl.y-.332,sl.z+.098),freeW=sp('freeW',T.left?T.freeW:0,7);
  let busy=hang;if(T.free){const p=T.free.world?root.worldToLocal(v1.set(...T.free.world)).toArray():T.free.local;busy=new THREE.Vector3(...sp3('free',p,7.5));}
  {const own=sp('leftOwn',T.left?1:0,7);solveArm(ID,'left',within('left',hang.clone().lerp(busy,freeW)).toArray(),1,[-.7,-.4,-.5]);
   if(own<.999){J.arm_left.quaternion.copy(armWas[0].clone().slerp(J.arm_left.quaternion,own));J.elbow_left.quaternion.copy(armWas[1].clone().slerp(J.elbow_left.quaternion,own));}}
  if(w<1)['arm_left','elbow_left','arm_right','elbow_right'].forEach((k,n)=>J[k].quaternion.copy(armWas[n].slerp(J[k].quaternion,w)));

  // ---- the can itself hangs from the hand by its handle
  J.elbow_right.updateWorldMatrix(true,false);
  const hand=J.elbow_right.localToWorld(HAND.right.clone()),origin=hand.clone().sub(v1.copy(HANDLE).applyQuaternion(canQ).multiplyScalar(SCALE));
  const mineP=J.elbow_right.worldToLocal(origin),mineQ=J.elbow_right.getWorldQuaternion(q2).invert().multiply(canQ);
  can.position.copy(canRest.p).lerp(mineP,w);can.quaternion.slerp(mineQ,w);can.updateWorldMatrix(true,true);

  // ---- water: only while the can is tipped, from the spout down to the leaves
  const amount=sp('pour',T.pour&&tilt>.3?1:0,10)*w,tip=can.localToWorld(SPOUT.clone());
  if(pour&&w>.5){const top=Math.max(seen.p.y+.02,leafTop(tip.x,tip.z)??0),fall=Math.max(.05,tip.y-top-.01),ahead=v1.set(0,0,1).applyQuaternion(canQ).setY(0);
   pour.count=Math.min(7,pour.instanceMatrix.count);pour.visible=amount>.01;pour.material.opacity=amount*.85;const drop=new THREE.Object3D();
   for(let i=0;i<pour.count;i++){const k=(s.time*1.35+i/pour.count)%1;drop.position.copy(tip).addScaledVector(ahead,.05*k);drop.position.y-=fall*k*k;drop.scale.setScalar(.75+.55*Math.sin(k*Math.PI));drop.updateMatrix();pour.setMatrixAt(i,drop.matrix);}
   pour.instanceMatrix.needsUpdate=true;}
  root.updateWorldMatrix(true,true);
  root.userData.tending=debug={beat:T.beat,w,wr,gripMiss:hand.distanceTo(root.localToWorld(grip.clone())),tipMiss:T.reach>.9?Math.hypot(tip.x-aim[0],tip.z-aim[2]):0,tip:tip.toArray(),pour:amount,
   freeMiss:T.free&&freeW>.9?J.elbow_left.localToWorld(HAND.left.clone()).distanceTo(root.localToWorld(busy.clone())):0,feet:now.map(f=>f.p.toArray()),stepping:now.map(f=>f.air>0)};
 }
 const view={frame,get debug(){return debug;},get pouring(){return springs.get('pour')?.x||0;}};
 registry.set(parts,view);
 return view;
}
