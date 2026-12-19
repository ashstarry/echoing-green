import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,step} from './support/audit-utils.mjs';
import {advanceNeighborhood} from '../src/neighborhood-world.mjs';
import {applyDecision,serialize,restore} from '../src/simulation.mjs';
import {LANTERN_STATIONS,lanternHookPath} from '../src/lantern-scene.mjs';

const D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
// Where the two lanterns stood (on little tables) before they moved onto hooks.
const OLD=[[-3.04,2.158281338,1.38],[1.76,3.460341507,1.38]],OLD_STAND=[[-3.04,1.838281338],[1.76,3.140341507]];

test('Each station lamp hangs on its own hook, an arm\'s length from where its carrier stands',()=>{
 for(const c of LANTERN_STATIONS){
  assert.ok(D(c.hook,c.anchor)>.18&&D(c.hook,c.anchor)<.25,'post sits just behind the lamp');
  // A long arm's length: the hand reaches the stick above the lamp while the arms hanging at the sides stay clear of it.
  assert.ok(D(c.stand,c.anchor)>.5&&D(c.stand,c.anchor)<.6,'reaching arms meet the stick, hanging arms miss the lamp');
  // The peg opens toward the carrier: the post is on the far side of the lamp.
  const toCarrier=[c.stand[0]-c.anchor[0],c.stand[1]-c.anchor[1]],toPost=[c.hook[0]-c.anchor[0],c.hook[1]-c.anchor[1]];
  assert.ok(toCarrier[0]*toPost[0]+toCarrier[1]*toPost[1]<0);
 }
});

test('Taking and hanging a lamp slides it along the peg and drops it clear before it moves anywhere else',()=>{
 for(const c of LANTERN_STATIONS)for(const action of ['take','place']){
  let previous=null;
  for(let i=0;i<=240;i++){
   const f=i/240,{off,hand}=lanternHookPath(c,action,f);
   // While still near the hook the lamp only slides (level) or drops: it never rises into the iron.
   if(hand===0)assert.ok(off[2]<=1e-9);
   if(hand>0)assert.ok(Math.abs(off[2]+.05)<1e-9,'the lamp leaves for the hand only from below the peg');
   if(previous)assert.ok(Math.hypot(off[0]-previous.off[0],off[1]-previous.off[1],off[2]-previous.off[2])<.01&&Math.abs(hand-previous.hand)<.03,'continuous');
   previous={off,hand};
  }
  const end=lanternHookPath(c,action,1);
  assert.deepEqual(action==='take'?end.hand:Math.hypot(...end.off),action==='take'?1:0);
 }
});

test('A save from before the hooks re-homes both lamps; a lantern night started there still finishes on the hooks',()=>{
 for(const stopAfter of [12,24,90]){
  const {s,nav}=setup(62417,10);applyDecision(s,{day_phase:'night'});
  for(let i=0;i<stopAfter;i++)step(s,nav);
  const old=JSON.parse(serialize(s));
  for(const p of old.neighborhoodWorld.props){
   if(p.mode!=='lantern')continue;const k=p.stockSlot,now=LANTERN_STATIONS[k].anchor;
   p.sourceAnchor=OLD[k].slice();if(D(p.anchor,now)<.01)p.anchor=OLD[k].slice();
   const n=nav.nodes.map((q,i)=>[D(q,OLD_STAND[k]),i]).sort((a,b)=>a[0]-b[0])[0][1];p.supply=nav.nodes[n].slice(0,3);
   for(const j of old.neighborhoodWorld.jobs)if(j.prop===p.id){j.context.supplyNode=n;for(const key of ['anchor','supplyAnchor'])if(j.context[key]&&D(j.context[key],now)<.01)j.context[key]=OLD[k].slice();}
  }
  const r=restore(JSON.stringify(old),nav);
  for(const p of r.neighborhoodWorld.props.filter(p=>p.mode==='lantern'))assert.ok(D(p.sourceAnchor,LANTERN_STATIONS[p.stockSlot].anchor)<.01);
  for(let i=0;i<20*200&&r.neighborhoodWorld.jobs.some(j=>j.status==='running');i++)step(r,nav);
  const lamps=r.neighborhoodWorld.props.filter(p=>p.mode==='lantern');
  assert.equal(lamps.length,2);
  for(const p of lamps){assert.equal(p.location,'placed');assert.ok(D(p.anchor,LANTERN_STATIONS[p.stockSlot].anchor)<.01);}
 }
});

test('A neighbour on the return stone leaves a usable side approach to the west peg',()=>{
 // Recreate the last metre of the approach from a saved queue. Keep
 // the neighbour in place while the carrier sets down the actual lamp.
 const {s,nav}=setup(62417,8);applyDecision(s,{day_phase:'night'});
 let w=s.neighborhoodWorld,j,p;
 for(let i=0;i<800;i++){
  step(s,nav);
  p=w.props.find(x=>x.mode==='lantern'&&x.stockSlot===0);
  if(p?.location==='hand')break;
 }
 j=w.jobs.find(t=>t.prop===p.id);assert.equal(p.location,'hand');
 const a=s.actors.find(a=>a.id===j.actor),b=s.actors.find(b=>b!==a&&b.mobile&&!b.eventOnly);
 a.p=[-3.26,1.29,.638];a.node=nav.nodes.findIndex(p=>Math.abs(p[0]+3.2)<.001&&Math.abs(p[1]-1.36)<.001);a.crowd??={};a.crowd.goal=j.context.supplyNode;a.crowd.goalProgressAt=s.time-2;
 assert(a.node>=0);a.mode='yield';a.path=[j.context.supplyNode];b.p=[-3.01,1.85,.64];
 s.sceneEvent=null;w.jobs=[j];
 let elapsed=0;for(let f=0;f<260&&j.status==='running';f++){
  const last=a.p.slice();s.time+=.05;elapsed+=.05;
  advanceNeighborhood(s,nav,.05,()=>{},()=>{});
  assert(D(last,a.p)<.024);
  assert(D(b.p,a.p)>.55);
 }
 assert(elapsed<10);
  assert.equal(j.status,'done');assert.equal(p.location,'placed');
  assert.deepEqual(p.anchor,LANTERN_STATIONS[0].anchor);
});
