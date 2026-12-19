import * as T from 'three';
import {createBlossomView} from '../src/blossom-view.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCues} from '../src/ui2/film-sound.mjs';
import {pathAt} from '../src/ui2/first-notes.mjs';
import {createCueTracker} from '../src/sound-cues.mjs';
import {createSceneScore,phraseFor} from '../src/scene-score.mjs';
import {relay,leanAt,windTurn,district} from '../src/district-relay.mjs';
import {nextLine,connectWords,priorAct} from '../src/second-line.mjs';
import {localStaging,compileStaging} from '../src/sheet-v2.mjs';
import {createWishRotation} from '../src/wish-suggestions.mjs';

test('Only the approach gets a rush of air. The end on the recording has no sweep',()=>{
 const cues=buildCues({});
 assert.equal(cues.filter(c=>c.kind==='rush').length,1);
 assert.deepEqual(cues.filter(c=>c.f>=318).map(c=>c.kind),['lock']);
});
test('The note reaches the four real tag pins and caret in order, then goes away',()=>{
 const points=Array.from({length:5},(_,i)=>({x:25+48*i,y:670+i*2}));
 for(const [i,ms] of [360,1000,1640,2280,3090].entries()){
  const {x,y}=pathAt(ms,points);assert.deepEqual({x,y},points[i]);
 }
 assert.equal(pathAt(3480,points).alpha,0);
});
test('The sea breeze crosses districts in sequence. No effect leaks into a protected request or the next scene',()=>{
 const frame=age=>relay({time:3+age,inputSession:{phase:'running',activeAt:3,staging:{show:'far_sea'}}});
 assert(leanAt(frame(1.38),10)>.9);assert.equal(leanAt(frame(1.38),-4),0);
 assert(leanAt(frame(3.98),-4)>.9);
 assert(district(frame(1.3),'garden')>0);assert.equal(district(frame(1.3),'west'),0);
 assert.equal(windTurn(frame(4)),2*Math.PI);assert.equal(frame(16),null);
 assert.equal(relay({time:4,inputSession:{phase:'running',activeAt:3,staging:{show:'far_sea',guard:{othersUnchanged:true}}}}),null);
});
test('The previous note must really be on the tree and still relevant',()=>{
 const world={time:8,inputSession:{phase:'done',activeAt:0,id:'a',staging:{show:'paper_note'}},paperWorld:{notes:[]}};
 assert.equal(priorAct(world),null);
 world.paperWorld.notes.push({created:1,location:'anchor',anchor:[1,2,3],author:'anna',id:'one'});
 assert.equal(priorAct(world).actor,'anna');world.time=169;assert.equal(priorAct(world),null);
});
test('Follow-up samples work in both languages without overriding independent requests',()=>{
 for(const [from,to] of Object.entries({paper_note:'homecoming',homecoming:'market',umbrella_bloom:'morning',far_sea:'spring',paper_snow:'tea',train:'homecoming',market:'bon_dance',lantern_night:'sky_lanterns'})){
  for(const lang of ['en','zh']){
   const t=nextLine({from})[lang],a=compileStaging(localStaging(t));
   const linked=connectWords(a,t,{from});
   assert.equal(linked.staging.show,to,t);assert.equal(linked.staging.link.from,from);
   assert.equal(connectWords(a,"Please don't do that",{from}),a);
   assert.equal(connectWords(a,"Show me fireworks",{from}),a);
   a.staging.guard.othersUnchanged=true;
   assert.equal(connectWords(a,t,{from}),a);
  }
 }
});
test('A reply spends a single turn on the tape, and an edit is always a new sentence',()=>{
 const r=createWishRotation(0,{period:4000}),line=nextLine({from:'far_sea'});
 r.offer(line,50);assert.equal(r.current(),line);assert.equal(r.tick(4049),false);
 assert.equal(r.capture('','en',line.en).source,'words');assert(r.tick(4050));
 assert.notEqual(r.current(),line);
 assert.equal(r.capture('different','en',line.en).text,'different');
 assert.equal(r.capture('','en',line.en).text,line.en);
});
test('The carved tags and their typed equivalents share the same opening voices',()=>{
 for(const [kind,show] of [['snow','paper_snow'],['lantern','lantern_night'],['market','market']]){
  const tracker=createCueTracker();
  tracker.update({time:0});
  const q={id:'one',phase:'running',expectedSceneKind:kind};
  assert.deepEqual(tracker.update({time:.1,inputSession:q}).map(v=>v.variant),[show]);
  assert.deepEqual(tracker.update({time:.25,inputSession:q}),[]);
 }
});
test('A shared recording answers at two different phrases. No third melody is audible',async()=>{
 const players=[],announced=[];
 const mixer=createSceneScore(url=>{
  const a={url,paused:true,volume:0,currentTime:0,duration:76,play(){this.paused=false;return Promise.resolve();},pause(){this.paused=true;}};
  players.push(a);return a;
 },s=>s.time,(name,pitch)=>announced.push([name,pitch]));
 const master={volume:1,paused:false},state={time:0};
 for(const [i,show] of ['paper_note','reunion'].entries()){
  state.inputSession={id:'m'+i,phase:'running',tapePitch:i+1,staging:{show}};
  for(let j=0;j<100;j++){
   state.time+=1/60;mixer.update(state,master);await Promise.resolve();
   assert(players.filter(a=>!a.paused&&a.volume>0).length+Number(master.volume>0)<=2);
  }
  assert.equal(mixer.status().phrase,phraseFor(state.inputSession));
  assert.equal(mixer.status().mix,1);
 }
 assert.equal(players.length,2);assert.equal(players[0].url,players[1].url);
 assert.deepEqual(announced,[['letters',1],['letters',2]]);
});

test('Strong wind carries actual folded petals and never stretches them into red streaks',()=>{
 const scene=new T.Scene(),tree=new T.Mesh(new T.BoxGeometry(2,3,2));
 const view=createBlossomView({scene,entities:new Map([['tree.lantern_tree',tree]]),parts:new Map()});
 const gust=scene.getObjectByName('Blossoms sweeping through the square and terrace');
 const matrix=new T.Matrix4(),scale=new T.Vector3();
 for(const style of ['spring','kitchen']){
  let sampled=0;
  for(let i=0;i<165;i++){
   view.frame({time:i*.05,windSpeed:.8,weather:'clear',inputSession:{phase:'running',activeAt:0,scenery:{style},staging:{wind:'lively',air:'none'}}});
   for(let n=0;n<gust.count;n++){
    gust.getMatrixAt(n,matrix);scale.setFromMatrixScale(matrix);
    assert.ok(Math.abs(scale.x-scale.y)<.0001&&Math.abs(scale.z-scale.y)<.0001);
    assert.ok(scale.x>0&&scale.x<1.63);
    sampled++;
   }
  }
  assert.ok(sampled>1000);
 }
});
