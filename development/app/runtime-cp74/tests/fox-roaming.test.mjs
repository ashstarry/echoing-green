import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,step,runInput,queueIntent} from './support/audit-utils.mjs';
import {serialize,restore} from '../src/simulation.mjs';
import {advanceFox,separation,foxBlocksStep} from '../src/fox-behavior.mjs';
import {foxIntrusion} from '../src/fox-roaming.mjs';
import {foxFloor} from '../src/fox-path.mjs';
import {musicRoaming} from '../src/music-circle.mjs';
import {quickWishItems} from '../src/quick-wishes.mjs';

const FOX='animal.garden_fox';
const gap=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);

function watch(s,nav,seconds){
 const floor=musicRoaming(nav,nav.activities.foxRoaming);
 const cells=new Set(),phases=new Set(),intents=new Set(),windows=[];
 let still=0,longest=0,window=new Set();
 for(let i=0;i<seconds*20;i++){
  const m=s.movers[FOX],p=m.p.slice(),yaw=m.yaw,feet=m.distance;
  step(s,nav);
  const d=gap(p,m.p),phase=s.foxBehavior.suspended?s.musicCircle.phase:s.foxBehavior.phase;
  const turn=Math.abs(Math.atan2(Math.sin(m.yaw-yaw),Math.cos(m.yaw-yaw)));
  assert(foxIntrusion(m)<1e-6,'entered fixed scenery at '+s.time);
  assert.notEqual(foxFloor(floor,m.p),null,'left the pedestrian ground at '+s.time);
  for(const a of s.actors){
   if(s.passengers?.[a.id]?.phase==='riding'||s.diners?.[a.id]?.phase==='inside')continue;
   const q=s.eventGuests?.[a.id]?.active?s.eventGuests[a.id].p:s.localWalkers?.[a.id]?.root||a.p;
   if(Math.abs(q[2]-m.p[2])<1)assert(separation(m.p,m.yaw,q)>=.38,a.id+' too close at '+s.time);
  }
  assert(d<=.070,'jump at '+s.time);
  if(d<1e-6){
   assert(turn<1e-6,'turned while stationary at '+s.time);
   if(!['rest','greet','listen'].includes(phase))longest=Math.max(longest,++still);
   else still=0;
  }else{
   still=0;
   assert.notEqual(m.distance,feet,'missing footsteps at '+s.time);
   const forward=-(m.p[0]-p[0])*Math.cos(m.yaw)-(m.p[1]-p[1])*Math.sin(m.yaw);
   assert(m.distance>feet&&forward>.95*d,'sliding at '+s.time);
  }
  const cell=m.p.slice(0,2).map(x=>Math.round(x/.32)).join(',');
  cells.add(cell);window.add(cell);phases.add(phase);intents.add(m.intent);
  if((i+1)%1200===0){windows.push(window.size);window=new Set();}
 }
 return {cells:cells.size,windows,phases,intents,longest:longest/20};
}

test('An ordinary fox keeps ranging beyond the opening walk, with real footfalls',()=>{
 const {s,nav}=setup(11,10);
 const result=watch(s,nav,180);
 assert(result.longest<12,'stationary for '+result.longest+' s');
 assert(result.cells>=40,'only '+result.cells+' cells');
 // A pair of alternating turns can accumulate distance without going anywhere.
 assert(result.windows.every(n=>n>=8),'cells per minute '+result.windows);
 for(const phase of ['walk','sniff','groom','stretch'])assert(result.phases.has(phase),phase);
 assert(result.intents.has('trot'));
});

test('A saved fox facing the narrow end of the retreat can walk out',()=>{
 const {s,nav}=setup(11,1);
 // Measured CP72 pose at t=95. No original forward curve, regular turn
 // radius or straight backstep fits this heading, even in an empty town.
 const p=[5.001791271021583,1.7111820260152761,.624];
 Object.assign(s.movers[FOX],{p:p.slice(),yaw:-8.331363356983946,speed:0,strideWeight:0});
 Object.assign(s.foxBehavior,{motionVersion:2,phase:'groom',clock:.35,duration:3.4,
  cycle:26,goalMode:'explore',failedPlans:3,lastBackAt:s.time-16.7});
 const saved=restore(serialize(s),nav);
 const result=watch(saved,nav,40);
 assert(result.longest<10);
 assert(result.cells>=8);
 assert(gap(saved.movers[FOX].p,p)>1);
});

for(const mode of ['market','festival','music'])test('The fox moves on after '+mode,()=>{
 const {s,nav}=setup(62417,10);
 const items=mode==='music'?[{kind:'macro',target:'music',action:'play'},
  {kind:'macro',target:'street',action:'gather'}]:quickWishItems(mode);
 runInput(s,items,()=>queueIntent(s,items,{},nav.activities.objectCatalog));
 const result=watch(s,nav,90);
 if(mode==='music')assert(s.musicCircle.arrived);
 assert(result.longest<12,'stationary for '+result.longest+' s');
 assert(result.cells>=15,'only '+result.cells+' cells');
 assert(!s.foxBehavior.wasClearing);
 assert(!s.foxBehavior.suspended);
});

test('A passing walker cannot cut across the fox while gaining centre distance',()=>{
 const fox={p:[0,0,.624],yaw:0},from=[.50,.39,.64],to=[.53,.36,.64];
 assert(gap(to,fox.p)>gap(from,fox.p));
 assert(foxBlocksStep(fox,from,to));
 assert(!foxBlocksStep(fox,to,from),'allow a step back out');
 assert(!foxBlocksStep(fox,from,[.53,.40,.64]),'allow a clear step');
});

test('A gap before the first curve sample cannot trap a fox returning from music',()=>{
 const {s,nav}=setup(62417,1),m=s.movers[FOX];
 const data=musicRoaming(nav,nav.activities.foxRoaming);
 const start=[-1.5509,1.755,.624],yaw=11.3061;

 Object.assign(m,{p:start.slice(),yaw,speed:0});
 Object.assign(s.foxBehavior,{motionVersion:2,promenade:true,goalMode:'explore',duration:.1});
 assert.notEqual(foxFloor(data,start),null);
 assert.equal(foxFloor(data,[start[0]-.005*Math.cos(yaw),start[1]-.005*Math.sin(yaw)]),null);
 const saved=restore(serialize(s),nav);
 const restored=saved.movers[FOX],initial=restored.p.slice();
 for(let i=0;i<160;i++){
  const p=restored.p;step(saved,nav);
  assert(gap(p,restored.p)<.07);
  assert.notEqual(foxFloor(data,restored.p),null);
 }
 assert(gap(initial,restored.p)>.75);
});
