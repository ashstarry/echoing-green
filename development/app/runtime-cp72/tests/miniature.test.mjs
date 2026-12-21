import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {carvedBody,carvedFoxHead} from '../src/plates/fox-carving.mjs';
import {parasol,handAnchor,bambooCrook} from '../src/plates/parasol.mjs';
import {miniatureStock,grainProfile} from '../src/plates/miniature-stock.mjs';
import {setup,step,queueIntent,runInput} from './support/audit-utils.mjs';
import {serialize,restore} from '../src/simulation.mjs';
import {scenePlaying} from '../src/input-session.mjs';

test('Carved figures and canopy stay inside their original pivots and use a single indexed surface',()=>{
 for(const [make,max] of [[carvedFoxHead,.46],[carvedBody,.38],[()=>parasol(.56,.12,-.15),.58]]){
  const g=make(),a=g.attributes;
  for(const k of ['normal','color','position','uv']){
   assert.equal(a[k].count,a.position.count);
   assert.ok(a[k].array.every(Number.isFinite));
  }
  assert.ok(g.index.count<3900&&g.index.array.every(i=>i<a.position.count));
  assert.ok(a.position.array.every(c=>Math.abs(c)<max));
 }
});
test('The curved bamboo handle reaches the mitten socket',()=>{
 const g=bambooCrook(),p=g.attributes.position;
 let near=Infinity;
 const target=new THREE.Vector3(...handAnchor),v=new THREE.Vector3();
 for(let i=0;i<p.count;i++)near=Math.min(near,target.distanceTo(v.fromBufferAttribute(p,i)));
 assert.ok(near<.026);
});
test('Cloth, wood and paper have independent patterns; metal and windows stay unprinted',()=>{
 const stock=miniatureStock();
 assert.equal(stock.image.width,256);
 assert.ok(stock.generateMipmaps);
 const channel=name=>grainProfile({name}).toArray();
 assert.ok(channel('HD tailored coat (PERF2 batch)')[1]>.5);
 assert.ok(channel('HD wood')[0]>.5);
 assert.ok(channel('HD paper')[2]>.5);
 assert.deepEqual(channel('HD tram lit'),[0,0,0]);stock.dispose();
});
test('A child in a paired walking lane is given space and the pair still finish',()=>{
 const {nav,s}=setup(236635,57);
 let world=s;
 for(const [target,action]of [['occasion','reunion'],['day_phase','night'],['craft','company']]){
  const items=[{kind:'macro',target,action}];
  runInput(world,items,()=>queueIntent(world,items,{source:'words'},nav.activities.objectCatalog));
  const stalls=new Map();let worst=0;
  for(let i=0;scenePlaying(world)&&i<1640;i++){
   step(world,nav);
   if(i===84)world=restore(serialize(world),nav);
   for(const a of world.actors){
    const n=a.interactionLock&&a.mode==='yield'?(stalls.get(a.id)||0)+1:0;
    stalls.set(a.id,n);worst=Math.max(worst,n);
   }
  }
  assert.ok(!scenePlaying(world));
  if(action==='company'){
   assert.ok(worst<120);
   assert.ok(world.craftWorld.pair?.done);
   assert.ok(world.craftWorld.jobs.every(j=>j.status==='done'));
  }
  for(let i=0;i<60;i++)step(world,nav);
 }
});

import {localStaging} from '../src/sheet-v2.mjs';
import {cueFor} from '../src/scene-score.mjs';
test('The offline score separates train from rain and follows nine distinct scenes',()=>{
 const cases=[['train','tram'],['in the rain','rain'],['小狐狸','fox'],['I miss my grandmother','letters'],
 ['我想看海','sea'],['放烟花吧','fire'],['make it snow','snow'],['a night market','lantern'],['a dream with dragons','shadow']];
 for(const [text,cue] of cases){
  const staging=localStaging(text);
  assert.equal(staging.source,'local');
  assert.equal(cueFor({inputSession:{phase:'running',staging}}),cue,text);
 }
 assert.equal(localStaging('别动').show,'stillness');
});

import {koi} from '../src/plates/pond-craft.mjs';
test('Painted fish and animated fins stay visible above the deep blue bed and immersed below its surface',()=>{
 for(const index of [0,1])for(const tail of [true,false]){
  const g=koi(index,tail),h=[.57,.535][index];
  assert.ok(g.boundingBox.min.y+h>.585);
  assert.ok(g.boundingBox.max.y+h<.635);
  assert.ok(g.index.array.every(n=>n<g.attributes.position.count));
 }
});

import {releaseCloseUp,smallWishEnvelope} from '../src/small-wish.mjs';
test('A lingering welcome releases the close-up and house lights while the residents finish their walk',()=>{
 const inputSession={id:'h',phase:'running',items:[{kind:'resident',target:'resident.water_companion',action:'greet'}],staging:{show:'homecoming'},activeAt:1};
 const s={time:8,inputSession};
 assert.equal(releaseCloseUp(s),0);
 assert.equal(smallWishEnvelope(s),1);
 inputSession.unlockedAt=9;s.time=11;
 assert.equal(releaseCloseUp(s),0);
 s.time=12.6;
 assert.ok(releaseCloseUp(s)>.49&&releaseCloseUp(s)<.51);
 s.time=14;
 assert.equal(smallWishEnvelope(s),0);
 assert.equal(inputSession.phase,'running');
});

for(const n of [110,266])test('A flowerpot carrier can use a nearby free stone when a visitor occupies the destination '+n,()=>{

 let {s,nav}=setup((62417+n*7919)%1000003,3+n*17%64);
 for(const [target,action] of [['neighborhood','prepare'],['neighborhood','spring']]){
  const items=[{kind:'macro',target,action}];
  runInput(s,items,()=>queueIntent(s,items,{source:'words'},nav.activities.objectCatalog));
  let held=0,worst=0;
  for(let i=0;scenePlaying(s)&&i<2000;i++){
   step(s,nav);if(i===84)s=restore(serialize(s),nav);
   const actor=s.actors.find(a=>a.id==='resident.customer_two');
   held=actor?.interactionLock&&actor.mode==='yield'?held+1:0;
   worst=Math.max(worst,held);
  }
  if(action==='spring'){
   assert.ok(worst<120,'avoids waiting for a permanent resident to leave');
   const beds=s.neighborhoodWorld.jobs.filter(j=>j.recipe==='plant_flower');
   assert.equal(beds.length,3);
   assert.ok(beds.every(j=>j.status==='done'&&j.history.includes('place')));
  }
  for(let i=0;i<60;i++)step(s,nav);
 }
});

test('Companions can still walk together if the far end of the primary route is occupied',()=>{
 const n=152;
 const {s,nav}=setup(266102,3+n*17%64);
 const items=[{kind:'macro',target:'craft',action:'company'}];
 runInput(s,items,()=>queueIntent(s,items,{source:'words'},nav.activities.objectCatalog));
 let walked=0;
 for(let i=0;scenePlaying(s)&&i<1500;i++){
  step(s,nav);
  const pair=s.craftWorld.pair;
  if(pair&&!pair.done&&pair.ids.every(id=>s.actors.find(a=>a.id===id).actualSpeed>.1))walked++;
 }
 assert.ok(walked>10);assert.ok(s.craftWorld.pair?.done);
 assert.ok(s.craftWorld.jobs.every(j=>j.status==='done'));
 assert.equal(s.inputSession.outcome,'completed');
});
