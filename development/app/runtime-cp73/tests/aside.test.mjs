import test from 'node:test';
import assert from 'node:assert/strict';
import {ASIDES,asideIds,rankedAsides,asideFor,mourning} from '../src/aside-choice.mjs';
import {bookDrawer,QUIET_TURNS} from '../src/wing-casting.mjs';
import {stageReply} from '../src/wing-story.mjs';
import {makeSheetRequest,parseSheet} from '../decision-api.mjs';
import {answerFixture} from '../../../work/runtime-cp61/fixture.mjs';
import {crossingKinds,crossingTimes} from '../src/plates/crossings.mjs';
import {setMood,lampHush,mood,MOOD} from '../src/crossing-mood.mjs';
import {localStaging,compileStaging} from '../src/sheet-v2.mjs';
import {footRoll,walkPose} from '../src/gait.mjs';

const ask=(text,choices,probabilities,state={})=>{
 const req=makeSheetRequest(text,state),raw=answerFixture(req,{reading:'feeling',show:'reunion',...choices});
 if(probabilities)raw.answers.aside={type:'choice',choice:Object.entries(probabilities).sort((a,b)=>b[1]-a[1])[0][0],probabilities:{...Object.fromEntries([...asideIds,'none'].map(k=>[k,0])),...probabilities}};
 return stageReply(parseSheet(raw,req),text,state);
};
test('The model chooses among all eleven side theatres, and each of them really crosses the town',()=>{
 assert.deepEqual([...asideIds].sort(),[...crossingKinds].sort());
 for(const kind of asideIds){
  assert(kind==='garden'||MOOD[kind]);assert(ASIDES[kind].length>40);
  const p=ask('Something I could never quite say',{},{[kind]:.8,none:.05},{day_phase:'night'});
  assert.equal(p.staging.aside[0],kind);
  if(!['firefly','planet'].includes(kind)||!['day','golden','dawn'].includes(p.staging.sky))assert.equal(p.echo.ranked[0],kind);
  const q={id:kind,activeAt:10,staging:p.staging,selectedPiece:p.pieceKind};bookDrawer({wishMemory:{}},q,p);
  assert(q.accent&&crossingTimes(q.accent),kind);
 }
});
test('A wish for less, for one thing, or for nothing extra keeps the side stage closed',()=>{
 assert.deepEqual(rankedAsides({choice:'none',probabilities:{none:.8,reef:.1}}),[]);
 assert(!ask('A thought',{},{none:.9}).echo);
 assert(!ask('A thought',{only_this:'yes'},{fair:.9}).echo);
 assert(!ask('please stop',{reading:'still',show:'stillness'},{fair:.9}).echo);
 // an answer from a server which does not know the question still brings one
 const req=makeSheetRequest('I miss the old house',{}),raw=answerFixture(req,{reading:'feeling',show:'paper_note'});delete raw.answers.aside;
 const p=parseSheet(raw,req);assert.equal(p.staging.source,'model');assert(stageReply(p,'I miss the old house').echo.ranked.length>1);
});
test('Consecutive wishes bring different theatres, also when the model keeps naming the same one',()=>{
 const s={wishMemory:{}},seen=[];
 for(let i=0;i<12;i++){
  const p=ask('Rush hour again',{},{railsky:.7,planet:.1,balloon:.06,fair:.05,band:.04},{day_phase:'night'});
  const q={id:'q'+i,activeAt:0,staging:p.staging,selectedPiece:p.pieceKind};bookDrawer(s,q,p);
  const k=q.accent?.sea.variant;assert(k);assert(!seen.slice(-QUIET_TURNS).includes(k));seen.push(k);
 }
 assert(new Set(seen).size>=4);
});
test('Wet paper stays indoors, and lights of the dark wait for the dark',()=>{
 const plan={staging:{show:'umbrella_bloom',weather:'rain',sky:'night',aside:['firefly','balloon','mill']}};
 assert.equal(asideFor(plan,'rain')[0],'mill');
 assert(!asideFor({staging:{show:'spring',weather:'clear',sky:'day',aside:['firefly']}},'noon').includes('firefly'));
});
test('Town lights go down as the visitors pass and come back to exactly their own level',()=>{
 setMood('firefly',6,-1,1);assert(lampHush(8,0)<.2);setMood('firefly',20,9,1);assert.equal(lampHush(8,0),1);setMood(null);assert.equal(mood.amount,0);assert.equal(lampHush(0,0),1);
});
test('The walk is periodic, lands on the heel, leaves from the toe, and stands still when they do',()=>{
 assert(footRoll(.001)<-.25);assert(Math.abs(footRoll(Math.PI*.5))<.02);assert(footRoll(Math.PI*.99)>.5);
 for(let i=0;i<40;i++)assert(Math.abs(footRoll(i*Math.PI/20)-footRoll(i*Math.PI/20-1e-4))<.01);
 assert(Math.abs(footRoll(0)-footRoll(2*Math.PI-1e-6))<.01);
 const rest=walkPose({id:'resident.elder',yaw:0,actualSpeed:0},1,0);for(const k of ['bob','shift','roll','twist','lean','head'])assert.equal(Math.abs(rest[k]),0);
});
test('Naming a sky lantern sends one up; carrying, refusing or brightening lanterns does not',()=>{
 for(const t of ['Send a sky lantern to someone I miss','放一盏天灯给远方的人','让灯笼飞上天空','把心愿送上天空','Let the lanterns float up to the moon'])assert.equal(localStaging(t,{}).show,'sky_lanterns',t);
 for(const t of ['不要放天灯','Light the lanterns along the street','点灯笼','turn the lanterns up','Please no sky lanterns, just rain'])assert.notEqual(localStaging(t,{}).show,'sky_lanterns',t);
});

test('A feeling that happens to contain a word of refusal still brings both stages; a real refusal does not',()=>{
 const st={day_phase:'night',weather:'clear'},reply=t=>stageReply(compileStaging(localStaging(t,st),st),t,st);
 for(const t of ["I can't sleep.","I'll never forget her.","I don't know what to do with my life.","There's no place like home.","I have to leave tomorrow.","I can't stop smiling.","No more exams!",'今天特别开心','我睡不着','别难过','停不下来地想你','只有我一个人','别人都有家可回'])assert.ok(reply(t).echo,t);
 for(const t of ['Please be quiet.','Good night.','Stop the music.',"Don't change anything.",'别放烟花','不要下雨','安静一点','Leave it as it is.'])assert.ok(!reply(t).echo,t);
 for(const [t,no] of [['Stop the music.','music'],['别放烟花','fireworks'],['不要下雨','umbrella_bloom']])assert.notEqual(reply(t).staging.show,no,t);
 const wet=localStaging("It's raining and I'm hungry.",st);assert.deepEqual([wet.show,wet.weather],['market','rain']);
});

test('A death is met gently: never the jolly band, the fair or a dance, with or without a server',()=>{
 const st={day_phase:'night',weather:'clear'};
 for(const t of ['My cat died last week.','Grandpa passed away.','外婆去世了','我的狗不在了','It was his funeral today.']){
  const r=stageReply(compileStaging(localStaging(t,st),st),t,st);
  assert.ok(['sky_lanterns','paper_note','lantern_night'].includes(r.staging.show),t+' '+r.staging.show);
  assert.ok(r.echo&&!r.echo.ranked.some(k=>['band','fair','balloon','garden'].includes(k)),t);
 }
 for(const t of ['笑死了','My phone died.','饿死了'])assert.ok(!mourning(t),t);
});
