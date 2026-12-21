import {palettes} from '../src/show-palettes.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {makeSheetRequest,makeRequest,parseSheet,parsePlan} from '../decision-api.mjs';
import {localStaging,compileStaging,shows,garnishes,nouns,stagingSheet} from '../src/sheet-v2.mjs';
import {rules} from '../src/sheet-questions.mjs';
import {answerFixture} from '../../../work/runtime-cp61/fixture.mjs';
import {fetchSpokenDecision,listenMode} from '../src/spoken-decision.mjs';
import {objectCatalog} from '../src/object-actions.mjs';
import {supportsResident} from '../src/life-plans.mjs';
import {choosePiece} from '../src/set-pieces.mjs';
const registry=JSON.parse(await readFile(new URL('../public/assets/runtime-registry.json',import.meta.url)));
const catalog=objectCatalog(registry);
function evaluate(choices={},state={},text='The echo of a wish',adjust=()=>{}){
 const req=makeSheetRequest(text,state);
 const raw=answerFixture(req,{show:'market',reading:'request',...choices});
 adjust(raw.answers);return parseSheet(raw,req);
}
test('One English sheet includes literal scopes, available rituals and scene places',()=>{
 const req=makeSheetRequest('please',{selected_entity:'moon.paper_crescent',memory_count:1,paper_count:1,completed_trips:1});
 assert.equal(req.model,'typesafe/jev-1.14');assert.equal(JSON.parse(req.state).rules,rules);
 assert.equal(Object.keys(req.questions).length,141);
 assert.equal(Object.keys(req.questions).filter(x=>x.startsWith('scope:')).length,48);
 assert.equal(Object.keys(req.questions.show.criteria).length,20);assert.equal(Object.keys(req.questions.aside.criteria).length,12);assert.equal(Object.keys(req.questions.place.criteria).length,9);
 for(const k of ['craft:putaway','craft:recall','paper:read','journey:welcome','train:hold','neighborhood:spring','cloud:market'])assert(req.questions.ritual.criteria[k]);
 assert(!makeSheetRequest('one',{memory_count:0,train_at_station:false}).questions.ritual.criteria['craft:recall']);
 assert(!makeSheetRequest('one',{train_at_station:false}).questions.ritual.criteria['train:hold']);
 for(const q of Object.values(req.questions)){assert.doesNotMatch(JSON.stringify(q),/[\u3400-\u9fff]/);assert.equal(q.type,'choice');}
 assert(!req.questions.intent_status);assert(!req.questions['scope:weather']);
 assert.equal(Object.keys(req.questions).filter(id=>id.startsWith('image:')).length,29);
});
test('Exact actions pass only with confident scope and action, optional selected member and availability',()=>{
 const fox={'object.fox':'greet','scope:object.fox':'group',only_this:'yes'};
 let p=evaluate(fox);assert.equal(p.staging.show,null);assert.equal(p.staging.scale,'one');assert(p.staging.guard.othersUnchanged);
 assert.deepEqual(p.items.map(x=>[x.target,x.action]),[['animal.garden_fox','greet']]);
 assert.equal(evaluate({...fox,'scope:object.fox':'no'}).staging.show,null);
 assert.equal(evaluate(fox,{},'fox',a=>{a['object.fox'].probabilities.greet=.55;a['object.fox'].probabilities.look=.45;}).staging.show,null);
 p=evaluate({reading:'one_thing',selected_object:'glow','scope:selected_object':'yes'},{selected_entity:'moon.paper_crescent'});
 assert.equal(p.items[0].target,'moon.paper_crescent');assert.equal(p.staging.guard.othersUnchanged,false);
 p=evaluate({'resident.station_traveler':'ride_once','scope:resident.station_traveler':'yes'},{train_at_station:false});
 assert.equal(p.staging.precise.length,0);
 const named=evaluate({ritual:'paper:share'});assert.equal(named.items[0].action,'share');assert.equal(named.staging.scale,'two');assert.equal(named.pieceKind,null);
});
test('All show defaults, physical constraints and independent positive channels',()=>{
 for(const [show,def] of Object.entries(shows)){
  const p=evaluate({show,reading:show==='stillness'?'still':'feeling'});
  assert.equal(p.staging.show,show);assert.equal(choosePiece(p),def.piece);
  for(const [k,v] of Object.entries(palettes[show]?.calm||def.defaults))if(v!=='as_is')assert.equal(p.staging[k],v);
 }
 for(const [show,weather] of [['fireworks','clear'],['sky_lanterns','clear'],['umbrella_bloom','rain'],['paper_snow','snow']])assert.equal(evaluate({show,weather:'rain'}).staging.weather,weather);
 const p=evaluate({show:'market',sky:'day',weather:'rain',glow:'bright',wind:'lively',air:'leaves',place:'pond',lead:'postman'});
 assert.deepEqual([p.staging.place,p.staging.lead,p.event,p.staging.sky,p.staging.air],['pond','postman','market','day','leaves']);
 assert(p.items.some(x=>x.target==='weather'&&x.action==='rain'));assert(p.items.some(x=>x.target==='resident.postman'));
});
test('Recent shows vary only at half the winning probability, confidence never empties a show',()=>{
 const ranked=p=>a=>Object.assign(a.show.probabilities,{market:.52,reunion:p});
 const state={history:['market',null]};
 assert.equal(evaluate({},state,'a',ranked(.26)).staging.show,'reunion');
 const p=evaluate({scale:'town',energy:'festive'},state,'a',ranked(.25)).staging;
 assert.deepEqual([p.show,p.runnerUp,p.scale,p.energy],['market','reunion','town','lively']);
 assert.equal(evaluate({},{history:['market','play','tea']},'a',ranked(.26)).staging.show,'market');
});
test('Imagery has a fixed priority, threshold, finite atlas cells and working targets',()=>{
 const p=evaluate({show:'shadow_play',...Object.fromEntries(nouns.map(n=>['image:'+n,'yes']))},{},'dream',a=>a['image:bread'].probabilities.yes=.59);
 assert.deepEqual(p.items.filter(x=>x.kind!=='macro'),['letter','sea','moon'].map(n=>garnishes[n]));
 for(const i of Object.values(garnishes))assert(i.kind==='resident'?supportsResident(i.target,i.action):catalog[i.target]?.actions.some(a=>a.id===i.action),JSON.stringify(i));
 const sheet=stagingSheet({focus:{},leads:[]},{...p.staging,imagery:['ghost','time','giant','fire']},{actors:[],activities:{objectCatalog:catalog}});
 // VF2: the sentence's own words lead; "giant" scales the lead puppet instead of summoning a mountain.
 assert.deepEqual(sheet.imagery,['dream','smoke','light']);assert.equal(sheet.giant,true);
});
test('Readings, negation, channel locks and no-model receipts',async()=>{
 for(const reading of ['request','feeling','impossible','one_thing'])assert.equal(evaluate({reading}).staging.show,'market');
 assert.equal(evaluate({reading:'greeting'}).staging.show,'market');
 assert.equal(evaluate({reading:'hostile',scale:'one'}).staging.scale,'town');
 const noise=t=>evaluate({reading:'noise'},{},t).staging;
 assert.equal(noise(' KJ5 ').show,noise('kj5').show);assert.deepEqual([noise('a').scale,noise('a').energy],['few','gentle']);
 assert.equal(evaluate({negated:'yes'}).staging.show,'stillness');
 assert.equal(evaluate({negated:'yes',ritual:'craft:tea'}).staging.show,'tea');
 const stop=evaluate({reading:'still'},{},'turn everything off');assert.equal(stop.event,null);assert.deepEqual(stop.items.map(i=>i.action),['soft','night']);
 const locked=evaluate({show:'fireworks',weather:'clear'},{weather:'rain'},'Celebrate, keep the weather unchanged, keep the lights the same');
 assert(locked.staging.guard.weatherUnchanged&&locked.staging.guard.lightsUnchanged);assert.equal(locked.staging.weather,'rain');
 assert(!locked.items.some(i=>['festival','day_phase','light','weather'].includes(i.target)));
 for(const [text,show] of [['open the night market','market'],['let it snow','paper_snow'],['a guitar','music'],['light the paper lanterns','lantern_night']])assert.equal(localStaging(text).show,show);
 assert(new Set(Array.from({length:20},(_,i)=>localStaging(String(i)).show)).size>=4);
 const bad=parseSheet({answers:{}},makeSheetRequest('a kite'));assert.equal(bad.staging.source,'local');
 const receipt=await fetchSpokenDecision('unused','x','open the night market',{},{offline:true});assert.equal(receipt.plan.staging.source,'local');
 assert(compileStaging(localStaging('hello')).items.length>0);
});
test('Old wire and parser remain selectable, and v2 sends one complete original utterance',async()=>{
 const text='hello';const old=makeRequest(text),raw=answerFixture(old);
 assert(old.questions.intent_status);assert(!old.questions.show);assert(!parsePlan(raw,old).staging);
 assert.equal(listenMode('','old'),'old');assert.equal(listenMode('?listen=old','v2'),'old');assert.equal(listenMode('',null),'v2');
 const bodies=[];const plan=evaluate();
 await fetchSpokenDecision('mock','stripped','original',{}, {fetcher:async(_,init)=>{bodies.push(JSON.parse(init.body));return {ok:true,json:async()=>({plan})};}});
 assert.deepEqual(bodies,[{poem:'original',state:{},listen:'v2'}]);
});
test('Loopback authorities retain exact same-origin checks',async()=>{
 const {localOrigin}=await import('../server.mjs');
 for(const host of ['127.0.0.1:4240','localhost:4240']){
  assert(localOrigin(host,'http://'+host));assert(localOrigin(host));
  assert(!localOrigin(host,'http://localhost:4241'));assert(!localOrigin(host,'https://'+host));
 }
 assert(!localOrigin('localhost.attacker:4240'));assert(!localOrigin('127.0.0.1:4240@other'));
});
import {loadTownNavigation} from '../src/town-navigation.mjs';
import {createWorld,step} from '../src/simulation.mjs';
import {beginInput,activateInput,inputBusy,abortInput} from '../src/input-session.mjs';
import {queueIntent} from '../src/life-plans.mjs';
import {ensemblePose} from '../src/ensemble.mjs';
async function town(){
 const read=async n=>JSON.parse(await readFile(new URL('../public/assets/'+n+'.json',import.meta.url)));
 const nav=await loadTownNavigation(read,structuredClone(registry));return {nav,s:createWorld(nav)};
}
function submit(s,nav,plan){
 const options={plan,source:'words',sourceText:'A mixed wish',quietResponse:true,preserveOthers:plan.staging.guard.othersUnchanged};
 assert(beginInput(s,[],{source:'words',listening:true}).accepted);
 const receipt=queueIntent(s,plan.items,options,nav.activities.objectCatalog);assert(receipt.accepted);
 activateInput(s,plan.items,receipt.receipt.id,options);
}
test('Accepted batches keep the chosen event in simultaneous rain and honour a locked weather handoff',async()=>{
 const {nav,s}=await town();
 submit(s,nav,evaluate({show:'umbrella_bloom'}));
 for(let i=0;i<161;i++)step(s,nav);
 assert.equal(s.weather,'rain');assert(inputBusy(s));assert(!beginInput(s,[]).accepted);
 // The host can dismiss the foreground show and leave the weather in place.
 abortInput(s);for(let i=0;i<60&&inputBusy(s);i++)step(s,nav);
 assert.equal(s.weather,'rain');assert(!inputBusy(s));
 submit(s,nav,evaluate({show:'market',sky:'day',air:'leaves',lead:'postman',place:'pond'},{weather:'rain'},'Open the market, keep the weather the same'));
 for(let i=0;i<35;i++){step(s,nav);assert.equal(s.weather,'rain');}
 assert.equal(s.sceneEvent.kind,'market');assert.equal(s.day_phase,'day');assert(s.craftWorld.leaves.some(p=>p.sheetAir));
 assert.deepEqual(s.wishMemory.listenHistory,['umbrella_bloom','market']);
 assert.equal(s.inputSession.sceneSheet.focus.entityId,'resident.water_visitor');
});
test('Precise follow-spot caps the observing neighbours and an only-this wish suppresses them',async()=>{
 const {nav,s:base}=await town();
 for(const only_this of ['yes','no']){
  const s=structuredClone(base),plan=evaluate({reading:'one_thing','resident.quiet_reader':'close_book','scope:resident.quiet_reader':'yes',only_this});
  submit(s,nav,plan);
  const observers=new Set();
  for(let i=0;i<35;i++){
   step(s,nav);
   for(const id of Object.keys(s.residents))if(ensemblePose(s,id,nav.activities.spaces)?.mood==='watch')observers.add(id);
  }
  assert.equal(s.setPiece,undefined);assert.equal(s.sceneEvent,null);
  assert(only_this==='yes'?observers.size===0:observers.size>=2&&observers.size<=3);
 }
});
test('A stop retires the running performance and does not schedule a fresh lantern scene',async()=>{
 const {nav,s}=await town();submit(s,nav,evaluate({show:'market'}));
 for(let i=0;i<161;i++)step(s,nav);
 assert(inputBusy(s));assert(!beginInput(s,[]).accepted);abortInput(s);
 submit(s,nav,evaluate({reading:'still'},{},'turn everything off'));
 for(let i=0;i<40;i++)step(s,nav);
 assert.equal(s.day_phase,'night');assert.equal(s.light,'soft');assert.equal(s.sceneEvent.kind,'market');
 assert(['closing','release'].includes(s.sceneEvent.phase));assert(!s.sceneEvent.next);assert(!s.setPiece);
});
