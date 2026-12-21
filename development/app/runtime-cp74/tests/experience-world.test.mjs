import {scenePlaying} from '../src/input-session.mjs';
import {pathTo} from '../src/navigation.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import{readFileSync}from'node:fs';
import{createWorld,step,serialize,restore}from'../src/simulation.mjs';import{queueIntent}from'../src/life-plans.mjs';import{runInput,inputBusy}from'../src/input-session.mjs';import{objectCatalog}from'../src/object-actions.mjs';import{EXPERIENCES}from'../src/experience-choices.mjs';import{experienceContext}from'../src/wish-memory.mjs';
const read=n=>JSON.parse(readFileSync(new URL('../public/assets/'+n+'.json',import.meta.url)));
function setup(seed=62417,warm=10){const nav=read('navigation');nav.activities=read('motion-activities');for(const[k,f]of Object.entries({rail:'rail-path',diners:'diner-clips',spaces:'activity-spaces',localRoutes:'local-routes',boarding:'boarding-config',eventTrips:'event-trips',seatedRigs:'seated-rigs'}))nav.activities[k]=read(f);nav.activities.objectCatalog=objectCatalog(read('runtime-registry'));const s=createWorld(nav,seed);for(let i=0;i<warm*20;i++)step(s,nav);return{s,nav};}
function start(s,nav,id){const v=EXPERIENCES[id],items=Object.entries(v.changes).map(([target,action])=>({kind:'macro',target,action,experience:{theme:v.theme,variant:id}}));runInput(s,items,()=>queueIntent(s,items,{source:'words'},nav.activities.objectCatalog));}
function finish(s,nav){for(let i=0;i<3200&&scenePlaying(s);i++)step(s,nav);assert(!inputBusy(s));}
for(const seed of[62417,90210,1127])test('Two companions walk with real gait and finish their conversation: '+seed,()=>{const{s,nav}=setup(seed,seed===62417?10:120);start(s,nav,'company_walk');let moving=0;for(let i=0;i<2400&&scenePlaying(s);i++){step(s,nav);const p=s.craftWorld.pair;if(p&&!p.done&&p.ids.every(id=>{const a=s.actors.find(a=>a.id===id);return a.actualSpeed>.1&&a.gaitWeight>.45}))moving++;}assert(moving>15);assert(s.craftWorld.pair.done);assert(s.craftWorld.jobs.every(j=>j.status==='done'&&j.history.includes('pair_walk')&&j.history.filter(x=>x==='welcome').length===2));assert(!s.actors.some(a=>a.interactionLock));assert(s.wishMemory.recent.at(-1).completed);});
test('Recent performances and an in-progress walk survive save and resume',()=>{const{s,nav}=setup();start(s,nav,'company_walk');for(let i=0;i<100;i++)step(s,nav);const resumed=restore(serialize(s),nav);finish(s,nav);finish(resumed,nav);assert.deepEqual(resumed,s);assert.equal(s.wishMemory.recent.length,1);});
test('A note recipient can return a real note to the original sender',()=>{const{s,nav}=setup();start(s,nav,'comfort_note');finish(s,nav);assert.equal(s.wishMemory.care.length,1);const first={...s.wishMemory.care[0]},oldScene=s.inputSession.sceneId;start(s,nav,'comfort_note');step(s,nav);assert.notEqual(s.inputSession.sceneId,oldScene);finish(s,nav);assert(s.paperWorld.jobs.every(j=>j.status==='done'));const second=s.wishMemory.care.at(-1);assert.equal(second.from,first.to);assert.equal(second.to,first.from);assert.notEqual(second.note,first.note);assert.equal(s.wishMemory.recent.length,2);assert.equal(s.wishMemory.recent.at(-1).actors.length,2);assert(s.wishMemory.recent.at(-1).completed);assert(s.paperWorld.notes.some(n=>n.id===second.note&&n.location==='pocket'));});
test('Memory is optional for old saves and malformed optional entries cannot invalidate the town',()=>{const{s,nav}=setup();const old=JSON.parse(serialize(s));delete old.wishMemory;const recovered=restore(old,nav);assert.deepEqual(recovered.wishMemory.recent,[]);recovered.wishMemory.recent=[{variant:'__proto__',theme:'together',at:0,actors:[]}];recovered.wishMemory.care=[{note:'fake',from:'missing',to:'missing',at:0}];const clean=restore(serialize(recovered),nav);assert.equal(clean.wishMemory.recent.length,0);assert.equal(clean.wishMemory.care.length,0);});
test('A homecoming performance is offered only when a suitable resident has a short real route',()=>{
 const a=setup(62417,10);
 assert.equal(experienceContext(a.s,a.nav).available.home,true);
 // With walkers yielding to the brush, the postman is still in range
 // at 46 s. Check the real route on either side of the six-unit limit.
 const {s,nav}=setup(1127,46),home=nav.nodes.findIndex(([x,y])=>Math.hypot(x+5.76,y+2.48)<.001);
 const postman=s.actors.find(a=>a.id==='resident.postman');
 for(const [second,near] of [[46,true],[50,true],[51,false]]){
  while(s.tick<20*second)step(s,nav);
  const path=pathTo(nav,postman.node,home).map(i=>nav.nodes[i]);
  assert(path.length>1);
  const distance=path.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-path[i][0],p[1]-path[i][1]),0);
  assert.equal(distance<=6,near);
  assert.equal(experienceContext(s,nav).available.home,near);
 }
});
