import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {setup,runInput,step,queueIntent} from './support/audit-utils.mjs';
import {serialize,restore} from '../src/simulation.mjs';
import {localStaging,compileStaging} from '../src/sheet-v2.mjs';
import {arrangeReply,replyPose,orderPhase,replyLevel} from '../src/reply-actions.mjs';
import {readStreet,passingPose} from '../src/street-manners.mjs';
import {createSceneScore,scoreGain} from '../src/scene-score.mjs';
import {paperTail} from '../src/fox-view.mjs';

function deck(){
 const players=[];
 const score=createSceneScore(src=>{
  const events=new Map();
  const player={src,currentTime:0,volume:1,paused:true,addEventListener(n,f){events.set(n,f);},
   play(){this.paused=false;return Promise.resolve();},pause(){this.paused=true;},
   emit(n){events.get(n)?.();}};
  players.push(player);return player;
 });
 const world={time:0},main={paused:false,volume:1};
 let id=0;
 function select(show){world.inputSession={phase:'running',id:'cue-'+(++id),staging:{show}};}
 async function next(n=1){
  for(let i=0;i<n;i++){world.time+=1/60;score.update(world,main);await Promise.resolve();}
 }
 return {world,main,players,score,select,next};
}
test('The crossing is gentle at both ends with a modest dip in the centre',()=>{
 assert.equal(scoreGain(0),0);assert.equal(scoreGain(1),1);
 assert.ok(scoreGain(.01)<.001&&1-scoreGain(.99)<.001);
 for(let i=0;i<=100;i++){
  const a=scoreGain(i/100),b=scoreGain(1-i/100);
  assert.ok(a+b<=1.161&&a+b>=.999);
  assert.ok(Math.hypot(a,b)>.81);
 }
});
test('Direct scene change reaches the next tune quickly without flashing the home theme',async()=>{
 const {world,main,players,select,next}=deck();select('paper_snow');await next(89);
 assert.equal(main.volume,0);select('fireworks');
 let both=0;
 for(let k=0;k<76;k++){
  await next();assert.equal(main.volume,0);
  if(players.filter(a=>a.volume>.3).length>1)both++;
  if(k===39)assert.ok(players[1].volume>.56);
 }
 assert.ok(both>0&&both<25);assert.equal(players[0].paused,true);
 world.inputSession.phase='closing';await next(60);
 assert.ok(main.volume>0&&main.volume<1,'the return is a gentle overlap');
 await next(84);assert.equal(main.volume,1);
 assert.ok(players.every(a=>a.paused));
});
test('A new request during a return keeps at most two audible sources and resolves to the latest cue',async()=>{
 const {world,main,players,select,next,score}=deck();select('market');await next(84);
 world.inputSession.phase='closing';await next(14);select('far_sea');
 for(let i=0;i<110;i++){
  await next();const loud=[main,...players].filter(t=>!t.paused&&t.volume>.0001);
  assert.ok(loud.length>0&&loud.length<=2);
 }
 assert.equal(score.status().cue,'sea');assert.equal(main.volume,0);
 players.at(-1).emit('waiting');await next(50);
 assert.equal(main.volume,1);assert.equal(score.status().cue,null);
});
test('A failed incoming file or a stopped wish cannot strand the theme at zero',async()=>{
 const {main,players,select,next,score}=deck();select('spring');await next(25);
 players[0].emit('error');await next(40);assert.equal(main.volume,1);assert.equal(score.status().cue,null);
 select('homecoming');await next(71);score.stop();assert.equal(main.volume,1);assert.ok(players.every(a=>a.paused));
});
test('One brush has shared seams along four independently deforming hinges',()=>{
 const root=new THREE.Group(),joints=paperTail(root);
 const g=root.getObjectByName('fox-brush').geometry,p=g.attributes.position;
 const old=p.array.slice();joints[1].rotation.y=.44;joints[2].rotation.z=.41;joints.deform();
 assert.notDeepEqual(p.array,old);assert.ok(p.array.every(Number.isFinite));
 const edges=new Map();
 for(let k=0;k<g.index.count;k+=3)for(let j=0;j<3;j++){
  const a=g.index.getX(k+j),b=g.index.getX(k+(j+1)%3),key=Math.min(a,b)+'/'+Math.max(a,b);
  edges.set(key,(edges.get(key)||0)+1);
 }
 assert.ok([...edges.values()].every(n=>n===2));
});
test('A crossing gets a yield signal before contact, while two people on separate levels pass freely',()=>{
 const s={time:6,inputSession:{phase:'running',ripple:{}}},a={id:'resident.walker',p:[0,0,.64],scale:1},b={id:'resident.elder',p:[.8,.12,.64],scale:1,groundY:-.32};
 assert.ok(readStreet(s,a,[b],0,1,4,.05)<1);
 assert.equal(a.socialPass.mode,'defer');s.time+=.23;
 assert.ok(passingPose(s,a).weight>0);
 b.p[2]=2;s.time+=.6;assert.equal(readStreet(s,a,[b],0,1,4,.05),1);assert.equal(passingPose(s,a),null);
});
const {s:base,nav}=setup(62417,10);
function cue(phrase){
 const s=structuredClone(base),plan=compileStaging(localStaging(phrase));
 runInput(s,plan.items,()=>queueIntent(s,plan.items,{source:'words',sourceText:phrase,quietResponse:true},nav.activities.objectCatalog),{source:'words',sourceText:phrase,plan});
 step(s,nav);return s;
}
test('The director selects real roles from the event, not from a fixed set of sample sentences',()=>{
 const snow=cue('The winter feels like a white blanket'),market=cue('A warm night market'),flowers=cue('Spring in our little corner of the world');
 for(const [s,show,action] of [[snow,'paper_snow','catch'],[market,'market','choose'],[flowers,'spring','feelWind']]){
  const echo=s.inputSession.echo;
  assert.equal(echo.show,show);assert.ok(echo.roles.some(x=>x.action===action));
  assert.ok(new Set(echo.roles.map(r=>r.action)).size>=3);
  assert.ok(new Set(echo.roles.map(r=>r.start)).size>2);
  assert.ok(echo.roles.every(r=>s.residents[r.id]));
  for(let i=0;i<20;i++)step(s,nav);
  assert.ok(replyLevel(s)>.9);
  assert.ok(echo.roles.some(r=>replyPose(s,s.actors.find(a=>a.id===r.id),r.id)));
 }
});
test('A small wish stays local. Scope, stillness and holding an object outrank added gestures',()=>{
 const s=cue('I miss you');assert.ok(s.inputSession.echo.roles.length<=2);
 const q=s.inputSession;delete q.echo;
 q.staging.guard.othersUnchanged=true;arrangeReply(s,nav);assert.equal(q.echo,undefined);
 q.staging.guard.othersUnchanged=false;q.staging.show='stillness';arrangeReply(s,nav);assert.equal(q.echo,undefined);
 q.staging.show='tea';q.staging.guard.lightsUnchanged=true;
 arrangeReply(s,nav);assert.ok(!q.echo.effects.includes('glow'));
 const a=s.actors.find(a=>a.id===q.echo.roles[0]?.id);
 if(a){a.interactionLock='busy';assert.equal(replyPose(s,a),null);}
});
test('Markets wait for the queue to reach each counter, then pass each package only once across save and restore',()=>{
 let s=cue('open the night market');
 const seen=new Set(),received=new Set();let restored=false;
 for(let i=0;i<240;i++){
  step(s,nav);
  const q=s.inputSession;
  for(const o of q.echo.orders){
   const phase=orderPhase(s,o);
   if(!phase)continue;
   const a=s.actors.find(a=>a.id===o.id);
   assert.equal(a.node,s.sceneEvent.slots[o.id]);assert.equal(a.mode,'idle');
   assert.equal(s.sceneEvent.queue[o.id].index,0);
   assert.ok(replyPose(s,undefined,o.vendor)?.action==='offerBox');
   if(phase.handover===0)seen.add(o.id);
   if(phase.handover===1){assert.ok(seen.has(o.id));received.add(o.id);}
   if(!restored&&phase.handover>.1){s=restore(serialize(s),nav);restored=true;}
  }
 }
 assert.ok(restored);assert.ok(received.size>=2);
 assert.equal(new Set(s.inputSession.echo.orders.map(o=>o.vendor)).size,s.inputSession.echo.orders.length);
});

import {foxAudience,canGreet} from '../src/fox-rendezvous.mjs';
test('A specific fox greeting remembers the intended child even in a crowd and across save/restore',()=>{
 const items=[{kind:'object',target:'animal.garden_fox',action:'greet'}];
 for(const sourceText of ['小狐狸，跑去和小朋友打招呼','Please let the fox say hello to the kids']){
  const audience=foxAudience({items,sourceText});
  assert.equal(audience,'children');
  assert.equal(canGreet({audience},'resident.child_parent'),false);
  assert.equal(canGreet({audience},'resident.courier'),false);
  assert.equal(canGreet({audience},'resident.garden_child'),true);
 }
 assert.equal(foxAudience({items,sourceText:'greet the neighbours'}),null);
 const sourceText='小狐狸，跑去和小朋友打招呼';let s=structuredClone(base);
 runInput(s,items,()=>queueIntent(s,items,{sourceText},nav.activities.objectCatalog),{sourceText,source:'words'});
 let greeted=false;
 for(let i=0;i<260;i++){
  step(s,nav);if(i===33)s=restore(serialize(s),nav);
  const f=s.foxBehavior;
  if(f.phase!=='greet'||!f.greeted)continue;
  assert.ok(['resident.child_runner','resident.garden_child','resident.kite_child','resident.child_listener'].includes(f.neighbor));
  assert.ok(f.reacted);greeted=true;break;
 }
 assert.ok(greeted);
});

import {readSceneAsset} from '../src/plates/prefetch.mjs';
test('A temporary 503 or disconnected asset stream retries the same file only, with bounded backoff',async()=>{
 const calls=[],waits=[];
 const result=await readSceneAsset('sky.webp','blob',async(url,options)=>{
  calls.push([url,options.cache]);
  if(calls.length===1)return new Response('busy',{status:503});
  if(calls.length===2)throw new TypeError('network');
  return new Response('image');
 },async ms=>waits.push(ms));
 assert.equal(await result.text(),'image');
 assert.deepEqual(calls,[['sky.webp',undefined],['sky.webp','reload'],['sky.webp','reload']]);
 assert.deepEqual(waits,[220,700]);
});
test('An absent asset is not retried and persistent server errors stop after two retries',async()=>{
 for(const [status,total] of [[404,1],[429,1],[503,3]]){
  let tries=0;
  await assert.rejects(()=>readSceneAsset('test','json',async()=>{tries++;return new Response('error',{status})},async()=>{}));
  assert.equal(tries,total);
 }
});
