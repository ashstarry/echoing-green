import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {setup,step,queueIntent,runInput} from './support/audit-utils.mjs';
import {foxArea,foxIntrusion} from '../src/fox-roaming.mjs';
import {foxPose,separation} from '../src/fox-behavior.mjs';
import {chooseMove} from '../src/fox-moves.mjs';
import {musicRoaming} from '../src/music-circle.mjs';
import {createFoxView} from '../src/fox-view.mjs';
import {interpolateWorld} from '../src/presentation.mjs';

const ID='animal.garden_fox',dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);

test('Every planned arc and interpolated stride stays on open ground, moving forward',()=>{
 const {s,nav}=setup(62417,0),m=s.movers[ID],data=musicRoaming(nav,nav.activities.foxRoaming);
 const area=foxArea(data,nav);
 assert.equal(area,foxArea(data,nav));
 for(const p of [[5.1,1.85],[7.7,-.8],[-4,-3.6],[.5,-3.1],[0,-7.8],[-6.6,-1.2],[3.7,6.7]])
  assert(!area.contains(p),'invalid destination '+p);
 const bike=nav.activities.clips['bicycle.street_bicycle'];
 let moving=0,longest=0,stop=0,fast=0,last=null;
 for(let i=0;i<1600;i++){
  const p=m.p.slice(),yaw=m.yaw,feet=m.distance;
  step(s,nav);
  const d=dist(m.p,p),turn=Math.abs(Math.atan2(Math.sin(m.yaw-yaw),Math.cos(m.yaw-yaw)));
  assert(area.contains(m.p));assert.equal(foxIntrusion(m),0);
  assert(Math.abs(m.distance-feet-d)<1e-8);
  if(d>.001){
   assert(-(m.p[0]-p[0])*Math.cos(yaw)-(m.p[1]-p[1])*Math.sin(yaw)>.98*d);
   moving++;stop=0;if(d>.04)fast++;
  }else{assert(turn<.001);longest=Math.max(longest,++stop);}
  const route=s.foxBehavior.route;
  if(!route||route===last)continue;
  last=route;assert(!route.reverse);
  for(let j=1;j<route.poses.length;j++){
   const a=route.poses[j-1],b=route.poses[j];
   assert(area.contains(b.p));
   for(const t of [.25,.5,.75])assert(area.contains(a.p.map((v,k)=>v+t*(b.p[k]-v))));
   assert((a.p[0]-b.p[0])*Math.cos(a.yaw)+(a.p[1]-b.p[1])*Math.sin(a.yaw)>.98*dist(a.p,b.p));
   assert(bike.samples.every(p=>dist(b.p,p)>1.12));
  }
 }
 assert(moving/1600>=.65);assert(longest<=160);assert(fast>250);
});

test('Weighted choices avoid repeats and reserve social gestures for neighbours',()=>{
 const f={cycle:0},seen=new Set();
 for(let i=1;i<=400;i++){
  f.cycle++;const near=i%3!==0,[phase]=chooseMove(f,(i*.61803398875)%1,near,i%2===0);
  assert.notEqual(phase,f.lastMove);if(!near)assert(!['greet','wag'].includes(phase));
  seen.add(phase);f.lastMove=phase;
 }
 for(const p of ['sit','greet','play','bow','shake','stretch','groom','rest','sniff','wag'])assert(seen.has(p),p);
});

test('An explicit zuo yi faces a real neighbour who answers with a greeting',()=>{
 const {s,nav}=setup(62417,2),items=[{kind:'object',target:ID,action:'greet'}];
 runInput(s,items,()=>queueIntent(s,items,{},nav.activities.objectCatalog));
 let bowed=false,answered=false;
 for(let i=0;i<330;i++){
  step(s,nav);
  const f=s.foxBehavior,m=s.movers[ID];
  if(f.phase!=='greet')continue;
  const a=s.actors.find(v=>v.id===f.neighbor),r=s.residentActions[a.id];
  if(!bowed){
   assert(dist(m.p,a.p)<2.1);
   assert(Math.cos(m.yaw-Math.atan2(m.p[1]-a.p[1],m.p[0]-a.p[0]))>.48);
   assert(separation(m.p,m.yaw,a.p)>=.38);
  }
  const p=foxPose(s);if(p.beg>.8&&p.sit>.95)bowed=true;
  answered||=r.queued==='greet'||r.action==='greet';
  if(bowed&&answered)break;
 }
 assert(bowed&&answered);
});

function rig(){
 const root=new THREE.Group(),parts=new Map(),body=new THREE.Group();
 body.name='fox-body';root.add(body);root.position.y=.624;
 for(const name of ['head','tail','leg_0','leg_1','leg_2','leg_3']){
  const o=new THREE.Group();root.add(o);parts.set(ID+'/'+name,o);
  if(name==='head')o.position.set(-.23,.4,0);
 }
 const view=createFoxView({entities:new Map([[ID,root]]),parts}),paws=[];
 root.traverse(o=>{if(o.geometry?.type==='BoxGeometry')paws.push(o);});
 const positions=()=>paws.map(o=>o.getWorldPosition(new THREE.Vector3()));
 return {root,view,positions,torso:root.getObjectByName('fox-folded-torso')};
}
function sample(phase,t,duration=2.6){
 return {time:t,tick:Math.round(t*20),actors:[],diners:{},movers:{[ID]:{p:[0,0,.624],yaw:0,speed:0,distance:0,strideWeight:0}},
  foxBehavior:{phase,clock:t,duration,neighbor:null}};
}
for(const phase of ['sit','greet','play','bow','groom','stretch','shake','rest','wag','sniff','pounce']){
 test('Clean rig entry, action and landing for '+phase,()=>{
  const {root,view,positions,torso}=rig();
  let high=0,low=2,pair=1,peakRoll=0,wag=0,prev,bounces=0,above=false;
  for(let i=0;i<=186;i++){
   const t=i/60,s=sample(phase==='pounce'?'walk':phase,t);
   if(phase==='pounce')Object.assign(s.foxBehavior,{goalMode:'pounce',routeDistance:.64*Math.min(t/2.6,1)});
   const pose=foxPose(s);
   if(i===0||i>=156)assert(Object.values(pose).every(v=>Math.abs(v)<1e-6));
   view.frame(s,1/60);root.updateMatrixWorld(true);
   const p=positions(),snap=view.snapshot();
   if(prev)for(let k=0;k<4;k++)assert(p[k].distanceTo(prev[k])<.065,phase+' paw '+k);
   prev=p;
   high=Math.max(high,p[0].y);low=Math.min(low,torso.position.y);
   peakRoll=Math.max(peakRoll,Math.abs(torso.rotation.x));wag=Math.max(wag,Math.abs(snap.pose.tail));
   if(p[0].y>1.01)pair=Math.min(pair,p[0].distanceTo(p[2]));
   if(p.every(q=>q.y>.77)){if(!above)bounces++;above=true;}else above=false;
   if(phase==='greet'||phase==='groom')assert(p[1].y<.72&&p[3].y<.72);
   if(phase==='groom')assert(p[2].y<.72);
  }
  assert.equal(root.position.y,.624);assert(prev.every(p=>p.y<.705&&p.y>.68));
  if(phase==='greet')assert(pair<.095);
  if(phase==='play')assert.equal(bounces,2);
  if(phase==='pounce')assert.equal(bounces,1);
  if(phase==='groom')assert(high>.89);
  if(phase==='shake')assert(peakRoll>.14);
  if(phase==='wag')assert(wag>.45);
  if(phase==='sit'||phase==='bow'||phase==='stretch')assert(low<.38);
  if(phase==='rest')assert(low<.25);
 });
}

test('20 Hz odometry presents planted diagonal pairs at 30, 60 and 120 Hz',()=>{
 for(const hz of [30,60,120]){
  const {root,view,positions}=rig(),at=t=>{
   const s=sample('walk',t);Object.assign(s.movers[ID],{p:[-t,0,.624],distance:t,speed:1,strideWeight:1});return s;
  };
  let prev,maxSlip=0,maxJump=0,samples=0;
  for(let i=0;i<3*hz;i++){
   const t=i/hz,k=Math.floor(t*20),s=interpolateWorld(at(k/20),at((k+1)/20),t*20-k);
   root.position.x=s.movers[ID].p[0];view.frame(s,1/hz);
   const p=positions(),legs=view.snapshot().legs;
   if(i>hz){
    assert(legs[0].stance===legs[3].stance&&legs[1].stance===legs[2].stance);
    for(let j=0;j<4;j++){
     maxJump=Math.max(maxJump,p[j].distanceTo(prev.p[j]));
     if(legs[j].stance&&prev.legs[j].stance&&legs[j].lift===0&&prev.legs[j].lift===0){
      maxSlip=Math.max(maxSlip,Math.abs(p[j].x-prev.p[j].x));samples++;
     }
    }
   }
   prev={p,legs};
  }
  assert(samples>hz);assert(maxSlip<.012,hz+' Hz stance slip '+maxSlip);
  assert(maxJump<4.5/hz,hz+' Hz paw jump '+maxJump);
 }
});
