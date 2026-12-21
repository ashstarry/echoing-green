import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './support/audit-utils.mjs';
import {step,applyDecision,restore,serialize} from '../src/simulation.mjs';
import {inputBusy,runInput} from '../src/input-session.mjs';
import {sceneSheet} from '../src/scene-sheet.mjs';
import {pathTo} from '../src/navigation.mjs';
import {motionPose} from '../src/living-motion.mjs';

const {s:base,nav}=setup(62417,10);
const tick=(s,n=1)=>{for(let i=0;i<n;i++)step(s,nav);};
function wish(s,target,action,options={}){
 const items=[{kind:'macro',target,action}];
 runInput(s,items,()=>applyDecision(s,{[target]:action}),options);
}
test('Scene sheet maps the accepted action, scale, energy, scope and imagery',()=>{
 for(const [target,action,kind,scale,energy] of [
  ['weather','rain','rain','town','gentle'],['weather','snow','snow','town','gentle'],
  ['occasion','supper','supper','town','lively'],['occasion','market','market','town','lively'],
  ['occasion','reunion','reunion','town','lively'],['festival','fireworks','festival','town','festive'],
  ['day_phase','night','lantern','town','gentle'],['occasion','quiet','quiet','town','hush'],
  ['street','gather','music','few','gentle'],['craft','company','company_walk','pair','gentle'],
  ['neighborhood','spring','spring','few','gentle'],['paper','hang','paper_hang','few','gentle'],['craft','tea','tea_service','pair','gentle']]){
  const sheet=sceneSheet({items:[{kind:'macro',target,action}]},{...base,activities:nav.activities},'Keep the weather unchanged, CHILDREN dream of foxes and breadsticks');
  assert.deepEqual([sheet.kind,sheet.scale,sheet.energy],[kind,scale,energy]);
  assert.deepEqual(sheet.imagery,['fox','child','dream']);assert(sheet.guard.weatherUnchanged);
 }
 const id=base.actors[0].id,sheet=sceneSheet({items:[{kind:'resident',target:id,action:'greet'}],preserveOthers:true},base);
 assert.equal(sheet.scale,'solo');assert.deepEqual(sheet.leads,[id]);assert(sheet.guard.othersUnchanged);
});
test('Frozen casting is deterministic, spaced and reachable within the route budget',()=>{
 const s=structuredClone(base),copy=structuredClone(base);
 for(const w of [s,copy]){wish(w,'festival','fireworks');tick(w,6);}
 assert.deepEqual(s.cueSheet,copy.cueSheet);
 const walkers=s.cueSheet.cast.filter(c=>c.slot);
 assert(walkers.length>=12);
 for(const [i,c] of walkers.entries()){
  assert(c.pathLength>=1.3&&c.pathLength<=7);assert(!nav.noStopping.has(c.node));
  const a=base.actors.find(a=>a.id===c.id);
  if(a.mobile){
   const path=pathTo(nav,a.node,c.node);
   assert(path.length>1);
   const route=[a.p,...path.map(n=>nav.nodes[n])];
   const actual=route.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-route[i][0],p[1]-route[i][1]),0);
   assert(Math.abs(actual-c.pathLength)<1e-6);
  }
  for(const b of walkers.slice(0,i))assert(Math.hypot(c.slot.x-b.slot.x,c.slot.y-b.slot.y)>=.62);
 }
 tick(s,16);const resumed=restore(serialize(s),nav);tick(s,40);tick(resumed,40);
 assert.deepEqual(resumed.cueSheet,s.cueSheet);assert.deepEqual(resumed.actors,s.actors);
});
test('An explicit scope guard excludes chorus assignments',()=>{
 const s=structuredClone(base);wish(s,'occasion','market',{preserveOthers:true});tick(s,12);
 assert(!s.cueSheet?.cast.some(c=>c.slot));assert.deepEqual(s.sceneEvent.slots,{});
});
test('Five successive wishes rotate the formation without resetting the world',()=>{
 const s=structuredClone(base),signatures=[];
 for(let i=0;i<5;i++){wish(s,'occasion','reunion');tick(s,170);signatures.push(s.cueSheet.signature);for(let n=0;n<900&&inputBusy(s);n++)tick(s,1);assert(!inputBusy(s));}
 assert(new Set(signatures).size>=3);
});
test('The projected head leads the first step, and idle weight shifts over time',()=>{
 const s=structuredClone(base);wish(s,'festival','fireworks');tick(s);
 const a=s.actors.find(a=>a.mobile&&s.cueSheet.cast.some(c=>c.id===a.id&&c.slot));
 let pre=false,first=null,shift=0;
 for(let i=0;i<65;i++){tick(s);
  const pose=motionPose(s,a.id,nav.activities.spaces);if(pose?.pre){pre=true;assert(!pose.walking);}
  if(pre&&pose?.walking&&first==null)first=pose.stepAt-pose.headAt;
  for(const id of Object.keys(s.residents)){const m=motionPose(s,id,nav.activities.spaces);if(m?.idle)shift=Math.max(shift,Math.abs(m.weightShift));}
 }
 assert(pre&&first>=.25-1e-8);assert(shift>0&&shift<=.015);
});
