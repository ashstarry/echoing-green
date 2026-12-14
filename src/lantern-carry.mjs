import * as THREE from 'three';
import {LANTERN_STICK,LANTERN_CARRY,lanternHookPath,lampExtension} from './lantern-scene.mjs';
// One pose of a station lamp's carrying stick, shared by the arm (neighborhood-view, which puts the carrier's hand on
// `grip`) and the lamp itself (lantern-view, which draws the stick from `grip` along `dir` and hangs the lamp from its
// tip). Both read the same function of the carrier's root and the step's progress, so the hand really closes on the
// stick whichever view runs first. World (three.js) coordinates.
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
const DOWN=new THREE.Vector3(0,-1,0);
const v=()=>new THREE.Vector3();
// Grip point and stick direction while the eye hangs on the peg (the stick hangs straight down).
function onHook(c,off){
 const S=LANTERN_STICK,top=c.anchor[2]+S.cord+S.length;
 return {grip:v().set(c.anchor[0]+off[0],top-S.grip+off[2],-(c.anchor[1]+off[1])),dir:DOWN.clone()};
}
function carried(root,lift=0){
 const grip=root.localToWorld(v().fromArray(LANTERN_CARRY.grip));
 const q=root.getWorldQuaternion(new THREE.Quaternion());
 const dir=v().fromArray(LANTERN_CARRY.dir).normalize();
 if(lift>0){
  const k=lampExtension(lift);
  dir.x*=k;dir.z*=k;dir.y=Math.sqrt(Math.max(0,1-dir.x*dir.x-dir.z*dir.z));
 }
 return {grip,dir:dir.applyQuaternion(q)};
}
// Between hanging on the stand and the carry, the lamp itself moves only a little (up about .2, a few centimetres
// sideways): the stick turns about its tip, from hanging straight down above the lamp to pointing forward and up from
// the hand. So the lamp never swings out into the stand's post or a neighbouring stall; only the stick and the hand
// move between the lamp and the carrier.
function blend(a,b,u){
 const L=LANTERN_STICK.length-LANTERN_STICK.grip,ta=a.grip.clone().addScaledVector(a.dir,L),tb=b.grip.clone().addScaledVector(b.dir,L);
 const dir=a.dir.clone().applyQuaternion(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(a.dir,b.dir),u));
 const tip=ta.lerp(tb,u);return {grip:tip.addScaledVector(dir,-L),dir};
}
// action: 'hook' (hanging on the stand), 'take', 'place', or anything else for carried. f = 0..1 through the step.
// `reach` is how far the hand has gone to the stick (0 = still at the side, 1 = closed on it). `elbowOut` (0..1) turns
// the elbow out to the side while the stick hangs upright, so the forearm comes in level and square to the stick.
export function lanternStickPose(c,root,action,f,lift=0){
 if(action==='hook')return {...onHook(c,[0,0,0]),reach:0,held:false,elbowOut:1};
 if(action==='take'){
  if(f<.3)return {...onHook(c,[0,0,0]),reach:ease(f/.3),held:f>.27,elbowOut:1};
  if(f<.55){const path=lanternHookPath(c,'take',.36*(f-.3)/.25);return {...onHook(c,path.off),reach:1,held:true,elbowOut:1};}
  const low=onHook(c,lanternHookPath(c,'take',.36).off);return {...blend(low,carried(root),ease((f-.55)/.45)),reach:1,held:true,elbowOut:1-ease((f-.55)/.45)};
 }
 if(action==='place'){
  const low=onHook(c,lanternHookPath(c,'place',.66).off);
  if(f<.45)return {...blend(carried(root,lift),low,ease(f/.45)),reach:1,held:true,elbowOut:ease(f/.45)};
  if(f<.7){const path=lanternHookPath(c,'place',.66+.34*(f-.45)/.25);return {...onHook(c,path.off),reach:1,held:true,elbowOut:1};}
  return {...onHook(c,[0,0,0]),reach:1-ease((f-.7)/.3),held:f<.73,elbowOut:1};
 }
 return {...carried(root,lift),reach:1,held:true,elbowOut:0};
}
// How far through its step a lamp job is (0..1). If the job is called off while the stick is still being taken off
// its peg, the take runs backwards in a third of a second: the stick goes back onto the peg and the hand lets go,
// rather than either of them jumping.
export function lanternStepProgress(j,duration){const f=Math.min(1,(j?.clock||0)/duration);return j?.cancelledPose?f*(1-Math.min(1,(j.cancelClock||0)/.38)):f;}
// The stick tip (where the lamp's ring hangs) for a pose.
export function lanternStickTip(pose,out=v()){return out.copy(pose.grip).addScaledVector(pose.dir,LANTERN_STICK.length-LANTERN_STICK.grip);}
// Elbow direction (carrier-local) for the carrying (left) arm, from the usual down-and-out to out to the side.
export function lanternElbowPole(out){const a=[-.55,-.7,.35],b=[-.95,-.12,.1];return a.map((v,i)=>v+(b[i]-v)*out);}
