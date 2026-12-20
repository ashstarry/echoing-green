// lead: the crew's movement system (pure: three.js maths only, no scene, no DOM; the page and the tests run the same code).
// Every figure has its own routine, made of actions chosen by weight, each with varied durations. Actions only set
// targets (a hand's goal, a foot's next plant, a gaze point, a lean); every joint follows its target through a
// second-order follower (frequency / damping), so nothing jumps: the body moves first, the head after it, a free hand
// last. Contacts that must be exact are explicit curves on top: a mallet's swing lands on the pin at a planned instant
// (on the cylinder's beat) and never goes past it; feet are planted on the floor and only move while they swing.
// The only instant changes are eye swaps (blinks, ~100-140 ms, never while the head is turning fast; closed / happy eyes).
//
// Frames: each figure's own glb frame (x right, y up, z towards the old camera; its root on the floor at the origin).
// Machine points (comb teeth, pins, the cylinder) and the other figures are brought into it through pit-room.mjs.
import * as THREE from 'three';
import {grannySkeleton,spriteSkeleton,aim} from './pit-skel.mjs';
import {CYL,CYL_AXIS,toothPoint,STRIKE_A,STRIKE_B,cylPoint} from './pit-room.mjs';

const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const D2R=Math.PI/180,TAU=Math.PI*2;
const clamp=(x,a,b)=>x<a?a:x>b?b:x;
const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
const smoother=u=>{u=clamp(u,0,1);return u*u*u*(u*(u*6-15)+10);};

// ---- a small deterministic random source (the tests replay the same crew)
export function rng(seed=1){let s=(seed>>>0)||1;const r=()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};
 r.range=(a,b)=>a+(b-a)*r();r.pick=(items,weights)=>{let w=0;for(const x of weights)w+=x;let u=r()*w;for(let i=0;i<items.length;i++){u-=weights[i];if(u<=0)return items[i];}return items[items.length-1];};return r;}

// ---- second-order followers (f: frequency in Hz, z: damping, r: initial response)
export class Follow{
 constructor(f,z=1,r=0,x=0){this.set(f,z,r);this.xp=x;this.y=x;this.v=0;}
 set(f,z=1,r=0){this.k1=z/(Math.PI*f);this.k2=1/((TAU*f)**2);this.k3=r*z/(TAU*f);return this;}
 reset(x){this.xp=this.y=x;this.v=0;return this;}
 step(dt,x){const xd=(x-this.xp)/dt;this.xp=x;const k2=Math.max(this.k2,dt*dt/2+dt*this.k1/2,dt*this.k1);this.y+=dt*this.v;this.v+=dt*(x+this.k3*xd-this.y-this.k1*this.v)/k2;return this.y;}
}
export class Follow3{
 constructor(f,z=1,r=0,x=V()){this.set(f,z,r);this.xp=x.clone();this.y=x.clone();this.v=V();this._d=V();}
 set(f,z=1,r=0){this.k1=z/(Math.PI*f);this.k2=1/((TAU*f)**2);this.k3=r*z/(TAU*f);return this;}
 reset(x){this.xp.copy(x);this.y.copy(x);this.v.set(0,0,0);return this;}
 step(dt,x){const d=this._d.subVectors(x,this.xp).multiplyScalar(1/dt);this.xp.copy(x);const k2=Math.max(this.k2,dt*dt/2+dt*this.k1/2,dt*this.k1);
  this.y.addScaledVector(this.v,dt);
  this.v.x+=dt*(x.x+this.k3*d.x-this.y.x-this.k1*this.v.x)/k2;this.v.y+=dt*(x.y+this.k3*d.y-this.y.y-this.k1*this.v.y)/k2;this.v.z+=dt*(x.z+this.k3*d.z-this.y.z-this.k1*this.v.z)/k2;
  return this.y;}
}

// a rotation that follows its target smoothly: two exponential slerp stages (starts and stops without a jolt)
export class FollowQ{
 constructor(rate=6){this.rate=rate;this.a=new THREE.Quaternion();this.q=new THREE.Quaternion();}
 reset(q){this.a.copy(q);this.q.copy(q);return this;}
 step(dt,q){const k=1-Math.exp(-dt*this.rate);this.a.slerp(q,k);this.q.slerp(this.a,k);return this.q;}
}

// ---- blinks: irregular, short, never during a fast turn of the head
function blinker(rand,[a,b]=[2.2,6.5]){
 let next=rand.range(.8,3),until=-1,dbl=false;
 return {closed:false,step(t,turning){
  if(t<until){this.closed=true;return;}
  this.closed=false;
  if(t>=next){if(turning){next=t+.12;return;}const d=rand.range(.1,.14);until=t+d;this.closed=true;
   if(!dbl&&rand()<.18){dbl=true;next=t+d+rand.range(.12,.2);}else{dbl=false;next=t+d+rand.range(a,b);}}
 }};
}

// a gentle sum of sines: small living drift (sway, weight, breath irregularity), the same every run for a given phase
const drift=(t,ph,f=1)=>.55*Math.sin(t*.53*f+ph)+.3*Math.sin(t*1.27*f+ph*1.7)+.15*Math.sin(t*2.9*f+ph*2.3);

// a point of one figure (its own glb frame) seen in another's frame
function makeXf(frames,name){
 const f=frames[name];const P=V(),O=V();
 return {f,to(other,p,out){frames[other].toPage(p,P);return f.fromPage(P,out);},from(p,out){return f.toPage(p,out);},local(name2,p,out){frames[name2].toPage(p,O);return f.fromPage(O,out);}};
}

// ================================================================================================ the granny
// She tunes the comb at the cylinder's left end with the fork in her left hand (the comb side): fork on a tooth, small
// wrist turns, leaning in; raps it and brings it to her ear, listens with closed eyes and a tilted head; nods and smiles
// when it is right, shakes her head and goes back when not; looks along the cylinder; straightens her back with a hand
// on it; glances at her helpers. The right hand works too: it braces on her apron front while she leans in to
// tune (the comb itself is out of its reach, on her left and low), comes up under her raised left elbow while she listens,
// goes to her chest when the note is right, smooths the apron while she glances, rests on her hip or back otherwise, and
// lifts a little with the bow. Moving to the next tooth she shifts her weight over onto the foot on that side and back.
function createGranny({spec,frames,rand,crew}){
 const sk=grannySkeleton(spec);const {right,fwd,up}=sk;const left=right.clone().negate();
 const xf=makeXf(frames,'granny');
 const machineIn=crew.machineIn;
 // the comb, in her frame
 const teeth=[],toothDown=[];
 for(let i=0;i<4;i++){teeth.push(machineIn('granny',toothPoint(i,1,.018)));toothDown.push(machineIn('granny',toothPoint(i,.55,.018)));}
 const cylL=machineIn('granny',CYL_AXIS[0]),cylR=machineIn('granny',CYL_AXIS[1]);
 // the fork's working set per tooth: lean and twist chosen once so that her left arm reaches the tooth with a bend
 const work=[];
 {const P={lean:0,twist:0,hy:0,hp:0,hr:0,breath:1,handR:V(-.62,1.05,.2),handL:V(.7,1.1,.2),forkAxis:V(0,-1,0),forkSpread:V(1,0,0),forkIn:'L'};
  const ax=V(),hand=V();
  for(let i=0;i<teeth.length;i++){
   let best=null;
   for(let lean=8;lean<=36;lean+=2)for(let tw=-6;tw<=30;tw+=3){
    P.lean=lean;P.twist=tw;sk.solve(P);
    // the stem comes down to the tooth from her side, a little towards her: tines straddle the tooth's tip
    ax.subVectors(teeth[i],sk.shoulderL);ax.y-=.9;ax.normalize();
    hand.copy(teeth[i]).addScaledVector(ax,-sk.forkLen+ .0);
    const d=hand.distanceTo(sk.shoulderL),want=(sk.upperLen+sk.foreLen)*.86;
    const cost=Math.abs(d-want)*4+lean*.004+Math.abs(tw)*.002;
    if(!best||cost<best.cost)best={cost,lean,twist:tw,axis:ax.clone(),hand:hand.clone(),d};
   }
   work.push(best);
  }}
 // she only works the teeth she reaches standing up (a lean of at most 20 degrees; the far ones would need a bow)
 const near=work.map((w,i)=>w.lean<=20?i:-1).filter(i=>i>=0);if(!near.length)near.push(0);
 // channels
 const ch={lean:new Follow(1.1,.9),twist:new Follow(.9,.95),hy:new Follow(1.5,.78),hp:new Follow(1.5,.8),hr:new Follow(1.2,.85),breath:new Follow(1.4,1,0,1),
  handL:new Follow3(1.5,.92),handR:new Follow3(.85,.95),fork:new FollowQ(7)};
 const qForkT=new THREE.Quaternion(),qB=new THREE.Quaternion(),qB2=new THREE.Quaternion(),hipP=sk.hip;
 // elbow hints: the left elbow out to her left and back, the right out to her right and down: never along a reach
 const hintL0=V().copy(left).multiplyScalar(.75).addScaledVector(fwd,-.45).addScaledVector(up,-.35).normalize();
 const hintR0=V().copy(right).multiplyScalar(.75).addScaledVector(fwd,-.25).addScaledVector(up,-.5).normalize();
 const T={lean:4,twist:0,hy:0,hp:0,hr:0,breath:1,handL:V(),handR:V(),forkAxis:V(0,-1,0),forkSpread:V(),gaze:V(),useGaze:true,gazeAdd:{hy:0,hp:0,hr:0},eyes:'open'};
 const pose={lean:4,twist:0,hy:0,hp:0,hr:0,breath:1,handR:V(),handL:V(),forkAxis:V(),forkSpread:V(),forkIn:'L',eyes:'open',hintL:V(),hintR:V()};
 // rest places for the free (right) hand: hanging at her side, on her hip, at the small of her back, on her chest
 const RH={side:V(-.66,1.02,.16),hip:V(-.5,1.36,.12),back:V(-.30,1.42,-.38),chest:V(-.04,1.60,.46),brow:V(-.12,2.62,.48),
  apron:V(.10,1.24,.48),listen:V(.12,1.47,.44)};
 const ear=V(),tmp=V(),tmp2=V(),tmp3=V(),gz=V();
 const blink=blinker(rand,[2.6,7]);
 // state
 const S={act:null,actT:0,actD:0,tooth:0,tempo:1,lastGlance:0,expr:'open',exprUntil:0,lastAct:'',wish:null,caught:null,headSpeed:0,phase:rand()*10,
  rockAt:-9,rockDir:0};
 // moving to another tooth: the weight goes over onto the foot on that side (higher teeth are to her left)
 const toTooth=(i)=>{if(i!==S.tooth){S.rockDir=i>S.tooth?-1:1;S.rockAt=crew.t;S.tooth=i;}};
 // init at work on tooth 0
 const W0=work[0];
 T.lean=W0.lean;T.twist=W0.twist;T.handL.copy(W0.hand).addScaledVector(up,.08);T.forkAxis.copy(W0.axis);T.forkSpread.copy(fwd).cross(W0.axis).normalize();T.handR.copy(RH.side);T.gaze.copy(teeth[0]);
 for(const k of ['lean','twist'])ch[k].reset(T[k]);ch.handL.reset(T.handL);ch.handR.reset(T.handR);aim(T.forkAxis,T.forkSpread,qForkT);ch.fork.reset(qForkT);

 // ---- actions: each sets targets as a function of its own time u (seconds since start)
 const forkOn=(i,lift=0,turn=0)=>{   // fork tines on tooth i (lift: above it), wrist turned by 'turn' degrees about the stem
  const w=work[i];T.lean=w.lean;T.twist=w.twist;T.handL.copy(w.hand).addScaledVector(up,lift);T.forkAxis.copy(w.axis);
  tmp.copy(fwd).cross(w.axis).normalize();tmp2.copy(w.axis).cross(tmp);const c=Math.cos(turn*D2R),s=Math.sin(turn*D2R);T.forkSpread.copy(tmp).multiplyScalar(c).addScaledVector(tmp2,s);};
 const forkAtEar=(tilt)=>{   // the fork upright beside her left ear, tines along her forward
  ear.copy(sk.earL);T.forkAxis.copy(up).addScaledVector(fwd,.15).normalize();T.forkSpread.copy(fwd);
  T.handL.copy(ear).addScaledVector(left,.07).addScaledVector(fwd,.04).addScaledVector(T.forkAxis,-sk.forkLen+.06);
  T.hr=-tilt;};
 const forkLow=()=>{T.forkAxis.set(.25,-1,.25).normalize();T.forkSpread.copy(fwd);T.handL.set(.62,1.05,.22);};
 const look=(p)=>{T.useGaze=true;T.gaze.copy(p);};
 const A={
  // a few seconds on one tooth: small wrist turns, leaning in, now and then a little slide along the tine
  // and every second or so a scrape: the tines slide down the tooth and back, she leans in and her head dips with it;
  // a long tune moves on to the next tooth halfway (the hand travels there through its follower)
  tune:{d:()=>rand.range(2.6,5.2)/S.tempo,start(){toTooth(rand()<.6?S.tooth:near[Math.floor(rand()*near.length)]);this.f=rand.range(1.6,2.4);this.a=rand.range(6,11);this.ph=rand()*6;
    this.sf=rand.range(.75,1.1);this.sph=rand();this.moved=false;this.tilt=rand.range(3,8)*(rand()<.5?-1:1);},
   update(u,d){const w=smooth(u/.5);
    if(!this.moved&&d>3.4/S.tempo&&u>d*.5){this.moved=true;const j=near.indexOf(S.tooth);toTooth(near[(j+1)%near.length]);}
    const p=(u*this.sf*S.tempo+this.sph)%1,sc=p<.45?Math.sin(Math.PI*p/.45)**2:0;   // one scrape per cycle
    forkOn(S.tooth,.07*(1-w)-.055*sc*w,this.a*Math.sin(u*this.f*TAU+this.ph)*w);
    T.lean+=2+1.5*Math.sin(u*.9)+2.2*sc*w;look(teeth[S.tooth]);T.gazeAdd.hr=4+this.tilt*Math.sin(u*.6+this.ph);T.gazeAdd.hp=-4*sc*w;
    // the free hand braces on the apron front, pressing in with each scrape
    T.handR.copy(RH.apron).addScaledVector(fwd,.03*sc*w).addScaledVector(up,-.03*sc*w);T.eyes='open';}},
  // rap the fork on the tooth, bring it to the ear, listen with closed eyes; then nod and smile, or shake the head
  rap:{d(){this.listen=rand.range(1.3,2.4);this.good=S.forceGood||rand()<.66;S.forceGood=false;return (.95+this.listen+1.5)/S.tempo;},start(){this.hit=false;},
   update(u){u*=S.tempo;const L=this.listen;
    if(u<.55){const k=u<.32?smooth(u/.32):1-smooth((u-.32)/.12);forkOn(S.tooth,.11*k,0);look(teeth[S.tooth]);T.eyes='open';if(u>=.44&&!this.hit){this.hit=true;S.rapped=crew.t;}}
    else if(u<.95+L){forkAtEar(12);T.lean=3;T.twist=6;T.useGaze=false;T.hy=14;T.hp=-6;T.eyes=u>1.15?'closed':'open';}
    else{const v=u-.95-L;forkAtEar(this.good?4:8);T.lean=4;T.twist=6;T.useGaze=false;
     if(this.good){T.eyes='happy';T.hy=10;T.hp=-6-10*Math.max(0,Math.sin(Math.min(v,1.1)*TAU*1.8));}
     else{T.eyes='open';T.hp=-4;T.hy=10+13*Math.sin(Math.min(v,1.2)*TAU*1.65)*(1-smooth((v-.9)/.3));}}
    // the free hand: at the apron while she raps, then up flat on the front of her bodice while she listens (holding her
    // breath); a pat on her chest when the note is right; down to the apron again when it is not
    if(u<.7)T.handR.copy(RH.apron);
    else if(u<.95+L)T.handR.copy(RH.listen);
    else if(this.good){const v=u-.95-L;T.handR.copy(RH.chest).addScaledVector(up,.035*Math.max(0,Math.sin(Math.min(v,1.3)*TAU*1.5)));}
    else T.handR.copy(RH.apron);}},
  // look along the cylinder, left end to right end, a hand on her hip
  along:{d:()=>rand.range(2.2,3.4)/S.tempo,start(){},update(u,d){const k=smoother(u/d);T.lean=6;T.twist=10;look(tmp3.copy(cylL).lerp(cylR,.15+.85*k).addScaledVector(up,.25));forkLow();T.handR.copy(RH.hip);T.eyes='open';}},
  // straighten the back: lean back, a hand on the small of her back, a deep breath with closed eyes
  stretch:{d:()=>rand.range(1.8,2.7)/S.tempo,start(){},update(u,d){const k=smooth(u/.5)*(1-smooth((u-d+.6)/.6));T.lean=-7*k+4*(1-k);T.twist=-4*k;T.useGaze=false;T.hy=-6*k;T.hp=14*k;T.hr=-3*k;T.breath=1+.035*Math.sin(Math.PI*clamp(u/d,0,1));forkLow();T.handR.copy(RH.back);T.eyes=u>.5&&u<d-.5?'happy':'open';}},
  // glance at a helper (one of the hammerers or a walker), sometimes with a small nod
  glance:{d:()=>rand.range(1.1,1.9)/S.tempo,start(){this.who=rand.pick(['pinA','pinB','walk','carry','sweep'],[3,3,2,2,1]);this.nod=rand()<.45;},
   update(u){crew.headOf(this.who,'granny',gz);look(gz);if(this.nod&&u>.6&&u<1.1)T.gazeAdd.hp=-7*Math.sin((u-.6)/.5*Math.PI);forkOn(S.tooth,.06,0);T.eyes=this.nod&&u>.6?'happy':'open';
    // the free hand smooths the apron: slow strokes down its front
    const st=Math.max(0,Math.sin(u*TAU*.9));T.handR.copy(RH.apron).addScaledVector(up,.06-.16*st).addScaledVector(right,.05*st);}},
  // caught: she is the last to notice: looks up at the visitor, smiles, bows from the hip, then back to work brisker
  // (she starts while the sprites are still reacting; the bow is over 2.2 s after she starts)
  caught:{d:()=>3.4,start(){},update(u){
    const vis=tmp3.copy(sk.headCentre).add(crew.visitorDir);
    if(u<.6){look(vis);T.lean=2;T.twist=-8;forkOn(S.tooth,.12,0);T.eyes='open';T.handR.copy(RH.apron);}
    else if(u<1.05){look(vis);T.lean=0;T.twist=-14;T.eyes='happy';T.handR.copy(RH.chest);forkLow();}
    else if(u<2.3){T.useGaze=false;const k=smooth((u-1.05)/.4)*(1-smooth((u-1.85)/.4));T.lean=38*k;T.twist=-16;T.hy=-24;T.hp=-20*k;T.hr=0;T.eyes='happy';
     T.handR.copy(RH.chest).addScaledVector(up,.07*k).addScaledVector(fwd,.05*k);forkLow();}
    else{look(vis);T.lean=2;T.twist=-10;T.eyes='happy';T.handR.copy(RH.apron);forkOn(S.tooth,.1,0);}}},
  // a wish: she watches the comb, waits for the answer, raps the comb on it and nods
  wish:{d(){return 99;},start(){this.hit=false;this.end=0;},update(u){
    const w=S.wish;if(!w){this.end=this.end||u;}
    const tHit=w?w.hitAt-crew.t:-1;
    if(!this.end&&(!w||tHit>.45)){forkOn(S.tooth,.05,2*Math.sin(u*9));T.lean+=3;look(teeth[S.tooth]);T.eyes='open';}
    else if(!this.end&&tHit>-.15){const k=tHit>.18?smooth((.45-tHit)/.27):smooth((tHit+.15)/.33);forkOn(S.tooth,.12*k,0);look(teeth[S.tooth]);T.eyes='open';
     if(tHit<=0&&!this.hit){this.hit=true;S.rapped=crew.t;}}
    else{if(!this.end)this.end=u;const v=u-this.end;forkOn(S.tooth,.06,0);T.lean-=4;look(teeth[S.tooth]);T.useGaze=true;T.eyes='happy';T.gazeAdd.hp=-8*Math.max(0,Math.sin(Math.min(v,1.05)*TAU*1.9));
     if(v>1.3)this.done=true;}
    T.handR.copy(S.handRest);}}
 };
 S.handRest=RH.hip;
 function choose(){
  if(S.caught){S.caught=null;return 'caught';}
  if(S.wish)return 'wish';
  const last=S.lastAct;
  const items=['tune','rap','along','stretch','glance'];
  const wts=[last==='tune'?1.5:4,last==='tune'?4:1.2,last==='along'?0:1.1,last==='stretch'?0:.7*(crew.t>8?1:0),last==='glance'?.3:1.6];
  return rand.pick(items,wts);
 }
 function startAct(name){
  const a=A[name];a.done=false;S.act=name;S.lastAct=name;S.actT=0;a.start();S.actD=typeof a.d==='function'?a.d.call(a):a.d;
  // the free hand changes its resting place now and then
  if(name!=='caught'&&rand()<.35)S.handRest=rand.pick([RH.side,RH.hip,RH.back],[1,3,1]);
 }
 startAct('tune');S.actD=rand.range(1,2.5);
 const fig={name:'granny',sk,pose,blink,
  get expr(){return pose.eyes;},
  interrupt(name){if(name==='caught'){S.caught=true;S.actD=Math.min(S.actD,S.actT+.01);}if(name==='wish'&&S.act!=='caught'){S.actD=Math.min(S.actD,S.actT+.01);}},
  setWish(w){S.wish=w;},
  set tempo(v){S.tempo=v;},get tempo(){return S.tempo;},
  get act(){return S.act;},
  rapped:()=>S.rapped,
  step(dt,t){
   S.actT+=dt;const a=A[S.act];
   if(S.actT>=S.actD||a.done){startAct(choose());}
   // targets from the action (gaze additions reset each step)
   T.useGaze=true;T.gazeAdd.hy=T.gazeAdd.hp=T.gazeAdd.hr=0;T.breath=1;T.hr=0;
   A[S.act].update(S.actT,S.actD);
   // the head: aim at the gaze point (relative to the body's own turn and lean), plus small additions
   if(T.useGaze){
    tmp.subVectors(T.gaze,sk.headCentre);const tw=-(ch.twist.y)*D2R;   // undo the body's twist
    const lx=tmp.dot(left),fz=tmp.dot(fwd),cs=Math.cos(tw),sn=Math.sin(tw);const lx2=lx*cs+fz*sn,fz2=-lx*sn+fz*cs;   // about up
    // (the face never turns further from the viewer than the old pictures showed it: head + body turn at most 20 deg
    // away; the comb is then watched with the eyes lowered, as in her 'tune' picture)
    const away=Math.atan2(lx2,Math.max(.05,fz2))/D2R,cap=(S.act==='glance'?36:20)-ch.twist.y;
    T.hy=clamp(away,-55,cap)+T.gazeAdd.hy;
    T.hp=clamp(Math.atan2(tmp.y,Math.hypot(lx2,fz2))/D2R+ch.lean.y*.85,-34,30)+T.gazeAdd.hp-(away>cap?Math.min(10,(away-cap)*.25):0);T.hr+=T.gazeAdd.hr;
   }
   // living drift: weight, a breath that is not a metronome
   const br=Math.sin(t*TAU/(3.6+.4*Math.sin(t*.21))+S.phase);
   const lean=ch.lean.step(dt,T.lean+.8*drift(t,S.phase,.6)),twist=ch.twist.step(dt,T.twist+1.2*drift(t,S.phase+2,.5));
   const hy0=ch.hy.y;
   pose.lean=lean;pose.twist=twist;pose.hy=ch.hy.step(dt,T.hy);pose.hp=ch.hp.step(dt,T.hp+.8*br);pose.hr=ch.hr.step(dt,T.hr);
   pose.breath=ch.breath.step(dt,T.breath)+.006*br;
   // the weight shift on a tooth change: over onto that foot and back in about 1.2 s
   {const v=(t-S.rockAt)/1.2;pose.rock=v>0&&v<1?S.rockDir*2.6*Math.sin(Math.PI*v)**2:0;}
   pose.handL.copy(ch.handL.step(dt,T.handL));
   // the free hand's target is in the body's frame (it rides the body's turn and lean): rest place -> figure frame
   qB.setFromAxisAngle(up,twist*D2R);qB2.setFromAxisAngle(right,-lean*D2R);qB.multiply(qB2);
   const hr=ch.handR.step(dt,tmp2.copy(T.handR).addScaledVector(up,.012*br));pose.handR.copy(hr).sub(hipP).applyQuaternion(qB).add(hipP);
   pose.hintL.copy(hintL0).applyQuaternion(qB);pose.hintR.copy(hintR0).applyQuaternion(qB);
   aim(T.forkAxis,T.forkSpread,qForkT);const qf=ch.fork.step(dt,qForkT);
   pose.forkAxis.set(1,0,0).applyQuaternion(qf);pose.forkSpread.set(0,1,0).applyQuaternion(qf);
   S.headSpeed=Math.abs(pose.hy-hy0)/dt;
   sk.solve(pose);
   blink.step(t,S.headSpeed>90);
   pose.eyes=T.eyes==='happy'?'happy':(T.eyes==='closed'||blink.closed)?'closed':'open';
  },
  // contact shadow (one soft ellipse under her)
  shadows(put){put(0,-.5,2.0,2.8,.75);put(0,-.15,1.2,1.2,.6);}
 };
 return fig;
}

// ================================================================================================ the sprites
const UP=V(0,1,0),NO_OPT={};
function spriteBase({spec,rand,limbs,name}){
 const sk=spriteSkeleton(spec,limbs);
 const pose={C:V(0,.5152,0),yaw:0,tilt:0,roll:0,feet:[V(-.14,0,0),V(.14,0,0)],footYaw:[0,0],hands:[V(-.36,.4,.1),V(.36,.4,.1)],kneeHint:[V(-1,0,.4),V(1,0,.4)],elbowHint:[V(-1,-.3,.3),V(1,-.3,.3)],tool:null,eyes:'open',mouth:'smile'};
 const ch={C:new Follow3(2.2,.75),yaw:new Follow(1.3,.85),tilt:new Follow(1.8,.7),roll:new Follow(1.6,.62),hand0:new Follow3(2,.85),hand1:new Follow3(2,.85),
  knee0:new Follow3(2,1,0,V(-1,0,.4)),knee1:new Follow3(2,1,0,V(1,0,.4)),elbow0:new Follow3(2,1,0,V(-1,-.3,.3)),elbow1:new Follow3(2,1,0,V(1,-.3,.3))};
 // feet: planted, or swinging from 'from' to 'to'
 const feet=[0,1].map(i=>({plant:V(),from:V(),to:V(),s:1,dur:.24,lift:.05,swing:false,lastLand:-9,pos:V(),yaw:0,yawFrom:0,yawTo:0}));
 const plants=[feet[0].plant,feet[1].plant];
 // hands: 'body' targets are offsets in the disc's own frame (u across, up, n out of the face), so a hand moves with the
 // body and never lags through it; 'world' targets are points in the figure's frame (a handle, a roll)
 const T={C:V(0,.5152,0),yaw:0,tilt:0,roll:0,hands:[V(),V()],handMode:['body','body'],knee:[V(-1,0,.4),V(1,0,.4)],elbow:[V(-1,-.3,.3),V(1,-.3,.3)],eyes:'open',mouth:'smile'};
 const bq=new THREE.Quaternion(),bq2=new THREE.Quaternion(),bv=V(),XA=V(1,0,0),ZA=V(0,0,1);let first=true;
 // three-quarter view: the old pictures show every disc turned 20-35 degrees, so its rim (the card's thickness) shows.
 // Whatever a routine asks, the face keeps at least 'showMin' radians off square-on, on the side the routine is turning
 // to ('prefer' when it asks for square-on); the side changes through a follower, so a change of side passes square-on
 // only for a moment.
 const sideF=new Follow(1.6,1,0,1);
 const b={name,sk,pose,ch,feet,plants,T,blink:blinker(rand),tilt0:0,prefer:1,showMin:.42,
  // the stand-in neutral foot places for a body centre and yaw (feet apart along the disc's width)
  neutral(i,C,yaw,apart,out){const s=i?1:-1;return out.set(C.x+Math.cos(yaw)*s*apart/2,0,C.z-Math.sin(yaw)*s*apart/2);},
  // standing steps: a foot that is far from where it should be steps there (one foot at a time)
  advance(dt,t,skip){for(const f of feet)if(f.swing&&f!==skip?.[0]&&f!==skip?.[1]){f.s+=dt/f.dur;if(f.s>=1){f.s=1;f.swing=false;f.plant.copy(f.to);f.lastLand=t;}}},
  stepFeet(dt,t,want,o=NO_OPT){const thresh=o.thresh??.03,dur=o.dur??.24,lift=o.lift??.045,minStance=o.minStance??.12;
   b.advance(dt,t);
   const swinging=feet[0].swing||feet[1].swing;
   // (the feet take turns: the one that stepped last waits unless it is clearly the further off)
   if(!swinging){let best=-1,err=thresh;for(let i=0;i<2;i++){let d=Math.hypot(want[i].x-feet[i].plant.x,want[i].z-feet[i].plant.z)+.05*Math.abs(T.yaw-feet[i].yaw);if(feet[i].lastLand>feet[1-i].lastLand&&d<2.5*thresh)d*=.5;if(d>err&&t-feet[1-i].lastLand>minStance){err=d;best=i;}}
    if(best>=0){const f=feet[best];f.from.copy(f.plant);f.to.copy(want[best]);f.to.y=f.plant.y;f.s=0;f.dur=dur;f.lift=lift;f.swing=true;f.yawFrom=f.yaw;f.yawTo=T.yaw;}}
   // a foot that does not need to move still turns with the body when the body has turned far from it (a small pivot step)

  },
  footPos(i,out){const f=feet[i];if(!f.swing){pose.footYaw[i]=f.yaw;return out.copy(f.plant);}const k=smoother(f.s);out.lerpVectors(f.from,f.to,k);out.y+=f.lift*Math.sin(Math.PI*f.s);
   f.yaw=f.yawFrom+(f.yawTo-f.yawFrom)*k;pose.footYaw[i]=f.yaw;return out;},
  planted(i){return !feet[i].swing;},
  initFeet(C,yaw,apart,y=0){for(let i=0;i<2;i++){b.neutral(i,C,yaw,apart,feet[i].plant);feet[i].plant.y=y;feet[i].swing=false;feet[i].s=1;feet[i].yaw=yaw;}},
  // the springs, then the skeleton; gaze turns the disc (a sprite is all head)
  // a hand target in the disc's frame (current yaw) -> the figure's frame
  bodyPoint(l,out){bq.setFromAxisAngle(UP,pose.yaw);bq2.setFromAxisAngle(XA,-pose.tilt);bq.multiply(bq2);bq2.setFromAxisAngle(ZA,pose.roll);bq.multiply(bq2);return out.copy(l).applyQuaternion(bq).add(pose.C);},
  finish(dt,t){
   const yaw0=pose.yaw;
   const sg=Math.abs(T.yaw)>.05?Math.sign(T.yaw):b.prefer;
   if(first)sideF.reset(sg);
   const side=sideF.step(dt,sg),yT=T.yaw+side*Math.max(0,b.showMin-side*T.yaw);
   if(first){first=false;ch.C.reset(T.C);ch.yaw.reset(yT);ch.tilt.reset(T.tilt);ch.roll.reset(T.roll);ch.hand0.reset(T.hands[0]);ch.hand1.reset(T.hands[1]);
    for(let i=0;i<2;i++){ch['knee'+i].reset(T.knee[i]);ch['elbow'+i].reset(T.elbow[i]);}}
   pose.C.copy(ch.C.step(dt,T.C));pose.yaw=ch.yaw.step(dt,yT);pose.tilt=ch.tilt.step(dt,T.tilt);pose.roll=ch.roll.step(dt,T.roll);
   for(let i=0;i<2;i++){const h=ch['hand'+i].step(dt,T.hands[i]);if(T.handMode[i]==='body')b.bodyPoint(h,pose.hands[i]);else pose.hands[i].copy(h);
    pose.kneeHint[i].copy(ch['knee'+i].step(dt,T.knee[i]));pose.elbowHint[i].copy(ch['elbow'+i].step(dt,T.elbow[i]));}
   for(let i=0;i<2;i++)b.footPos(i,pose.feet[i]);
   b.blink.step(t,Math.abs(pose.yaw-yaw0)/dt>2.4);
   pose.eyes=T.eyes==='open'&&b.blink.closed?'closed':T.eyes;pose.mouth=T.mouth;
   sk.solve(pose);
  },
  // yaw / tilt that turn the face (disc normal) towards a point
  faceTo(p,from,amount=1,out={yaw:0,tilt:0}){const dx=p.x-from.x,dy=p.y-from.y,dz=p.z-from.z;out.yaw=clamp(Math.atan2(dx,dz),-1.25,1.25)*amount;out.tilt=clamp(Math.atan2(dy,Math.hypot(dx,dz)),-.5,.5)*amount*.6;return out;},
  // contact shadows: one soft blob under the body (fainter as it rises) and one under each foot (gone as it lifts)
  // contact shadows, sized for the 12-degree camera (a floor blob shows only a fifth of its depth): a broad soft one under
  // the body, a darker small one under each foot that is down; both fall a little behind the figure (the lamp is in
  // front of them), which also keeps them clear of the brass rail for the figures standing at the front edge
  shadows(put){const C=pose.C,gy=b.groundY(C),hc=C.y-gy-.5152;put(C.x,C.z-.14,.9,1.1,.75*clamp(1-hc*2.5,0,1),0,gy);
   for(let i=0;i<2;i++){const p=pose.feet[i],g=b.groundY(p),h=p.y-g;put(p.x,p.z-.05,.36,.56,.85*clamp(1-h*6,0,1),pose.yaw+pose.footYaw[i],g);}},
  groundY:()=>0
 };
 return b;
}
// a mallet stroke that lands on a point: the head travels on an arc about a pivot near the shoulder and stops on the pin
function strokeRig({P,strike,normal,gripR,upBias=1}){
 const dirC=V().subVectors(strike,P);const L=dirC.length();dirC.normalize();
 const w=V().copy(normal).addScaledVector(UP,upBias).normalize();const axis=V().crossVectors(w,dirC).normalize();
 const perp=V().crossVectors(axis,dirC);   // phi > 0 moves the head along +perp, i.e. into the surface; windups are negative
 const q=new THREE.Quaternion();
 return {P,strike,L,dirC,axis,perp,len:L-gripR,gripR,
  dir(phi,out){return out.copy(dirC).multiplyScalar(Math.cos(phi)).addScaledVector(perp,Math.sin(phi));},
  head(phi,out){return this.dir(phi,out).multiplyScalar(L).add(P);},
  grip(phi,out,extra=0){return this.dir(phi,out).multiplyScalar(gripR+extra).add(P);}};
}
// the stroke's angle through time: windup (anticipation), strike (accelerating, contact exactly at tc), recoil, settle
// (one shared result object: each caller reads it at once; nothing is allocated per step)
const CV={phi:0,k:0,target:0,phase:''};
const cvSet=(phi,phase,k=0,target=0)=>{CV.phi=phi;CV.phase=phase;CV.k=k;CV.target=target;return CV;};
function strokeCurve(t,tc,c){
 const wind=c.wind??.45,up=c.up??-1.9,hold=c.hold??.06,fall=c.fall??.2,rest=c.rest??-.7,bounce=c.bounce??-.42,rec=c.rec??.16;
 const t0=tc-fall-hold-wind;
 if(t<t0)return null;
 if(t<t0+wind)return cvSet(null,'wind',smoother((t-t0)/wind),up);
 if(t<tc-fall)return cvSet(up,'hold');
 // accelerating down to the pin: starts from rest, arrives at full speed with the acceleration already spent (no jerk on contact)
 if(t<tc){const u=(t-(tc-fall))/fall;return cvSet(up*(1-u*u*(3-u)/2),'fall');}
 if(t<tc+rec){const u=(t-tc)/rec;return cvSet(bounce*Math.sin(u*Math.PI/2),'recoil');}
 if(t<tc+rec+.35){const u=(t-tc-rec)/.35;return cvSet(bounce+(rest-bounce)*smooth(u),'settle');}
 return null;
}

// ------------------------------------------------------------------------------------------------ the hammerers
// pinA stands on top of the cylinder with a short mallet; pinB stands on the ladder at the geared end with a long one.
// Each holds the mallet in the hand on its own side (as in their old pictures): a second hand on the handle would have to
// reach across the face. The free hand rides at the side and lifts with the swing. They strike on the cylinder's beat: wind up, strike, recoil, look at the result;
// sometimes two quick taps; a typed letter makes the nearest free one strike at once with a shortened wind-up.
function createHammerer({spec,frames,rand,crew,which}){
 const A=which==='pinA';
 const name=which;
 const b=spriteBase({spec,rand,name,limbs:A?{legA:.135,legB:.135,armA:.14,armB:.14}:{legA:.128,legB:.128,armA:.24,armB:.24}});
 const {pose,T,sk}=b;
 const strikeL=crew.machineIn(name,A?STRIKE_A:STRIKE_B);
 const pinTop=crew.machineIn(name,A?cylPoint(1.38,66,CYL.r+CYL.pin):cylPoint(CYL.x1-.30,14,CYL.r+CYL.pin));
 const surf=crew.machineIn(name,A?cylPoint(1.38,66,CYL.r):cylPoint(CYL.x1-.30,14,CYL.r));
 const normal=V().subVectors(pinTop,surf).normalize();
 // the cylinder in this frame (axis line and radius), for footing and for the clearance checks
 const ax0=crew.machineIn(name,CYL_AXIS[0]),ax1=crew.machineIn(name,CYL_AXIS[1]);const cylR=CYL.r*frames.cylinder.k/frames[name].k;
 const cd=V().subVectors(ax1,ax0).normalize(),cp=V();
 const cylY=(x,z)=>{let lo=ax0.y-2,hi=ax0.y+2;for(let i=0;i<40;i++){const y=(lo+hi)/2;cp.set(x,y,z).sub(ax0);const al=cp.dot(cd);const r=Math.sqrt(Math.max(0,cp.lengthSq()-al*al));if(r>cylR&&y>ax0.y)hi=y;else lo=y;}return (lo+hi)/2;};
 b.cyl={ax0,ax1,r:cylR};
 // stance: pinA's feet on the cylinder's top (each at its own height), pinB's on the ladder's top
 const yaw0=A?-.42:-.44,apart=A?.24:.26;
 const C0=V(A?-.03:0,0,A?.01:0);
 b.initFeet(C0,yaw0,apart,0);
 if(A)for(const f of b.feet)f.plant.y=cylY(f.plant.x,f.plant.z);
 b.groundY=p=>A?cylY(p.x,p.z):0;
 const stand=V(C0.x,(b.feet[0].plant.y+b.feet[1].plant.y)/2+.5152-.006,C0.z);
 const n0=V(Math.sin(yaw0),0,Math.cos(yaw0)),u0=V(Math.cos(yaw0),0,-Math.sin(yaw0));
 // the stroke rig: a pivot just in front of the striking shoulder; the mallet's head on an arc that ends on the pin
 const sh=V().copy(stand).addScaledVector(u0,-spec.sprite.shoulder.side).addScaledVector(UP,-spec.sprite.shoulder.down);
 const pivot=sh.clone().addScaledVector(n0,A?.13:.18).addScaledVector(UP,A?-.03:.02).addScaledVector(u0,A?.02:.04);
 const rig=strokeRig({P:pivot,strike:strikeL,normal,gripR:A?.15:.17,upBias:A?.7:1.6});
 const params=A?{wind:.42,up:-2.0,hold:.05,fall:.23,rest:-.95,bounce:-.38,rec:.15}:{wind:.5,up:-1.7,hold:.06,fall:.24,rest:-.9,bounce:-.34,rec:.17};
 const tool={kind:'mallet',hand:0,dir:V(),side:rig.axis.clone(),len:rig.len};
 pose.tool=tool;
 T.C.copy(stand);T.yaw=yaw0;T.handMode[0]='world';T.handMode[1]='body';b.prefer=-1;
 T.elbow[0].set(-1,-.55,.3);T.elbow[1].set(1,-.6,.3);T.knee[0].set(-1,.1,.5);T.knee[1].set(1,.1,.5);
 const phiF=new Follow(2.2,.9,0,params.rest);
 const S={tc:-9,curve:null,burst:0,rest:rand.range(.4,2),lookUntil:-9,letter:false,windTc:-1,windFrom:params.rest,struck:-9,phase:rand()*9,react:null,watch:0,watchWho:'granny',tc2:0,dbl:false};
 const tmp=V(),tmp2=V(),tmp3=V(),fc={yaw:0,tilt:0},freeL=V();
 b.strikePoint=strikeL;b.rig=rig;
 const fig={name,sk,pose,b,blink:b.blink,
  free:()=>crew.t>S.tc+params.rec&&!S.react,
  strikeNow(){if(crew.t<S.tc+params.rec)return false;S.letter=true;S.tc=crew.t+.34;S.curve={wind:.15,up:-1.2,hold:0,fall:.16,rest:params.rest,bounce:params.bounce,rec:params.rec};S.lookUntil=S.tc+.6;return true;},
  react(r){S.react=r;},
  get striking(){return !!(S.curve&&crew.t>S.tc-1&&crew.t<S.tc+.6);},
  dbg(){const c=S.curve?strokeCurve(crew.t,S.tc,S.curve):null;return (c?c.phase:'-')+' '+(crew.t-S.tc).toFixed(3)+(S.react?' react':'');},
  step(dt,t){
   const tempo=crew.tempo;
   // the next stroke, on the cylinder's beat (a grid of 4 pictures), as soon as the last one has recoiled
   if(t>S.tc+params.rec+.02&&!S.react){
    if(S.burst<=0&&t>=S.rest)S.burst=Math.round(rand.range(2,4.6));
    if(S.burst>0&&t>=S.rest&&!S.tc2){
     const k=Math.min(1.6,tempo),cur={...params,wind:params.wind/Math.sqrt(k),fall:params.fall/Math.pow(k,.25)};
     S.tc=crew.nextBeat(t+cur.wind+cur.hold+cur.fall+.03,A?0:2,4);S.curve=cur;S.burst--;S.letter=false;
     if(S.burst<=0){S.rest=S.tc+rand.range(1.3,3.4)/tempo;S.lookUntil=S.tc+rand.range(.8,1.5);}
     else if(rand()<.2)S.dbl=true;
    }
   }
   // a quick second tap after a stroke
   if(S.tc2&&t>=S.tc2-.28){S.tc=S.tc2;S.tc2=0;S.curve={wind:.14,up:-.7,hold:0,fall:.13,rest:params.rest,bounce:-.26,rec:.12};}
   // the stroke angle: an explicit curve during a stroke, a follower at rest
   let phi;const cv=S.curve?strokeCurve(t,S.tc,S.curve):null;
   if(cv){
    if(cv.phase==='wind'){if(S.windTc!==S.tc){S.windTc=S.tc;S.windFrom=phiF.y;}phi=S.windFrom+(cv.target-S.windFrom)*cv.k;}else phi=cv.phi;
    if(cv.phase==='recoil'&&S.struck<S.tc){S.struck=S.tc;crew.onStrike?.(name,S.tc);if(S.dbl){S.dbl=false;S.tc2=S.tc+.42;}}
    phiF.reset(phi);
   }else phi=phiF.step(dt,(S.react?params.rest-.2:params.rest)+.08*drift(t,S.phase,.7));
   if(phi>0)phi=0;   // the head never goes past the pin
   // the mallet and the hand(s) on it
   rig.dir(phi,tool.dir);tool.len=rig.len;
   rig.grip(phi,T.hands[0]);
   // body: leans back on the wind-up, through the stroke, recoils; looks at the pin, at the result, or round
   const swing=clamp(-phi/2,0,1),fall=cv&&(cv.phase==='fall'||cv.phase==='recoil');
   const rec=cv&&cv.phase==='recoil'?Math.sin(clamp((t-S.tc)/S.curve.rec,0,1)*Math.PI):0;
   T.C.copy(stand);T.C.y+=.01*drift(t,S.phase+1,.8)+.022*swing-.028*rec;T.C.addScaledVector(u0,(A?.025:-.03)*swing+.01*drift(t,S.phase+3,.5));
   const lookAt=(cv||t<S.lookUntil)?strikeL:S.watch?crew.headOf(S.watchWho,name,tmp3):tmp3.copy(strikeL).addScaledVector(UP,.35);
   b.faceTo(lookAt,T.C,.55,fc);
   T.yaw=yaw0+clamp(fc.yaw-yaw0,-.55,.55)*.7;T.tilt=fc.tilt+(fall?-.1:.05*swing);
   T.roll=(A?-.09:.13)*swing+(A?.05:-.06)*rec+.025*drift(t,S.phase+5,.4);
   freeL.set(.37+.04*swing,-.15+(A?.12:.09)*swing+.01*drift(t,S.phase,1.3),.09+.03*swing);T.hands[1].copy(freeL);
   b.showMin=S.react?.26:.42;
   T.eyes=(t<S.lookUntil&&t>S.tc+.3)?'happy':'open';T.mouth=cv&&cv.phase==='fall'?'o':'smile';
   if(!cv&&t>S.lookUntil&&!S.watch&&rand()<dt*.14){S.watch=t+rand.range(.9,1.8);S.watchWho=rand.pick(A?['granny','pinB','walk','sweep']:['granny','pinA','walk','carry'],[3,2,1,1]);}
   if(S.watch&&t>S.watch)S.watch=0;
   // caught: turn to the visitor
   if(S.react){const r=S.react,u=t-r.at;if(u>0){b.faceTo(tmp2.copy(T.C).add(crew.visitorDir),T.C,1,fc);const k=smooth(u/.35)*(1-smooth((u-r.hold)/.5));T.yaw+=(fc.yaw-T.yaw)*k;T.tilt+=(fc.tilt+.1-T.tilt)*k;T.mouth=u<.9?'o':'grin';if(u>r.hold+.6)S.react=null;}}
   b.stepFeet(dt,t,b.plants);
   b.ch.hand1.set(1.5,.7);
   b.finish(dt,t);
   // the hands on the handle are exact
   pose.hands[0].copy(T.hands[0]);sk.solve(pose);
  },
  shadows(put){b.shadows(put);}
 };
 return fig;
}

// ------------------------------------------------------------------------------------------------ the walkers
// Real walking: two feet, planted while the body passes over them (the stride is tied to the distance gone), a swing
// with a lift, a bob, arms swinging against the legs; turning is a real turn about the vertical (feet step round);
// pauses to watch the cylinder or each other; a small nod when passing the other walker.
function createWalker({spec,frames,rand,crew,which}){
 const carry=which==='carry';
 const name=which;
 const b=spriteBase({spec,rand,name,limbs:carry?{legA:.15,legB:.15,armA:.22,armB:.22}:{legA:.15,legB:.15,armA:.11,armB:.11}});
 const {pose,T,sk}=b;
 const lane=carry?[-1.10,.66]:[-.80,1.18];
 const HALF=.08,CYCLE=4*HALF,APART=.28,LIFT=.07,BOB=.015,GAMMA=30*D2R,GAMMA_WALK=52*D2R;   // three-quarter standing; walking shows more of the side
 const S={x:carry?.3:-.55,dir:carry?-1:1,v:0,phi:0,target:0,state:'stand',until:rand.range(.5,2),look:null,lookUntil:0,nodUntil:-9,phase:rand()*9,react:null,stopAt:null,air:0,wk:0};
 const C=V(S.x,.5152,0);
 // the body is carried by the walk itself (the feet are placed for where it is): its follower must not trail behind
 b.ch.C.set(5,.9);
 const yawFor=d=>d*(GAMMA+(GAMMA_WALK-GAMMA)*S.wk);
 T.yaw=yawFor(S.dir);T.C.copy(C);
 b.initFeet(C,T.yaw,APART);
 const gait=[0,1].map(()=>({sw:false,ph0:0,ph1:0,to:V()}));
 const footHome=i=>{b.neutral(i,C,T.yaw,APART,nh);return Math.hypot(nh.x-b.feet[i].plant.x,nh.z-b.feet[i].plant.z)<.04;};
 const roll=V(),rollF=new Follow3(2.4,.5),rollL=V(),tmp=V(),tmp2=V(),fc={yaw:0,tilt:0},n0=V(),n1=V(),nh=V(),pageX=V(),standWant=[n0,n1],standOpts={dur:.24,lift:.05,thresh:.035};
 const tool=carry?{kind:'tape',centre:V(),axis:V(1,0,0)}:{kind:'mallet',hand:1,dir:V(.2,1,.05).normalize(),side:V(0,0,1),len:.26};
 pose.tool=tool;
 if(carry){T.handMode[0]=T.handMode[1]='world';rollL.set(0,spec.sprite.radius+.16,.05);b.bodyPoint(rollL,roll);rollF.reset(roll.copy(C).add(rollL));}
 T.elbow[0].set(-1,carry?-.05:-.3,carry?-.05:.4);T.elbow[1].set(1,carry?-.05:-.3,carry?-.05:.4);
 const pick=()=>{const [lo,hi]=lane;const far=S.dir>0?lo:hi;if(rand()<.6)return far+(S.dir>0?rand.range(0,.15):-rand.range(0,.15));return rand.range(lo+.2,hi-.2);};
 const xOnPage=(f)=>f.S.x*frames[f.name].k+frames[f.name].origin.dot(frames[f.name].R);
 const fig={name,sk,pose,b,blink:b.blink,S,
  get x(){return S.x;},
  react(r){S.react=r;},
  step(dt,t){
   const tempo=crew.tempo;
   const other=crew.figs[carry?'walk':'carry'];
   // ---- decide
   // (a walk only sets off with both feet down where they belong)
   const settled=!b.feet[0].swing&&!b.feet[1].swing&&footHome(0)&&footHome(1);
   if(S.state==='stand'&&t>=S.until&&!S.react&&settled){
    const tgt=pick(),d=Math.sign(tgt-S.x)||1;
    if(d!==S.dir){S.state='turn';S.dir=d;S.until=t+.8/Math.min(tempo,1.4);S.look=null;S.turnT0=t;S.turnFrom=pose.yaw;S.wk=0;}
    // the walk starts with both feet down side by side: that is the middle of one foot's stance and the other's swing
    else{S.state='walk';S.target=tgt;S.look=null;S.phi=Math.floor(S.phi)+.25;}
   }
   if(S.state==='turn'&&t>=S.until){S.state='stand';S.until=t+rand.range(.1,.5);}
   // ---- move: accelerate, cruise, brake so that the stop falls on a foot's landing (both feet down)
   const vmax=.44*Math.min(1.5,tempo),acc=1.3;
   if(S.state==='walk'){
    if(S.stopAt===null){
     const brake=S.v*S.v/(2*acc),rem=(S.target-S.x)*S.dir;
     if(S.react||rem<=brake+.02){const need=brake/CYCLE;let k=Math.ceil((S.phi+need)*2-1e-6)/2;if(k-S.phi<.03)k+=.5;S.stopAt=k;}
    }
    if(S.stopAt!==null){
     const remD=(S.stopAt-S.phi)*CYCLE;
     S.v=Math.max(Math.min(S.v,Math.sqrt(Math.max(0,2*acc*remD))),Math.min(.05,remD/dt));
    }else S.v=Math.min(vmax,S.v+acc*dt);
    let dx=S.v*dt;
    if(S.stopAt!==null)dx=Math.min(dx,(S.stopAt-S.phi)*CYCLE);
    S.phi+=dx/CYCLE;S.x+=dx*S.dir;
   }
   C.x=S.x;
   // how much of the side shows: with the speed while walking; after a stop it eases back only while both feet are down
   if(S.state==='walk')S.wk=Math.max(S.wk,Math.min(1,S.v/.3));else if(!b.feet[0].swing&&!b.feet[1].swing&&footHome(0)&&footHome(1))S.wk=Math.max(0,S.wk-dt*.6);
   T.yaw=yawFor(S.dir);b.prefer=S.dir;b.showMin=S.react?.26:.42;
   // a turn about is a ramp of the body's turn the feet can step round with (not a snap to the other side)
   if(S.state==='turn'){const k=smoother((t-S.turnT0)/Math.max(.1,S.until-S.turnT0));T.yaw=S.turnFrom+(T.yaw-S.turnFrom)*k;}
   let walking=S.state==='walk';
   // ---- feet: distance-driven while walking, standing steps otherwise
   if(walking){
    // a standing step still in the air when the walk begins finishes on its own timing
    for(let i=0;i<2;i++)if(b.feet[i].swing&&!gait[i].sw)b.advance(dt,t,[b.feet[1-i],null]);
    for(let i=0;i<2;i++){
     const g=gait[i],f=b.feet[i],q=((S.phi+.5*i)%1+1)%1;
     if(!g.sw&&!f.swing&&q>=.5&&q<.97&&(S.stopAt===null||S.phi+(1-q)<=S.stopAt+1e-6)){
      g.sw=true;g.ph0=S.phi;g.ph1=S.phi+(1-q);
      b.neutral(i,tmp.set(S.x+(g.ph1-S.phi)*CYCLE*S.dir,0,0),T.yaw,APART,g.to);g.to.x+=HALF*S.dir;g.to.y=0;
      f.swing=true;f.from.copy(f.plant);f.to.copy(g.to);f.lift=LIFT;f.s=0;f.yawFrom=f.yaw;f.yawTo=T.yaw;}
     if(g.sw){f.s=clamp((S.phi-g.ph0)/Math.max(1e-6,g.ph1-g.ph0),0,1);if(f.s>=1-1e-6){g.sw=false;f.swing=false;f.s=1;f.plant.copy(g.to);f.lastLand=t;}}
    }
    // the stop (on a landing): both feet are down now
    if(S.stopAt!==null&&S.phi>=S.stopAt-1e-7){S.v=0;S.phi=S.stopAt;S.stopAt=null;S.state='stand';walking=false;
     for(let i=0;i<2;i++){const g=gait[i],f=b.feet[i];if(g.sw){g.sw=false;f.swing=false;f.s=1;f.plant.copy(g.to);f.lastLand=t;}}
     S.until=t+(S.react?0:rand.range(.6,2.4)/tempo);
     if(!S.react){const r=rand();S.look=r<.38?'cylinder':r<.6?'other':r<.72?'stretch':null;S.lookUntil=S.until;}}
   }else{
    for(let i=0;i<2;i++)if(gait[i].sw){gait[i].sw=false;}
    if(!S.jumping){const y=b.pose.yaw*.5+T.yaw*.5;b.neutral(0,C,y,APART,n0);b.neutral(1,C,y,APART,n1);standOpts.dur=.24/Math.min(tempo,1.4);b.stepFeet(dt,t,standWant,standOpts);}
   }
   // ---- body: bob with the steps, lean into the way
   const bob=BOB*(Math.cos(4*Math.PI*S.phi)-1)*.5*Math.min(1,S.v/.25);
   T.C.set(S.x,.5152+bob+.006*drift(t,S.phase,.6),0);
   T.roll=walking?-S.dir*.05*(S.v/.44):.02*drift(t,S.phase+2,.4);T.tilt=0;
   T.eyes='open';T.mouth='smile';
   if(S.state==='stand'&&S.look&&t<S.lookUntil){
    const base=yawFor(S.dir);
    if(S.look==='cylinder'){b.faceTo(crew.cylAt(name,tmp),T.C,.7,fc);T.yaw=base+clamp(fc.yaw-base,-.32,.32);T.tilt=fc.tilt;}
    else if(S.look==='other'){crew.headOf(carry?'walk':'carry',name,tmp);b.faceTo(tmp,T.C,.8,fc);T.yaw=base+clamp(fc.yaw-base,-.32,.32);T.tilt=fc.tilt;T.eyes='happy';}
    else if(S.look==='stretch'){const u0=t-(S.lookUntil-1.3),k=smooth(u0/.4)*smooth((S.lookUntil-t)/.4);T.C.y+=.035*k;T.eyes=k>.5?'happy':'open';}
   }
   // a small nod when passing the other walker going the other way
   if(other&&walking&&t>S.nodUntil+3&&other.S.dir!==S.dir&&Math.abs(xOnPage(other)-xOnPage(fig))<.3)S.nodUntil=t+.7;
   if(t<S.nodUntil){const u=1-(S.nodUntil-t)/.7;T.tilt-=.22*Math.sin(Math.PI*u);T.eyes='happy';}
   // caught (the first to notice gives a small jump: a crouch, both feet leave the floor straight up, a landing)
   S.air=0;S.bodyDip=0;S.jumping=false;
   if(S.react){const r=S.react,u=t-r.at;
    if(u>0&&!walking){
     b.faceTo(tmp2.copy(T.C).add(crew.visitorDir),T.C,1,fc);const k=smooth(u/.3)*(1-smooth((u-r.hold)/.5));T.yaw+=(fc.yaw-T.yaw)*k;T.tilt+=(fc.tilt+.1-T.tilt)*k;
     T.eyes=r.first&&u<r.hold?'wide':'open';T.mouth=u<1?'o':'grin';
     // (the jump starts when both feet are down, counted from then: a walker caught mid-stride stops first)
     if(r.first&&r.jumpAt===undefined&&!b.feet[0].swing&&!b.feet[1].swing&&u<1.2)r.jumpAt=t;
     if(r.first&&r.jumpAt!==undefined&&t-r.jumpAt<.65){const h=t-r.jumpAt;S.jumping=true;
      if(h>0&&h<.16)S.bodyDip=-.03*Math.sin(h/.16*Math.PI);
      else if(h>=.16&&h<.46)S.air=.07*Math.sin(Math.PI*(h-.16)/.3);
      else if(h>=.46&&h<.6)S.bodyDip=-.02*Math.sin((h-.46)/.14*Math.PI);}
     if(u>r.hold+.6){S.react=null;S.until=t+rand.range(.3,.9);}
    }
   }
   // ---- hands (in the disc's frame)
   const sw=walking?Math.sin(TAU*S.phi):0;
   if(carry){
    rollL.set(0,spec.sprite.radius+.16+.006*Math.sin(TAU*2*S.phi+.8),.05);
    b.bodyPoint(rollL,roll);roll.y+=S.air+S.bodyDip;const r=rollF.step(dt,roll);
    tool.centre.copy(r);tool.axis.set(Math.cos(pose.yaw),0,-Math.sin(pose.yaw));
    for(let i=0;i<2;i++){const s=i?1:-1;T.hands[i].copy(r).addScaledVector(tool.axis,s*.20).add(tmp.set(Math.sin(pose.yaw)*.07,-.13,Math.cos(pose.yaw)*.07));}
   }else{
    T.hands[1].set(.33-.03*sw,-.13,.125);
    T.hands[0].set(-.33+.06*sw*S.dir,-.17+.02*Math.abs(sw),.10);
    // the mallet stands up from the hand, tilted outwards and forwards in the disc's own frame (its head clear of the rim)
    tmp2.set(.22+.05*sw,1,.32).normalize();b.bodyPoint(tmp2,tool.dir).sub(pose.C);tool.side.set(-Math.sin(pose.yaw),0,-Math.cos(pose.yaw));
   }
   b.ch.hand0.set(carry?3:2.2,.75);b.ch.hand1.set(carry?3:2.6,.8);
   T.knee[0].set(S.dir*.6,0,.6);T.knee[1].set(S.dir*.6,0,.6);
   b.finish(dt,t);
   const jy=S.air+S.bodyDip;
   if(jy){for(let i=0;i<2;i++){if(S.air)pose.feet[i].y=b.feet[i].plant.y+S.air;if(T.handMode[i]==='body')pose.hands[i].y+=jy;}pose.C.y+=jy;}
   if(carry||jy){if(carry){pose.hands[0].copy(T.hands[0]);pose.hands[1].copy(T.hands[1]);}sk.solve(pose);}
  },
  shadows(put){b.shadows(put);}
 };
 return fig;
}

// ------------------------------------------------------------------------------------------------ the sweeper
// Broom strokes with both hands on the handle low in front of the body, both below the mouth (an arm never crosses the
// face), the bristles out to her right on the floor; the weight shifts with each stroke. Rests leaning on the upright
// broom held in the right hand, the left hand on the hip.
function createSweeper({spec,frames,rand,crew}){
 const name='sweep';
 const b=spriteBase({spec,rand,name,limbs:{legA:.145,legB:.145,armA:.22,armB:.22}});
 const {pose,T,sk}=b;
 const yaw0=.42,C0=V(0,.5152,0);
 b.initFeet(C0,yaw0,.27);T.C.copy(C0);T.yaw=yaw0;T.handMode[0]=T.handMode[1]='world';b.prefer=1;b.showMin=.45;
 // elbows out and down
 T.elbow[0].set(-.8,-.9,.35);T.elbow[1].set(.8,-.9,.35);
 const tool={kind:'broom',head:V(),top:V(),face:V(0,0,1)};pose.tool=tool;
 const HANDLE=1.05,HALFGRIP=.105;
 const gF=new Follow3(2.6,.9),dF=new Follow3(2.6,.9),leanF=new Follow(.95,1);
 const S={state:'sweep',until:rand.range(2.5,4),stroke:0,f:rand.range(.9,1.2),phase:rand()*9,react:null,lookWho:'walk'};
 const tmp=V(),tmp2=V(),fc={yaw:0,tilt:0},G=V(),D=V(),Gw=V(),Dw=V(),hip=V(),hipW=V();
 let first=true;
 const fig={name,sk,pose,b,blink:b.blink,S,
  react(r){S.react=r;},
  step(dt,t){
   const tempo=crew.tempo;
   if(t>=S.until&&!S.react){
    if(S.state==='sweep'){S.state=rand()<.65?'lean':'look';S.until=t+rand.range(1.6,3.4)/tempo;S.lookWho=rand.pick(['walk','carry','pinB','granny'],[2,2,1,1]);}
    else{S.state='sweep';S.until=t+rand.range(2.6,5.5)/tempo;S.f=rand.range(.85,1.25);}
   }
   T.eyes='open';T.mouth='smile';
   // (a visitor's look stops the sweeping only shortly before she turns to it)
   const reacting=!!S.react&&t>=S.react.at-.45,sweeping=S.state==='sweep'&&!reacting;
   const lean=leanF.step(dt,sweeping?0:1),sa=1-lean;
   const ph=S.stroke*TAU,s=Math.sin(ph),c=Math.cos(ph);
   // (the strokes slow to a stop and start again, they do not freeze in mid-swing)
   S.sp=(S.sp??0)+((sweeping?S.f*Math.min(1.5,tempo):0)-(S.sp??0))*Math.min(1,dt*3.5);S.stroke+=dt*S.sp;
   // the grip's middle and the handle's direction in the disc's frame (u across, up, n out of the face)
   // sweeping: low in front, the handle sloping down to her right; resting: the broom upright at her right side
   G.set(-.03+.055*s,-.31+.012*c,.16).multiplyScalar(sa).addScaledVector(tmp.set(.30,-.13,.15),lean);
   D.set(.86+.06*s,-.48-.05*c,-.12).normalize().multiplyScalar(sa).addScaledVector(tmp.set(.06,-1,.02),lean).normalize();
   T.C.set(.035*s*sa+.03*lean,.5152-.012*Math.abs(c)*sa-.008*lean,0);T.roll=-.07*s*sa-.05*lean;T.yaw=yaw0+.06*s*sa+.04*lean;
   T.tilt=(-.08+.03*c)*sa+(-.05+.02*drift(t,S.phase,.5))*lean;
   if(!sweeping&&S.state==='look'&&!S.react){crew.headOf(S.lookWho,name,tmp);b.faceTo(tmp,T.C,.7,fc);T.yaw=yaw0+clamp(fc.yaw-yaw0,-.3,.5);T.tilt=fc.tilt;}
   else if(!sweeping&&!S.react&&lean>.6)T.eyes='happy';
   if(S.react){const r=S.react,u=t-r.at;if(u>0){b.faceTo(tmp2.copy(T.C).add(crew.visitorDir),T.C,1,fc);const k=smooth(u/.35)*(1-smooth((u-r.hold)/.5));T.yaw+=(fc.yaw-T.yaw)*k;T.tilt+=(fc.tilt+.1-T.tilt)*k;T.mouth=u<1?'o':'grin';if(u>r.hold+.6){S.react=null;S.until=t+rand.range(.4,1.2);}}}
   b.showMin=reacting?.26:.45;
   // into the figure's frame (the disc's current turn), smoothed; the bristles where the handle meets the floor
   b.bodyPoint(G,tmp);b.bodyPoint(tmp2.copy(G).add(D),Dw);Dw.sub(tmp);
   if(first){first=false;gF.reset(tmp);dF.reset(Dw);}
   Gw.copy(gF.step(dt,tmp));Dw.copy(dF.step(dt,Dw)).normalize();
   const down=Math.min(-.2,Dw.y),reach=-Gw.y/down;
   tool.head.copy(Gw).addScaledVector(Dw,reach);tool.head.y=0;tool.top.copy(tool.head).addScaledVector(Dw,-HANDLE);tool.face.set(Math.sin(pose.yaw),0,Math.cos(pose.yaw));
   // the right hand on the lower part of the handle (to her right), the left on the upper part (still below the mouth);
   // at rest the right hand holds the broom alone and the left goes to the hip
   T.hands[1].copy(Gw).addScaledVector(Dw,HALFGRIP*sa);
   hip.set(-.37,-.17,.08);b.bodyPoint(hip,hipW);
   // (between the two, the left hand travels low and out in front, clear of the face and the disc)
   const kl=smooth(lean),arc=4*kl*(1-kl);
   // (up the handle from the middle, but never above the mouth's lower edge when the handle stands steep)
   const up0=-Dw.dot(sk.upAxis),kk=Math.min(HALFGRIP,.085/Math.max(.2,up0));
   T.hands[0].copy(Gw).addScaledVector(Dw,-kk).lerp(hipW,kl);
   if(arc>0){tmp.set(0,-.07*arc,.13*arc);b.bodyPoint(tmp,tmp2);T.hands[0].add(tmp2).sub(pose.C);}
   b.stepFeet(dt,t,b.plants);
   b.finish(dt,t);
   pose.hands[0].copy(T.hands[0]);pose.hands[1].copy(T.hands[1]);sk.solve(pose);
  },
  shadows(put){b.shadows(put);put(tool.head.x,tool.head.z+.02,.3,.36,.5,0,0);}
 };
 return fig;
}

// ------------------------------------------------------------------------------------------------ the sleeper
// Sitting on the floor, knees up, hands in the lap: slow breaths, a twitch now and then; a loud event (a strike for a
// letter, a wish, the visitor) opens her eyes for a moment and lifts her a little, then back to sleep.
function createSleeper({spec,frames,rand,crew}){
 const name='sleep';
 const b=spriteBase({spec,rand,name,limbs:{legA:.13,legB:.13,armA:.13,armB:.13}});
 const {pose,T,sk}=b;
 const SR=spec.sprite.radius;
 const lean0=.20;
 const S={phase:rand()*9,twitch:-9,twWho:0,wake:-9,breath:rand.range(3.6,4.4)};
 // (turned three-quarter like the others; the feet are laid out for that turn)
 const yaw0=.42;b.prefer=1;b.showMin=.38;
 {const c=Math.cos(yaw0-.15),sn=Math.sin(yaw0-.15),Z=-.02;for(const [i,x,z] of [[0,-.13,.19],[1,.13,.20]])b.feet[i].plant.set(x*c+(z-Z)*sn,0,Z-x*sn+(z-Z)*c);}
 b.feet[0].yaw=b.feet[1].yaw=yaw0;
 T.knee[0].set(-.3,1,.2);T.knee[1].set(.3,1,.2);T.elbow[0].set(-1,-.2,.3);T.elbow[1].set(1,-.2,.3);
 const fig={name,sk,pose,b,blink:b.blink,
  disturb(t){if(t>S.wake+3)S.wake=t+rand.range(.2,.5);},
  step(dt,t){
   const br=Math.sin(t*TAU/S.breath+S.phase);
   if(rand()<dt*.08&&t>S.twitch+3){S.twitch=t;S.twWho=rand.pick([0,1,2,3],[2,2,1,1]);}
   const tw=t-S.twitch<.35?Math.sin((t-S.twitch)/.35*Math.PI):0;
   const awake=t>S.wake&&t<S.wake+1.4,aw=awake?smooth((t-S.wake)/.25)*(1-smooth((t-S.wake-1.0)/.4)):0;
   T.tilt=lean0+.03*br+.12*aw;T.yaw=yaw0+.06*aw;T.roll=.04+.015*drift(t,S.phase,.3)+(S.twWho===3?.05*tw:0);
   // the rim's lowest point rests on the floor (the disc leans back about it)
   const tilt=b.ch.tilt.y;T.C.set(0,SR*Math.cos(tilt)+.004+.01*aw,-SR*Math.sin(tilt)*.0-.02);
   T.hands[0].set(-.25,-.21+.012*br+(S.twWho===0?.03*tw:0),.12);T.hands[1].set(.25,-.21+.012*br+(S.twWho===1?.03*tw:0),.13);
   T.knee[1].set(.3+(S.twWho===2?.5*tw:0),1,.2);
   T.eyes=aw>.4?'open':'closed';T.mouth='smile';
   b.ch.hand0.set(1.6,.9);b.ch.hand1.set(1.6,.9);
   b.finish(dt,t);
  },
  shadows(put){put(0,.06,.95,.9,.62,0,0);}
 };
 return fig;
}

// ================================================================================================ the crew
export function createCrewActs({frames,spec,machineIn,seed=7}){
 const rand=rng(seed);
 const crew={t:0,tempo:1,figs:{},machineIn,visitorDir:V(0,.208,.978).multiplyScalar(30),
  cyl:{phase:0,rate:10,nudge:0},
  // the next cylinder beat (every 'every' pictures, offset 'off') at or after time t
  nextBeat(t,off=0,every=8){const c=crew.cyl,ph=c.phase+(t-crew.t)*c.rate;const k=Math.ceil((ph-off)/every)*every+off;return crew.t+(k-c.phase)/c.rate;},
  // a figure's head point seen from another figure
  headOf(who,from,out){const f=crew.figs[who];if(!f)return out.set(0,1,2);const p=f.name==='granny'?f.sk.headCentre:f.sk.centre;return xf[from].local(f.name,p,out);},
  cylAt(from,out){return machineIn(from,crew._cylMid,out);},
  _cylMid:V().addVectors(CYL_AXIS[0],CYL_AXIS[1]).multiplyScalar(.5).add(V(0,0,.3))
 };
 const xf={};for(const n of ['granny','pinA','pinB','walk','carry','sweep','sleep'])xf[n]=makeXf(frames,n);
 const F=crew.figs;
 F.granny=createGranny({spec,frames,rand,crew});
 F.pinA=createHammerer({spec,frames,rand,crew,which:'pinA'});
 F.pinB=createHammerer({spec,frames,rand,crew,which:'pinB'});
 F.walk=createWalker({spec,frames,rand,crew,which:'walk'});
 F.carry=createWalker({spec,frames,rand,crew,which:'carry'});
 F.sweep=createSweeper({spec,frames,rand,crew});
 F.sleep=createSleeper({spec,frames,rand,crew});
 const order=['granny','pinA','pinB','walk','carry','sweep','sleep'];
 const E={briskUntil:-9,busyUntil:-9,caught:null,letters:0,wish:null,strikes:[],lastStrike:-9};
 crew.lastImpact={};crew.onStrike=(who,t)=>{crew.lastImpact[who]=t;E.lastStrike=t;E.strikes.push(t);if(E.strikes.length>16)E.strikes.shift();if(E.loud)F.sleep.disturb(t);E.loud=false;};
 const api={crew,figs:F,order,E,
  // the visitor caught them looking: staggered, the nearest sprite first (wide eyes, a small jump), the granny last
  caught(){const t=crew.t;E.caught=t;
   const seq=[['walk',0,true],['pinB',.35],['carry',.6],['sweep',.85],['pinA',1.1]];
   for(const [n,d,first] of seq)F[n].react({at:t+d,hold:1.6+(first?.3:0),first:!!first});
   F.sleep.disturb(t+1.3);
   E.grannyAt=t+.5;E.briskUntil=t+.5+3.4+8;},
  // a typed letter: the nearest free hammer strikes once, at once
  letter(){const a=F.pinB.free()?F.pinB:F.pinA.free()?F.pinA:null;E.loud=true;crew.cyl.nudge+=1.4;if(a)a.strikeNow();return !!a;},
  // a wish: everybody hurries; the granny raps the comb on the answer (answerIn seconds from now) and nods
  wish(answerIn){const t=crew.t;E.wish={hitAt:t+Math.max(.6,answerIn)};E.busyUntil=E.wish.hitAt+.6;F.granny.setWish(E.wish);F.granny.interrupt('wish');E.loud=true;F.sleep.disturb(t+.2);},
  answer(at){if(E.wish){E.wish.hitAt=Math.max(crew.t+.5,at);E.busyUntil=E.wish.hitAt+.6;}},
  step(dt){
   const t=crew.t+=dt;
   if(E.grannyAt&&t>=E.grannyAt){E.grannyAt=0;F.granny.interrupt('caught');}
   if(E.wish&&t>E.wish.hitAt+1.6){E.wish=null;F.granny.setWish(null);E.briskUntil=Math.max(E.briskUntil,t+6);}
   const busy=t<E.busyUntil,brisk=t<E.briskUntil;
   crew.tempo+=((busy?1.55:brisk?1.25:1)-crew.tempo)*Math.min(1,dt*2.5);
   F.granny.tempo=crew.tempo;
   // the cylinder: pictures per second (busy 24, brisk 12.8, normal 10), letters give it a nudge
   const want=busy?23.8:brisk?12.8:10;crew.cyl.rate+=(want-crew.cyl.rate)*Math.min(1,dt*3);
   const nd=Math.min(crew.cyl.nudge,dt*14);crew.cyl.nudge-=nd;crew.cyl.phase+=crew.cyl.rate*dt+nd;
   for(const n of order)F[n].step(dt,t);
  }};
 crew.t=-4/60;for(let i=0;i<4;i++)api.step(1/60);
 return api;
}
