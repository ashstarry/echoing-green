import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {Scene,OrthographicCamera,Group,Vector4} from 'three';
import {wingScores,wingFor,stageReply} from '../src/wing-story.mjs';
import {localStaging,compileStaging} from '../src/sheet-v2.mjs';
import {TAPE_LINES,tapeAct} from '../src/tape-lines.mjs';
import {cueFor} from '../src/scene-score.mjs';
import {recording} from '../src/music-map.mjs';
import {waveMotion,createFarSeaView} from '../src/far-sea-view.mjs';
import {farSeaPose,seaSwell,seaExtras} from '../src/far-sea.mjs';
import {createCastLight,castEnvelope} from '../src/plates/cast-light.mjs';
const reply=t=>stageReply(compileStaging(localStaging(t)),t);
const cases={
 railsky:['The last train above the stars.','我想看银河铁道。'],
 winter:['Carry me to the alpine peaks.','让雪山的缆车动起来。'],
 garden:['Let the butterflies dance.','我想看风车和花海。'],
 planet:['Take me to the orrery.','去看看土星吧。'],
 gull:['Whales under the moon.','海里有一头鲸。']
};
test('Every panel is reachable by free words and both languages on the reel',()=>{
 for(const [key,phrases]of Object.entries(cases)){
  const {en,zh}=TAPE_LINES.find(t=>t.id===key);
  for(const text of (key==='railsky'?phrases:[en,zh,...phrases])){
   const plan=reply(text);assert.equal(plan.pieceKind,'sea',text);
   assert.equal(plan.staging.wing,key,text);
   const q={phase:'running',staging:plan.staging,items:plan.items};
   assert.equal(cueFor({inputSession:q}),key);assert.equal(tapeAct(q),key);
   assert(plan.items.every(a=>a.target!=='journey'&&a.target!=='boat.pond_boat'));
  }
 }
});
test('Keep scopes, refusals and actual station wishes intact',()=>{
 const words='A train through the stars';
 for(const t of ["Don't show a cable car.",'不要风车，想看花火。',]){
  const plan=compileStaging(localStaging(t));assert.equal(stageReply(plan,t),plan,t);
 }
 // an ordinary wish keeps its own scene; the side stage only adds to it
 for(const t of ['我想坐电车','Take me to the station.','A late dinner.']){
  const plan=compileStaging(localStaging(t)),out=stageReply(plan,t);assert.equal(out.event,plan.event,t);assert.deepEqual(out.staging,plan.staging,t);assert(out.echo.auto,t);
 }
 const p=compileStaging(localStaging(words));p.staging.guard.othersUnchanged=true;assert.equal(stageReply(p,words),p);
 for(const status of ['refused','keep']){const plan={status};assert.equal(stageReply(plan,words),plan);}
 assert.equal(wingFor('The sky is full.',{imagery:['star','train']}),'railsky');
 assert.equal(seaExtras('给我一头鲸鱼').whale,true);
});
test('All scenic layers move with the saved clock and retract. Changing sets clears the prior set',()=>{
 const scene=new Scene(),camera=new OrthographicCamera(-15,15,10,-8);camera.position.set(8,33,42);camera.lookAt(0,0,0);
 const v=createFarSeaView({scene,camera});let old=null;
 for(const variant of [...Object.keys(wingScores),'gull',null]){
  const p={start:0,end:24,id:'clip',kind:'sea',sea:{variant,whale:variant==='gull',fish:3,boats:0}};
  const state={time:7.2,setPiece:p,day_phase:'night'};
  const capture=()=>{
   v.frame(state);const r=v.rig();const a=r.shows.active();if(old&&old!==a)assert(!old.base.visible);old=a;
   const record=[];r.root.updateMatrixWorld(true);
   r.root.traverseVisible(m=>{if(m.isMesh){
    assert(m.matrixWorld.elements.every(Number.isFinite));
    record.push(...m.matrixWorld.elements.map(n=>Math.round(n*1000)));
    if(m.isInstancedMesh){
     assert(m.instanceMatrix.array.every(Number.isFinite));
     for(const f of m.instanceMatrix.array)record.push(Math.round(f*1000));
    }
   }});
   return record;
  };
  const snap=capture();assert(snap.length>100);
  assert.equal(!!v.rig().shows.active(),!!wingScores[variant]);
  assert.equal(v.rig().strips[0].g.visible,!wingScores[variant]);
  assert.equal(seaSwell(state),wingScores[variant]?0:1);
  state.time=8.9;assert.notDeepEqual(capture(),snap);
  state.time=7.2;assert.deepEqual(capture(),snap);
  state.time=24;v.frame(state);assert(!v.rig().root.visible);
  assert.equal(farSeaPose(p,24).pan,0);
 }
});
test('Wave crests travel between distinct hinges. No resetting at the crest',()=>{
 const values=[];
 for(let k=0;k<7;k++){
  const m=t=>waveMotion(k,t,[.22,7.2]);
  const positions=Array.from({length:200},(_,i)=>m(i/20));
  values.push(positions.map(p=>p.rise));
  const wave=values.at(-1);
  assert(Math.max(...wave)-Math.min(...wave)>.38);
  assert(positions.every((s,i)=>!i||Math.abs(s.drift-positions[i-1].drift)<.04));
  if(k)assert.notDeepEqual(values[k],values[k-1]);
 }
});
test('Soft light tracks each actual walker without overhead geometry and fades back into the town',()=>{
 const scene=new Scene(),entities=new Map(),camera=new OrthographicCamera();
 const ids=['resident.first','resident.second'];
 for(const [i,id]of ids.entries()){const o=new Group();o.position.x=2*i-1;scene.add(o);entities.set(id,o);}
 const uniforms={leadA:{value:new Vector4()},leadB:{value:new Vector4()}};
 const g=createCastLight({entities,uniforms});
 for(const text of ['我想要有人陪我走走','Can someone walk with me?']){
  const plan=reply(text);assert.equal(plan.items[0].action,'company');
  const q={activeAt:0,id:text,phase:'running',items:plan.items,sceneId:'walk',expectedSceneKind:plan.event};
  const s={time:.15,inputSession:q,craftWorld:{eventId:'walk',jobs:ids.map(actor=>({actor,status:'running'}))}};
  assert.equal(cueFor(s),'together');g.frame(s);s.time=.7;g.frame(s);assert.deepEqual(g.state().cast,ids);
  assert.equal(uniforms.leadA.value.x,-1);assert.equal(uniforms.leadB.value.x,1);
  assert.equal(scene.children.length,2);
  assert(castEnvelope(.6)>.95);assert.equal(castEnvelope(7),0);
  s.time=7;g.frame(s);assert(!g.state().active);
  q.id+='-fest';s.time=1;q.items=[{kind:'macro',target:'festival',action:'fireworks'}];
  g.frame(s);assert(!g.state().active);
 }
});
test('All score-map entries point to real local songs; distinct shows can choose their own cues',()=>{
 const seen=new Set();
 for(const [k,v]of Object.entries(recording)){
  const f=new URL('../public/assets/'+(k==='theme'?'lanterns-awake-loop.wav':'score/'+k+'.mp3'),import.meta.url);
  assert(existsSync(f));assert(v.gain>=1&&v.gain<1.34);
  const data=readFileSync(f).subarray(1500,1550).toString('hex');assert(!seen.has(data));seen.add(data);
 }
 assert.equal(seen.size,38);
 for(const [moment,key]of Object.entries({duckCall:'paddles',eaves:'canopy',coolAir:'chimes'})){
  assert.equal(cueFor({inputSession:{phase:'running',moment}}),key);
  assert(recording[key].frames.length>200);
 }
 for(const [key,expected]of Object.entries({morning:'dawn',spring:'bloom',bon_dance:'bon',tea:'teapot',homecoming:'porch',company_walk:'together',music:'parlor'})){
  const q={phase:'running',expectedSceneKind:key};assert.equal(cueFor({inputSession:q}),expected);q.keepMusic=true;assert.equal(cueFor({inputSession:q}),null);
 }
});
