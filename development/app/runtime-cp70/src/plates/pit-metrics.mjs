// lead: measuring the crew's movement headlessly (the test and the report use it): run the movement system at a fixed
// step and record, per figure, the largest change of any part's rotation between two steps, hand / head speeds, the
// slip of planted feet and the closest approach of hands and tools to discs and to the cylinder.
import * as THREE from 'three';
import {createCrewActs} from './pit-acts.mjs';
import {pitFrames,CYL} from './pit-room.mjs';

const V=()=>new THREE.Vector3();
// signed distance from a point to a disc (centre c, normal n, radius R, half thickness h)
function discDist(p,c,n,R,h){const d=V().subVectors(p,c);const z=d.dot(n);const r=Math.sqrt(Math.max(0,d.lengthSq()-z*z));const a=r-R,b=Math.abs(z)-h;return Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(Math.max(a,b),0);}
function segDist(p,a,b){const ab=V().subVectors(b,a),t=Math.max(0,Math.min(1,V().subVectors(p,a).dot(ab)/ab.lengthSq()));return p.distanceTo(V().copy(a).addScaledVector(ab,t));}
// the face's features in the disc's own frame (u across, v up): both eyes (any expression) and the mouth (any)
const EYES={u:.15,v0:-.01,v1:.09},MOUTH={u:.09,v0:-.11,v1:-.04};
// the old camera looks down 12 degrees: towards the camera in a figure's frame
const VIEW=new THREE.Vector3(0,Math.sin(12*Math.PI/180),Math.cos(12*Math.PI/180));
// does a sphere (centre p, radius r) lie in front of the face and cover an eye or the mouth, seen from the camera?
const _q=new THREE.Vector3(),_d=new THREE.Vector3();
export function coversFace(p,r,sk){
 const n=sk.normal,dn=VIEW.dot(n);if(dn<.15)return false;   // the face is turned away: nothing to cover
 _d.subVectors(p,sk.centre);const w=_d.dot(n);if(w<.044)return false;   // behind the face's surface
 _q.copy(p).addScaledVector(VIEW,-w/dn).sub(sk.centre);const u=_q.dot(sk.uAxis),v=_q.dot(sk.upAxis);
 const inBox=B=>Math.abs(u)<B.u+r&&v>B.v0-r&&v<B.v1+r;
 return inBox(EYES)||inBox(MOUTH);
}
const _a=new THREE.Vector3();
// arms (two tubes each, radius .028) and hands (spheres .051): any of them over an eye or the mouth
export function faceCovered(sk){
 for(let i=0;i<2;i++){
  if(coversFace(sk.handC[i],.051,sk))return 'hand'+i;
  for(let k=1;k<=8;k++){
   const t=k/8;_a.copy(sk.shoulders[i]).lerp(sk.elbows[i],t);if(coversFace(_a,.028,sk))return 'upper'+i;
   _a.copy(sk.elbows[i]).lerp(sk.handC[i],t);if(coversFace(_a,.028,sk))return 'fore'+i;}
 }
 return null;
}
function cylDist(p,c){const d=V().subVectors(c.ax1,c.ax0),L=d.length();d.normalize();const q=V().subVectors(p,c.ax0);const s=q.dot(d);const r=Math.sqrt(Math.max(0,q.lengthSq()-s*s));
 if(s<0||s>L)return Math.hypot(r>c.r?r-c.r:0,s<0?-s:s-L);return r-c.r;}

export function createCrewForTest({manifest,spec,seed=7}){
 const S=manifest.sets.BG.hi;
 const P=pitFrames({camera:manifest.camera,rect:S.rect_units,ppu:S.ppu});
 return {acts:createCrewActs({frames:P.frames,spec,machineIn:P.machineIn,seed}),P};
}

// run 'seconds' at 'hz'; events: [{at, kind:'caught'|'letter'|'wish', answerIn}]
export function measureCrew({manifest,spec,seconds=60,hz=60,seed=7,events=[],threshDeg=20,popSpeed=3.5,onStep=null,log=0}){
 const {acts,P}=createCrewForTest({manifest,spec,seed});
 const dt=1/hz,F=acts.figs,R={};
 const prevQ={},prevP={},q=new THREE.Quaternion(),pos=V(),scl=V();
 const plantPrev={};
 for(const n of acts.order)R[n]={maxJointDeg:0,maxJointAt:null,over:0,maxHand:0,maxHead:0,slip:0,minDisc:1e9,minCyl:1e9,minDiscAt:null,minCylAt:null,reachMiss:0,steps:0,faceCovered:0,faceAt:null,plantedMiss:0,plantedMissAt:null,pen:0,penAt:null,square:0,squareRun:0,_run:0};
 const evs=[...events].sort((a,b)=>a.at-b.at);let ei=0;
 const nSteps=Math.round(seconds*hz);
 for(let s=0;s<nSteps;s++){
  const t=(s+1)*dt;
  while(ei<evs.length&&evs[ei].at<=t){const e=evs[ei++];if(e.kind==='caught')acts.caught();else if(e.kind==='letter')acts.letter();else if(e.kind==='wish')acts.wish(e.answerIn??1.4);}
  acts.step(dt);
  for(const n of acts.order){
   const f=F[n],r=R[n],sk=f.sk,bones=sk.bones;r.steps++;
   // every part's rotation change since the last step
   const list=n==='granny'?Object.entries(bones):[['disc',bones.disc],...bones.limbs.map((m,i)=>['limb'+i,m]),...bones.hands.map((m,i)=>['hand'+i,m]),...bones.feet.map((m,i)=>['foot'+i,m]),['tool',bones.tool]];
   for(const [k,m] of list){
    if(k.startsWith('hand'))continue;   // spheres: no orientation
    m.decompose(pos,q,scl);const key=n+k;
    // a sprite limb is a round tube: only its direction shows (a turn about its own length is invisible)
    let a=0;
    if(k.startsWith('limb')){const x=V().set(1,0,0).applyQuaternion(q);if(prevQ[key])a=x.angleTo(prevQ[key])*180/Math.PI;(prevQ[key]??=V()).copy(x);}
    else{if(prevQ[key])a=2*Math.acos(Math.min(1,Math.abs(prevQ[key].dot(q))))/Math.PI*180;(prevQ[key]??=new THREE.Quaternion()).copy(q);}
    if(s===0)a=0;if(a>r.maxJointDeg){r.maxJointDeg=a;r.maxJointAt=[+t.toFixed(3),k];}if(a>threshDeg){r.over++;if(log&&r.over<=log)console.log('over',n,k,t.toFixed(3),a.toFixed(1));}
   }
   // hand and head speeds (figure units per second)
   const pts=n==='granny'?{handL:sk.handL,handR:sk.handR,head:sk.headCentre,fork:sk.forkTips[0]}:{hand0:sk.handC[0],hand1:sk.handC[1],head:sk.centre,tool:sk.toolTip};
   // pops: a point leaving its own straight-line continuation by more than 1.2 % of the figure's height in one step
   // (a jolt); a mallet hand at the instant of an impact on a pin is an impact, not a jolt
   const H=n==='granny'?3.1:.9,impact=f.b?.rig&&Math.abs(t-(acts.crew.lastImpact?.[n]??-9))<2.5*dt;
   for(const [k,p] of Object.entries(pts)){const key=n+k,k2=key+'_2';
    if(prevP[key]){const v=p.distanceTo(prevP[key])/dt;if(k==='head')r.maxHead=Math.max(r.maxHead,v);else if(k!=='tool'&&k!=='fork')r.maxHand=Math.max(r.maxHand,v);
     if(prevP[k2]&&s>1){const d2=Math.hypot(p.x-2*prevP[key].x+prevP[k2].x,p.y-2*prevP[key].y+prevP[k2].y,p.z-2*prevP[key].z+prevP[k2].z);if(k!=='tool'&&k!=='fork')r.maxJolt=Math.max(r.maxJolt||0,d2/H);
      if(k==='tool'||k==='fork'){r.toolJolt=Math.max(r.toolJolt||0,d2/H);}else if(d2>.012*H&&!(impact&&k.startsWith('hand'))){r.pops=(r.pops||0)+1;if(log&&r.pops<=log)console.log('jolt',n,k,t.toFixed(3),(d2/H*100).toFixed(2)+'%');}}
     (prevP[k2]??=V()).copy(prevP[key]);}
    (prevP[key]??=V()).copy(p);}
   if(n!=='granny'){
    // planted feet: the rendered foot must not move while planted
    for(let i=0;i<2;i++){const key=n+'f'+i,pl=f.b.planted(i)&&!(f.S&&f.S.air);const p=sk.footC[i];
     if(pl&&plantPrev[key]){r.slip=Math.max(r.slip,p.distanceTo(plantPrev[key]));}
     plantPrev[key]=pl?(plantPrev[key]??V()).copy(p):null;}
    // a planted foot whose leg cannot reach it (the foot would hang off the floor)
    for(let i=0;i<2;i++)if(!sk.reach[i]&&f.b.planted(i)&&!(f.S&&(f.S.air||f.S.jumping))){r.plantedMiss++;r.plantedMissAt??=[+t.toFixed(3),'leg'+i];}
    const fc=faceCovered(sk);if(fc){r.faceCovered++;r.faceAt??=[+t.toFixed(3),fc];}
    // square-on: the face within 12 degrees of the camera's line (about the vertical); the longest run of such steps
    const yd=Math.abs(Math.atan2(sk.normal.x,sk.normal.z))*180/Math.PI;if(yd<12){r.square++;r._run++;r.squareRun=Math.max(r.squareRun,r._run*dt);}else r._run=0;
    if(sk.reach.slice(0,2).some(x=>!x)){r.reachMiss++;if(log&&r.reachMiss<=2)console.log('reach',n,t.toFixed(3),sk.reach.join(','),[0,1].map(i=>sk.hips[i].distanceTo(V().copy(f.pose.feet[i]).add(V().set(0,.041,0))).toFixed(3)).join('/'),'feet',f.pose.feet.map(p=>p.toArray().map(x=>x.toFixed(3)).join(',')).join(' | '),'C',f.pose.C.toArray().map(x=>x.toFixed(3)).join(','),'state',f.S?.state,f.S?.phi?.toFixed(3));}
    // hands and tool against the own disc (hands: sphere r .051; disc half thickness .03)
    const c=sk.centre,nrm=sk.normal;let sm=9,smAt='';const low=(d,k)=>{if(d<sm){sm=d;smAt=k;}};
    for(let i=0;i<2;i++){const d=discDist(sk.handC[i],c,nrm,sk.SR,.03)-.051;low(d,'disc hand'+i);if(d<r.minDisc){r.minDisc=d;r.minDiscAt=[+t.toFixed(3),'hand'+i];}}
    const tl=f.pose.tool;
    if(tl&&tl.kind==='mallet'){for(let k=0;k<=8;k++){const p=V().copy(sk.toolGrip).lerp(sk.toolTip,k/8);const d=discDist(p,c,nrm,sk.SR,.03)-(k===8?.06:.02);low(d,'disc mallet'+k);if(d<r.minDisc){r.minDisc=d;r.minDiscAt=[+t.toFixed(3),'mallet'+k];}}}
    if(tl&&tl.kind==='broom'){for(let k=0;k<=10;k++){const p=V().copy(tl.head).lerp(tl.top,k/10);const d=discDist(p,c,nrm,sk.SR,.03)-.02;low(d,'disc broom'+k);if(d<r.minDisc){r.minDisc=d;r.minDiscAt=[+t.toFixed(3),'broom'+k];}}}
    if(tl&&tl.kind==='tape'){const d=discDist(tl.centre,c,nrm,sk.SR,.03)-.12;low(d,'disc tape');if(d<r.minDisc){r.minDisc=d;r.minDiscAt=[+t.toFixed(3),'tape'];}}
    // the hammerers against the cylinder (mallet head surface .055 from its centre)
    if(f.b.cyl){const cy=f.b.cyl;
     const dH=cylDist(sk.toolTip,cy)-.055;low(dH,'cyl head');if(dH<r.minCyl){r.minCyl=dH;r.minCylAt=[+t.toFixed(3),'mallet head'];}
     for(let k=0;k<7;k++){const p=V().copy(sk.toolGrip).lerp(sk.toolTip,k/8);const d=cylDist(p,cy)-.02;low(d,'cyl handle');if(d<r.minCyl){r.minCyl=d;r.minCylAt=[+t.toFixed(3),'handle'+k];}}
     for(let i=0;i<2;i++){const d=cylDist(sk.handC[i],cy)-.051;low(d,'cyl hand');if(d<r.minCyl){r.minCyl=d;r.minCylAt=[+t.toFixed(3),'hand'+i];}}
     // the pin it strikes: the head's lowest approach to the strike point
     const ds=sk.toolTip.distanceTo(f.b.strikePoint);r.minStrike=Math.min(r.minStrike??9,ds);}
    // penetration: anything of its own inside its disc or inside the cylinder at this step
    if(sm<0){r.pen++;r.penAt??=[+t.toFixed(3),smAt];}
   }else{
    r.reachMiss+=sk.reachL&&sk.reachR?0:1;
   }
  }
  onStep?.(t,acts);
 }
 for(const n of acts.order){const r=R[n];delete r._run;r.squareRun=+r.squareRun.toFixed(2);for(const k of ['maxJointDeg','maxHand','maxHead','slip','minDisc','minCyl','minStrike'])if(typeof r[k]==='number')r[k]=+r[k].toFixed(4);if(r.minDisc>1e8)r.minDisc=null;if(r.minCyl>1e8)r.minCyl=null;}
 return {R,acts,threshDeg,popSpeed,strikes:acts.figs.pinA&&{pinA:null}};
}
