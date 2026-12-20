import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {setup,step,runInput,queueIntent,inputBusy} from './support/audit-utils.mjs';
import {lanternStickPose} from '../src/lantern-carry.mjs';
import {LANTERN_STICK,carriedLampAt} from '../src/lantern-scene.mjs';
import {foxPose} from '../src/fox-behavior.mjs';

test('Turning the lamp upright keeps the navigation tip and the rendered one together',()=>{
 const hand=new Group();
 for(const yaw of [-1.56,0,.38,2.87]){
  hand.rotation.y=yaw;
  let last=2;
  for(let k=0;k<=18;k++){
   const lift=k*.05;
   const p=lanternStickPose(null,hand,'carry',.35,lift);
   const lamp=p.grip.clone().addScaledVector(p.dir,LANTERN_STICK.length-LANTERN_STICK.grip);
   const expected=carriedLampAt({yaw,scale:1,lampLift:lift},[0,0]);
   const reach=Math.hypot(...expected);
   assert(reach<last);last=reach;
   assert(new Vector3(expected[0],lamp.y,-expected[1]).distanceTo(lamp)<.016);
  }
 }
});
test('A child can wave back when the fox cannot get the last few steps to its meeting point',()=>{
 const {s,nav}=setup(7801,8);
 const id='animal.garden_fox',items=[{kind:'object',target:id,action:'greet'}];
 runInput(s,items,()=>queueIntent(s,items,{},nav.activities.objectCatalog),{source:'words',sourceText:'让狐狸和小朋友打个招呼'});
 for(let i=0;i<3;i++)step(s,nav);
 const c=s.objectControls[id],f=s.foxBehavior;
 c.started=s.time-15;f.seenControl=c.action+':'+c.started;
 f.command='greet';f.greeted=false;f.neighbor=null;f.audience='children';
 f.blocked=2;f.failedPlans=3;
 step(s,nav);
 assert.equal(f.phase,'greet');assert(f.acrossLane&&f.reacted);
 assert(/child/.test(f.neighbor)&&!f.neighbor.includes('parent'));
 let paw=0;for(let k=0;k<220&&inputBusy(s);k++){step(s,nav);paw=Math.max(paw,foxPose(s).paw);}
 assert(paw>.79);assert(!inputBusy(s));assert.equal(f.completedControl,f.seenControl);
});

