import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {makeSheetRequest,parseSheet} from '../decision-api.mjs';
import {fetchSpokenDecision} from '../src/spoken-decision.mjs';
import {bowHolding,startBow,holdBowPositions,ensemblePose} from '../src/ensemble.mjs';
import {beginInput} from '../src/input-session.mjs';
import {palettes,skyBase} from '../src/show-palettes.mjs';

const fixtures=JSON.parse(await readFile(new URL('./fixtures/live-answers-k3c.json',import.meta.url)));
function compile(id,adjust=()=>{}){
 const {state,answers}=structuredClone(fixtures[id]);
 adjust(answers,state.current);
 return parseSheet({answers},makeSheetRequest(state.user_utterance,state.current));
}
for(const [id,show] of Object.entries({
 'G01-01':'market','G01-05':'lantern_night','G10-13':'lantern_night','G04-15':'music',
 'G04-14':'lantern_night','G09-09':'rest','G02-06':'spring','G01-12':'reunion',
 'G07-17':'shadow_play','G04-07':'bon_dance','G12-14':'shadow_play'
}))test(id+' stages '+show+' from its saved first answer',()=>{
 const p=compile(id);
 assert.equal(p.staging.source,'model');assert.equal(p.staging.show,show);
 assert.deepEqual(p.staging.precise,[]);
 const literalActions={'G01-12':['warm_hands'],'G07-17':['converse','converse'],'G04-07':['applaud'],'G12-14':['glow']};
 assert.deepEqual(p.staging.literals.map(i=>i.action),literalActions[id]||[]);
 for(const i of p.staging.literals)assert(p.items.some(x=>x.target===i.target&&x.action===i.action));
});
test('Dusk needs precipitation in every palette, and market always has a lit and moving night',()=>{
 for(const [show,row] of Object.entries(palettes))for(const p of Object.values(row)){
  if(p.sky==='dusk')assert(['rain','snow'].includes(p.weather));
  // VF3: festival and moonlit are refined nights (base phase night); market is the festive night.
  if(skyBase(p.sky)==='night'&&show!=='rest')assert.notEqual(p.glow,'soft');
  if(show==='market'){
   assert.equal(p.sky,'festival');assert.equal(skyBase(p.sky),'night');assert(['warm','bright'].includes(p.glow));assert(['lively','gentle'].includes(p.wind));
  }
 }
 const p=compile('G01-01',(a,c)=>{c.day_phase='day';a.sky.choice='dusk';a.sky.probabilities.dusk=.5;});
 assert.equal(p.staging.sky,'dusk');
});
const flush=()=>new Promise(resolve=>setImmediate(resolve));
for(const ms of [200,1300,3900,4100,'error'])test('One request and one reply at '+ms,async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 let resolveResponse,fail,calls=0,receipt;
 const late=[],fetcher=()=>{calls++;return new Promise((res,rej)=>{resolveResponse=res;fail=rej;});};
 const result=fetchSpokenDecision('unused','word','word',{},{fetcher,onLate:id=>late.push(id)}).then(r=>receipt=r);
 const model={plan:compile('G04-07'),id:'saved'};
 const answer=()=>resolveResponse({ok:true,json:async()=>model});
 t.mock.timers.tick(ms==='error'?99:Math.min(3999,ms-1));await flush();assert.equal(receipt,undefined);
 if(ms==='error')fail(new TypeError('offline'));
 else if(ms<4000){t.mock.timers.tick(1);answer();}
 else{t.mock.timers.tick(1);await flush();assert.equal(receipt.plan.staging.source,'local');t.mock.timers.tick(100);answer();}
 await result;await flush();
 assert.equal(calls,1);assert.equal(receipt.plan.staging.source,ms<4000?'model':'local');
 if(ms==='error'||ms>4000)assert(receipt.plan.summary.endsWith(' (guessing)'));
 assert.deepEqual(late,ms===4100?['saved']:[]);
});
test('Bow snapshots standing participants, leaves walkers moving, and yields to the next sentence',()=>{
 const ids=['resident.postman','resident.courier'];
 const q={id:'a',sceneId:'scene',phase:'running',unlockedAt:8,staging:{show:'market',guard:{}},items:[]};
 const s={time:17,tick:340,inputSession:q,revision:1,sceneEvent:{id:'scene',slots:Object.fromEntries(ids.map(id=>[id,1]))},
  residents:Object.fromEntries(ids.map(id=>[id,{}])),actors:ids.map((id,i)=>({id,actualSpeed:i,mode:i?'walk':'idle',yaw:0,p:[i,0,0]}))};
 startBow(s,q);holdBowPositions(s,.05);
 assert.deepEqual(q.bow.standing,ids.slice(0,1));assert.equal(s.actors[1].actualSpeed,1);
 s.time+=1.45;assert(bowHolding(s,ids[0]));assert.equal(ensemblePose(s,ids[0])?.mood,'bow');
 s.time+=.05;assert(!bowHolding(s,ids[0]));
 s.time-=.05;assert(!beginInput(s,[],{listening:true}).accepted);assert(bowHolding(s,ids[0]));
 s.time+=.05;s.inputSession.phase='done';assert(beginInput(s,[],{listening:true}).accepted);assert(!bowHolding(s,ids[0]));
 assert.equal(s.inputSession.phase,'listening');
 for(const staging of [{show:'stillness',guard:{}},{show:'market',guard:{othersUnchanged:true}}]){
  const silent={...q,staging,bow:null};startBow(s,silent);assert.equal(silent.bow,null);
 }
});
