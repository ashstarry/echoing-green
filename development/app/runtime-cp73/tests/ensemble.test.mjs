import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {setup,step,queueIntent,runInput,inputBusy} from './support/audit-utils.mjs';
import {beginInput,activateInput} from '../src/input-session.mjs';
import {ensemblePose,rippleFactor} from '../src/ensemble.mjs';
import {createCueTracker} from '../src/sound-cues.mjs';
import {FIREWORK_BURSTS} from '../src/firework-score.mjs';
const tick=(s,nav,n)=>{for(let i=0;i<n;i++)step(s,nav);};
const macro=(s,target,action)=>{
 const items=[{kind:'macro',target,action}];
 return runInput(s,items,()=>queueIntent(s,items));
};
const active=(s,nav)=>Object.keys(s.residents).map(id=>ensemblePose(s,id,nav.activities.spaces)).filter(Boolean);

test('Listening faces front on a deterministic stagger before a reply, once per pluck',()=>{
 const {s,nav}=setup();const control=structuredClone(s),tracker=createCueTracker();
 tracker.update(s);beginInput(s,[],{listening:true});
 assert.equal(tracker.update(s)[0].type,'listening_pluck');
 assert.equal(tracker.update(s).length,0);
 assert.equal(active(s,nav).length,0);
 tick(s,nav,10);tick(control,nav,10);
 assert(active(s,nav).length>=20);assert(active(s,nav).every(p=>p.mood==='listening'));
 assert.deepEqual(s.actors.map(a=>a.p),control.actors.map(a=>a.p));
 assert.deepEqual(s.intentRuntime.jobs,control.intentRuntime.jobs);
 tick(s,nav,80);assert.equal(active(s,nav).length,0);
});
test('Unsupported reply replaces listening with one staggered greeting and a left-to-right ripple',()=>{
 const {s,nav}=setup();beginInput(s,[],{listening:true});tick(s,nav,9);
 activateInput(s,[],null,{greeting:true});assert.equal(s.inputSession.ripple.startedAt,s.time);
 tick(s,nav,3);assert.equal(rippleFactor(s,0),1.6);assert.equal(rippleFactor(s,1),1);
 tick(s,nav,17);const poses=active(s,nav);assert(poses.length>=20);
 assert(poses.every(p=>p.mood==='greeting'&&p.duration>=1.6&&p.duration<=3));assert(new Set(poses.map(p=>p.t)).size>15);
 tick(s,nav,60);assert.equal(active(s,nav).length,0);assert.equal(rippleFactor(s,1),1);
});
test('A scope guard suppresses the ensemble and scales the emissive accent',()=>{
 const {s,nav}=setup();beginInput(s,[]);activateInput(s,[{kind:'macro',target:'light',action:'warm'}],null,{preserveOthers:true});tick(s,nav,4);
 assert.equal(rippleFactor(s,0),1.24);assert.equal(active(s,nav).length,0);
});
test('The show goes active at one second and protects the entire performance',()=>{
 const {s,nav}=setup();macro(s,'festival','fireworks');tick(s,nav,19);
 assert.equal(s.sceneEvent.phase,'gather');tick(s,nav,1);assert.equal(s.sceneEvent.phase,'active');
 assert(FIREWORK_BURSTS[0]+s.festivalStarted-s.inputSession.activeAt<=.6);
 assert(FIREWORK_BURSTS.filter(t=>t<18).length>=9);
 tick(s,nav,139);assert(inputBusy(s));tick(s,nav,1);assert(inputBusy(s));assert.equal(s.sceneEvent.phase,'active');
 const old=s.sceneEvent.id;
 assert.deepEqual(beginInput(s,[],{listening:true}),{accepted:false,reason:'busy'});
 assert.equal(s.sceneEvent.id,old);
 for(let i=0;i<900&&inputBusy(s);i++)tick(s,nav,1);
 assert.equal(s.inputSession.phase,'done');assert(beginInput(s,[],{listening:true}).accepted);
 tick(s,nav,10);assert(active(s,nav).some(p=>p.mood==='listening'));
 const items=[{kind:'macro',target:'occasion',action:'market'}];const result=queueIntent(s,items);
 activateInput(s,items,result.receipt.id);tick(s,nav,40);assert.equal(s.sceneEvent.kind,'market');assert.equal(s.sceneEvent.phase,'active');
});
test('Identical listening, acceptance and afterglow produce identical state hashes',()=>{
 const {s,nav}=setup();const copy=structuredClone(s);
 function replay(world){beginInput(world,[],{listening:true});tick(world,nav,7);activateInput(world,[],null,{greeting:true});tick(world,nav,180);
 return createHash('sha256').update(JSON.stringify(world)).digest('hex');}
 assert.equal(replay(s),replay(copy));
});

test('The rendered greeting turns joints and lifts the child mesh once, keeping its root fixed',async()=>{
 const {Group}=await import('three');
 const {createEnsembleView}=await import('../src/ensemble-view.mjs');
 const {s,nav}=setup(),id='resident.child_runner',root=new Group(),head=new Group();
 head.position.y=.8;root.add(head);
 const entities=new Map([[id,root]]),parts=new Map([[id+'/anim_head',head]]);
 const view=createEnsembleView(parts,entities,nav.activities);
 beginInput(s,[]);activateInput(s,[],null,{greeting:true});
 const original=head.position.clone(),rootBase=root.matrix.clone();let lifted=false;
 for(let i=0;i<80;i++){
  view.restore();assert(head.position.equals(original));tick(s,nav,1);view.frame(s);
  if(head.position.y>original.y+.05){lifted=true;assert(Math.abs(head.quaternion.w)<1);}
  root.updateMatrix();assert(root.matrix.equals(rootBase));
 }
 assert(lifted);assert(head.position.equals(original));assert.equal(head.quaternion.w,1);
});
test('Protected boarding, dining, stairs and handoff residents keep their underlying pose',()=>{
 const {s,nav}=setup();
 const ids=['resident.station_traveler','resident.upper_diner_0','resident.returning_resident','resident.vendor_bread'];
 s.passengers[ids[0]].phase='board';s.diners[ids[1]].phase='turn';s.localWalkers[ids[2]].clip='stairs';
 s.craftWorld.jobs.push({status:'running',actor:ids[3],recipe:'tea_host',step:3,context:{},history:[]});
 beginInput(s,[],{listening:true});s.time+=.5;
 for(const id of ids)assert.equal(ensemblePose(s,id,nav.activities.spaces),null);
 activateInput(s,[],null,{greeting:true});s.time+=1;
 for(const id of ids)assert.equal(ensemblePose(s,id,nav.activities.spaces),null);
});
