// lead: the crew's skeletons (pure maths, three.js math classes only: the page and the tests share it).
// A pose (numbers: lean, head angles, hand and foot targets...) becomes one matrix per rigid part of crew-rig.glb, in
// the figure's own glb frame (x right, y up, z towards the old camera; the feet / ground point at the origin). Arms and
// legs are two-bone chains solved from shoulder / hip to the hand / foot target with a bend hint (box.py's ik()).
// Nothing here allocates per call: every result is written into vectors and matrices owned by the skeleton.
import * as THREE from 'three';

const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const D2R=Math.PI/180;
const _a=V(),_b=V(),_c=V(),_d=V(),_e=V(),_n=V(),_q=new THREE.Quaternion(),_q2=new THREE.Quaternion(),_m=new THREE.Matrix4(),_s=V();

// two-bone chain: shoulder S, target H, lengths a, b, bend hint: writes elbow E and wrist W (W = H unless out of reach)
export function ik(S,H,a,b,hint,E,W){
 _d.subVectors(H,S);const L0=_d.length(),L=Math.max(1e-4,Math.min(L0,a+b-1e-4));
 const dn=L0>1e-6?_d.multiplyScalar(1/L0):_d.set(0,-1,0);
 const along=(a*a-b*b+L*L)/(2*L),h=Math.sqrt(Math.max(0,a*a-along*along));
 _n.copy(hint).addScaledVector(dn,-hint.dot(dn));
 if(_n.lengthSq()<1e-10){_n.set(1,0,0).addScaledVector(dn,-dn.x);if(_n.lengthSq()<1e-10)_n.set(0,0,1);}
 _n.normalize();
 E.copy(S).addScaledVector(dn,along).addScaledVector(_n,h);W.copy(S).addScaledVector(dn,L);
 return L0<=a+b;
}
// a rotation taking +x to dir and +y as close as possible to up
export function aim(dir,up,out){
 _a.copy(dir).normalize();_b.copy(up).addScaledVector(_a,-up.dot(_a));
 if(_b.lengthSq()<1e-8){_b.set(0,1,0).addScaledVector(_a,-_a.y);if(_b.lengthSq()<1e-8)_b.set(0,0,1);}
 _b.normalize();_c.crossVectors(_a,_b);
 _m.makeBasis(_a,_b,_c);return out.setFromRotationMatrix(_m);
}
// a rotation taking +y to dir and +x as close as possible to side
function aimY(dir,side,out){
 _b.copy(dir).normalize();_a.copy(side).addScaledVector(_b,-side.dot(_b));
 if(_a.lengthSq()<1e-8){_a.set(1,0,0).addScaledVector(_b,-_b.x);if(_a.lengthSq()<1e-8)_a.set(0,0,1);}
 _a.normalize();_c.crossVectors(_a,_b);_m.makeBasis(_a,_b,_c);return out.setFromRotationMatrix(_m);
}
const segment=(m,from,to,up,scaleLen=false)=>{_e.subVectors(to,from);const len=_e.length();aim(_e,up,_q);_s.set(scaleLen?Math.max(1e-4,len):1,1,1);return m.compose(from,_q,_s);};
const UPV=V(0,1,0);

// ------------------------------------------------------------------------------------------------ granny
export function grannySkeleton(spec){
 const G=spec.granny,right=V(...G.axes.right),fwd=V(...G.axes.forward),up=V(0,1,0);
 const hip=V(...G.hip),neck=V(...G.neck),shR=V(...G.shoulder_right_in_body),shL=V(...G.shoulder_left_in_body);
 const hintR=V(...G.ik_hint_right),hintL=V(...G.ik_hint_left),A=G.upper_len,B=G.fore_len,FB=G.fork_base_behind_wrist;
 const tipL=V(...G.fork_tips_local[0]),tipR=V(...G.fork_tips_local[1]);
 const headC=V(...G.head_centre),HR=G.head_radius;
 const bones={legs:new THREE.Matrix4(),body:new THREE.Matrix4(),head:new THREE.Matrix4(),upperR:new THREE.Matrix4(),foreR:new THREE.Matrix4(),upperL:new THREE.Matrix4(),foreL:new THREE.Matrix4(),fork:new THREE.Matrix4()};
 const qBody=new THREE.Quaternion(),qHead=new THREE.Quaternion(),qFork=new THREE.Quaternion(),_q3=new THREE.Quaternion(),_piv=V();
 const FOOT=G.foot_half_apart??.24;   // half the distance between her feet (the skirt hides them; the rock's pivot)
 const out={bones,
  // points the movement system and the checks read (figure frame)
  shoulderR:V(),shoulderL:V(),elbowR:V(),elbowL:V(),handR:V(),handL:V(),hipR:V(),forkTips:[V(),V()],forkBase:V(),headCentre:V(),earL:V(),earR:V(),eyeDir:V(),reachR:true,reachL:true,
  right,fwd,up,hip,neck,headC,HR,shR,shL,upperLen:A,foreLen:B,forkLen:FB+tipL.x};
 // pose: {lean, twist, hy, hp, hr, breath (scale of the body about the hip), handR, handL (targets), forkAxis, forkSpread, forkIn ('R'|'L'),
 //        hintR, hintL (optional elbow bend hints; the JSON's by default)}
 out.solve=function(p){
  out.qBody=qBody;
  // a weight shift: the whole figure rocks sideways (about 'forward') over the foot that takes the weight (rock < 0 tips
  // her top to her left, over her left foot; rock > 0 to her right); the other foot comes a little off the floor
  const rk=(p.rock||0)*D2R;
  _q3.setFromAxisAngle(fwd,rk);_piv.set(hip.x,0,hip.z).addScaledVector(right,rk>0?FOOT:-FOOT);
  bones.legs.makeRotationFromQuaternion(_q3);_m.makeTranslation(-_piv.x,-_piv.y,-_piv.z);bones.legs.multiply(_m);bones.legs.setPosition(_c.copy(_piv).sub(_d.copy(_piv).applyQuaternion(_q3)));
  const hipR=out.hipR.copy(hip).sub(_piv).applyQuaternion(_q3).add(_piv);
  // the body turns about 'up' (twist), then bends about 'right' (lean) through the hip
  _q.setFromAxisAngle(up,(p.twist||0)*D2R);_q2.setFromAxisAngle(right,-(p.lean||0)*D2R);qBody.multiplyQuaternions(_q,_q2);qBody.premultiply(_q3);
  const br=p.breath??1;_s.set(1,br,1);
  // scale along the body's own up: compose rotation and a scale in the body's local frame (the parts' frame = figure frame)
  bones.body.compose(hipR,qBody,_s);
  // the head: about up (hy), right (hp), forward (hr) in the body's frame, through the neck
  _q.setFromAxisAngle(up,(p.hy||0)*D2R);_q2.setFromAxisAngle(right,(p.hp||0)*D2R);qHead.multiplyQuaternions(_q,_q2);_q2.setFromAxisAngle(fwd,(p.hr||0)*D2R);qHead.multiply(_q2);
  _a.subVectors(neck,hip);_a.y*=br;_a.applyQuaternion(qBody).add(hipR);   // the neck after the body's turn
  _q.multiplyQuaternions(qBody,qHead);_s.set(1,1,1);bones.head.compose(_a,_q,_s);
  out.headCentre.subVectors(headC,neck).applyQuaternion(_q).add(_a);
  out.earL.copy(right).multiplyScalar(-(HR+.01)).add(headC).sub(neck).applyQuaternion(_q).add(_a);
  out.earR.copy(right).multiplyScalar(HR+.01).add(headC).sub(neck).applyQuaternion(_q).add(_a);
  out.eyeDir.copy(fwd).applyQuaternion(_q);
  // shoulders ride on the body
  out.shoulderR.subVectors(shR,hip);out.shoulderR.y*=br;out.shoulderR.applyQuaternion(qBody).add(hipR);
  out.shoulderL.subVectors(shL,hip);out.shoulderL.y*=br;out.shoulderL.applyQuaternion(qBody).add(hipR);
  out.reachR=ik(out.shoulderR,p.handR,A,B,p.hintR||hintR,out.elbowR,out.handR);
  out.reachL=ik(out.shoulderL,p.handL,A,B,p.hintL||hintL,out.elbowL,out.handL);
  segment(bones.upperR,out.shoulderR,out.elbowR,up);segment(bones.foreR,out.elbowR,out.handR,up);
  segment(bones.upperL,out.shoulderL,out.elbowL,up);segment(bones.foreL,out.elbowL,out.handL,up);
  // the fork: its stem along forkAxis from just behind the wrist of the hand that holds it, tines spread along forkSpread
  const hand=p.forkIn==='L'?out.handL:out.handR;
  aim(p.forkAxis,p.forkSpread,qFork);out.forkBase.copy(p.forkAxis).normalize().multiplyScalar(-FB).add(hand);
  _s.set(1,1,1);bones.fork.compose(out.forkBase,qFork,_s);
  out.forkTips[0].copy(tipL).applyQuaternion(qFork).add(out.forkBase);out.forkTips[1].copy(tipR).applyQuaternion(qFork).add(out.forkBase);
  return out;
 };
 return out;
}
// one of the five old poses from crew-rig.json as a pose object (the overlay check and the movement system's key poses)
export function oldGrannyPose(spec,name,out={}){
 const P=spec.granny.poses[name];
 return Object.assign(out,{lean:P.lean,twist:0,hy:P.hy,hp:P.hp,hr:P.hr,breath:1,eyes:P.eyes,forkIn:'R',
  handR:V(...P.right_hand),handL:V(...P.left_hand),forkAxis:V(...P.fork_axis),forkSpread:V(...P.fork_spread)});
}

// ------------------------------------------------------------------------------------------------ sprite
// a paper-hole sprite: card disc (face +z), two legs, two arms, an optional tool
export function spriteSkeleton(spec,{legA=.111,legB=.111,armA=.12,armB=.12}={}){
 const S=spec.sprite,SR=S.radius;
 const bones={disc:new THREE.Matrix4(),limbs:Array.from({length:8},()=>new THREE.Matrix4()),joints:Array.from({length:4},()=>new THREE.Matrix4()),
  hands:[new THREE.Matrix4(),new THREE.Matrix4()],feet:[new THREE.Matrix4(),new THREE.Matrix4()],tool:new THREE.Matrix4(),toolHead:new THREE.Matrix4()};
 const qDisc=new THREE.Quaternion(),qYaw=new THREE.Quaternion(),nH=V(),uH=V();
 const hipL=V(S.hip.side,-S.hip.down,-S.hip.back),shL=V(S.shoulder.side,-S.shoulder.down,-S.shoulder.back);
 const out={bones,SR,legA,legB,armA,armB,
  hips:[V(),V()],knees:[V(),V()],ankles:[V(),V()],footC:[V(),V()],shoulders:[V(),V()],elbows:[V(),V()],handC:[V(),V()],
  normal:V(),uAxis:V(),upAxis:V(),centre:V(),toolTip:V(),toolGrip:V(),reach:[true,true,true,true]};
 const tmpT=V(),tmpH=V(),tmpU=V();
 // pose: {C, yaw, tilt, roll (radians), feet[2] (ground points), hands[2] (centres), kneeHint[2], elbowHint[2], tool}
 out.solve=function(p){
  qYaw.setFromAxisAngle(UPV,p.yaw||0);
  _q.setFromAxisAngle(_a.set(1,0,0),-(p.tilt||0));qDisc.multiplyQuaternions(qYaw,_q);_q.setFromAxisAngle(_a.set(0,0,1),p.roll||0);qDisc.multiply(_q);
  _s.set(1,1,1);bones.disc.compose(p.C,qDisc,_s);out.centre.copy(p.C);
  out.normal.set(0,0,1).applyQuaternion(qDisc);out.uAxis.set(1,0,0).applyQuaternion(qDisc);out.upAxis.set(0,1,0).applyQuaternion(qDisc);
  nH.set(0,0,1).applyQuaternion(qYaw);uH.set(1,0,0).applyQuaternion(qYaw);
  for(let i=0;i<2;i++){
   const s=i?1:-1;
   // legs: hip (in the disc, a little behind its face) to the foot's centre (2.6 cm up, 1.5 cm towards the face)
   const hip=out.hips[i].set(s*hipL.x,hipL.y,hipL.z).applyQuaternion(qDisc).add(p.C);
   // a foot keeps its own heading (p.footYaw, set when it lands) so that a turning body does not slide a planted foot
   const fy=p.footYaw?p.footYaw[i]:null;if(fy!=null){_q2.setFromAxisAngle(UPV,fy);_n.set(0,0,1).applyQuaternion(_q2);}else{_q2.copy(qYaw);_n.copy(nH);}
   const fc=out.footC[i].copy(p.feet[i]).addScaledVector(UPV,.026).addScaledVector(_n,.015);
   tmpT.copy(fc).addScaledVector(UPV,.015);
   out.reach[i]=ik(hip,tmpT,legA,legB,p.kneeHint[i],out.knees[i],out.ankles[i]);
   // a foot whose leg cannot reach stays under the ankle (it does not float away from its leg)
   if(!out.reach[i])fc.copy(out.ankles[i]).addScaledVector(UPV,-.015);
   segment(bones.limbs[i*2],hip,out.knees[i],nH,true);segment(bones.limbs[i*2+1],out.knees[i],out.ankles[i],nH,true);
   bones.joints[i].makeTranslation(out.knees[i].x,out.knees[i].y,out.knees[i].z);
   bones.feet[i].compose(fc,_q2,_a.set(1,1,1));
   // arms
   const sh=out.shoulders[i].set(s*shL.x,shL.y,shL.z).applyQuaternion(qDisc).add(p.C);
   out.reach[2+i]=ik(sh,p.hands[i],armA,armB,p.elbowHint[i],out.elbows[i],out.handC[i]);
   segment(bones.limbs[4+i*2],sh,out.elbows[i],nH,true);segment(bones.limbs[5+i*2],out.elbows[i],out.handC[i],nH,true);
   bones.joints[2+i].makeTranslation(out.elbows[i].x,out.elbows[i].y,out.elbows[i].z);
   bones.hands[i].makeTranslation(out.handC[i].x,out.handC[i].y,out.handC[i].z);
  }
  const t=p.tool;
  if(t){
   if(t.kind==='mallet'){   // grip in a hand, head along dir; side = the brass head's axis; handle stretched to t.len
    const g=out.handC[t.hand];out.toolGrip.copy(g);
    aim(t.dir,t.side,_q);_s.set(t.len/.26,1,1);bones.tool.compose(g,_q,_s);
    out.toolTip.copy(t.dir).normalize().multiplyScalar(t.len).add(g);_s.set(1,1,1);bones.toolHead.compose(out.toolTip,_q,_s);
   }else if(t.kind==='tape'){   // the roll's centre and axis
    aim(t.axis,UPV,_q);_s.set(1,1,1);bones.tool.compose(t.centre,_q,_s);out.toolTip.copy(t.centre);
   }else if(t.kind==='broom'){   // bristles on the floor at head, handle towards top; the bristle sheet faces 'face'
    tmpH.subVectors(t.top,t.head);aimY(tmpH,tmpU.crossVectors(tmpH,t.face),_q);_s.set(1,1,1);bones.tool.compose(t.head,_q,_s);
    out.toolTip.copy(t.top);out.toolGrip.copy(t.head);
   }
  }
  return out;
 };
 return out;
}
