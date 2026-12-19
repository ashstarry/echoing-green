import test from 'node:test';
import assert from 'node:assert/strict';
import {gradeTarget,createGrade,breathAmount,BREATH,BOW_SECONDS,windowLit} from '../src/sky-grade.mjs';
import {spotKind,spotEnvelope} from '../src/follow-spot.mjs';
import {preciseLine,PRECISE_FALLBACK,replyLines} from '../src/show-palettes.mjs';
import {puppetOrder,literalPuppets,giantImage} from '../src/sheet-v2.mjs';

const session=(phase,extra={})=>({phase,activeAt:0,closingAt:extra.closingAt,staging:{show:'tea',precise:[],guard:{},...extra.staging}});

test('Show sky grade is zero when idle and eases in and out around a show and its bow',()=>{
 assert.equal(gradeTarget({time:3,inputSession:null}),0);
 assert.equal(gradeTarget({time:3,inputSession:session('running')}),1);
 assert.equal(gradeTarget({time:3,inputSession:session('closing',{closingAt:2})}),1);
 assert.equal(gradeTarget({time:2+BOW_SECONDS+.1,inputSession:session('closing',{closingAt:2})}),0);
 const g=createGrade();assert.equal(g.frame({time:0,inputSession:null}),0);
 const s={time:0,inputSession:session('running')};let v=0;for(let i=1;i<=50;i++){s.time=i*.05;v=g.frame(s);}
 assert(v>.99);
 // An interpolated frame a fraction of a tick earlier never snaps the grade.
 s.inputSession=null;g.frame({...s,time:2.6});assert(g.frame({...s,time:2.58})>.9);
});
test('Breath dips the house lights for every typed sentence the same way, at most 1.2 s plus release',()=>{
 const q={phase:'listening',started:10,listenStarts:{}};
 assert.equal(breathAmount({time:9,inputSession:q}).dip,0);
 assert(Math.abs(breathAmount({time:10.3,inputSession:q}).dip-BREATH.dip)<1e-9);
 assert(breathAmount({time:10+BREATH.maxHold+BREATH.up+.01,inputSession:q}).dip===0);
 const answered={...q,phase:'running',activeAt:10.25};
 assert(breathAmount({time:10.4,inputSession:answered}).dip>0);
 assert.equal(breathAmount({time:10+BREATH.minHold+BREATH.up,inputSession:answered}).dip,0);
 assert.equal(breathAmount({time:10.3,inputSession:{phase:'running',started:10}}).dip,0);
});
test('Window choice is stable and grows with glow',()=>{
 const lit=f=>Array.from({length:40},(_,i)=>windowLit(i,f)).reduce((a,b)=>a+b,0);
 assert(lit(.5)<lit(.8)&&lit(.8)<=lit(1));assert.equal(lit(1),40);
});
test('Follow-spot is for small scenes; only-this gets the subtle pool',()=>{
 assert.equal(spotKind({inputSession:session('running')}),'scene');
 assert.equal(spotKind({inputSession:session('running',{staging:{show:'fireworks'}})}),null);
 assert.equal(spotKind({inputSession:session('running',{staging:{show:null,precise:[{target:'animal.garden_fox'}]}})}),'precise');
 assert.equal(spotKind({inputSession:session('running',{staging:{show:null,precise:[{target:'windmill.hill_windwheel'}],guard:{othersUnchanged:true}}})}),'only');
 assert(spotEnvelope({time:1,inputSession:session('running')})>.99);
 assert.equal(spotEnvelope({time:0,inputSession:session('running')}),0);
});
test('Precise slips name what moved and never use the stillness line unless the reading is still',()=>{
 assert.equal(preciseLine([{kind:'object',target:'windmill.hill_windwheel',action:'brisk'}]),'The windmill turns.');
 assert.equal(preciseLine([{kind:'object',target:'animal.garden_fox',action:'explore'}]),'The fox steps out.');
 assert.equal(preciseLine([{kind:'object',target:'star.sky_star_00',action:'twinkle'}]),'The stars twinkle.');
 assert.equal(preciseLine([],'one_thing'),PRECISE_FALLBACK);
 assert.equal(preciseLine([],'still'),replyLines.stillness);
 for(const t of ['resident.postman','resident.station_attendant','resident.water_companion'])for(const a of ['greet','umbrella_close','signal_train'])assert(preciseLine([{kind:'resident',target:t,action:a}]).length<40);
});
test('Shadow puppets follow the order of the words; giant scales instead of adding a mountain',()=>{
 assert.deepEqual(puppetOrder(['mountain','cat','giant'],'summon a giant sleepy cat').slice(0,2),['cat','mountain']);
 assert.equal(puppetOrder(['sea'],'A friendly dragon curling around the hilltop!')[0],'dragon');
 assert.deepEqual(literalPuppets('turn the tram into a submarine'),['train','boat']);
 assert.equal(puppetOrder(['sea'],'Make whales swim slowly past the upstairs windows.')[0],'fish');
 assert(giantImage([],'summon a giant sleepy cat')&&!giantImage([],'a small cat'));
});
test('Only-this and a lights lock never grade the town',()=>{
 assert.equal(gradeTarget({time:1,inputSession:session('running',{staging:{show:null,guard:{othersUnchanged:true}}})}),0);
 assert.equal(gradeTarget({time:1,inputSession:session('running',{staging:{guard:{lightsUnchanged:true}}})}),0);
});
test('A tag or trial that opens its own scene is graded like a show; a lone action is not',()=>{
 const q={id:'input-1-0',phase:'running',activeAt:0,sceneId:'scene-3',items:[]};
 assert.equal(gradeTarget({time:1,inputSession:q,sceneEvent:{id:'scene-3'}}),1);
 assert.equal(gradeTarget({time:1,inputSession:{...q,sceneId:null},setPiece:{id:'input-1-0/fallback'}}),1);
 assert.equal(gradeTarget({time:1,inputSession:{...q,sceneId:null}}),0);
});
