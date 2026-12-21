import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeSheetRequest,parseSheet} from '../decision-api.mjs';
import {palettes,replyLines,defaultScale,PRECISE_FALLBACK} from '../src/show-palettes.mjs';
import {localStaging,compileStaging,roleActions} from '../src/sheet-v2.mjs';
import {createHouseLights} from '../src/house-lights.mjs';

function fixture(id,adjust=()=>{}){
 const {state,answers}=JSON.parse(readFileSync(new URL('./fixtures/k3b/'+id+'.json',import.meta.url)));
 const request=makeSheetRequest(state.user_utterance,state.current);
 adjust(answers);
 return parseSheet({answers},request);
}
const targets=p=>p.items.map(i=>[i.target,i.action]);
for(const [id,show] of Object.entries({'G13-01':'lantern_night','G13-11':'market'})){
 test(id+' greets and plays '+show,()=>{
  const p=fixture(id);
  assert.deepEqual([p.staging.reading,p.staging.show,p.staging.scale,p.staging.energy],['greeting',show,'few','gentle']);
  assert(p.event);assert.equal(p.summary,replyLines[show]);
 });
}
for(const [id,show] of Object.entries({'G12-01':'shadow_play','G12-07':'shadow_play','G12-12':'fireworks','G12-14':'shadow_play'})){
 test(id+' performs an impossible wish',()=>{
  const p=fixture(id);assert.equal(p.staging.show,show);
  assert.deepEqual(p.staging.precise,[]);assert(p.event);
  if(id==='G12-01')assert(p.staging.imagery.includes('cat'));
 });
}
for(const [id,pair] of Object.entries({
 'G11-03':['animal.garden_fox','explore'],
 'G11-07':['resident.kite_child','kite_play'],'G11-09':['animal.garden_fox','greet'],
 'G11-19':['resident.child_runner','hop']
})){
 test(id+' addresses the named role',()=>{
  const p=fixture(id);assert.deepEqual(targets(p),[pair]);
  assert.equal(p.staging.scale,'one');assert.equal(p.event,null);assert.equal(p.pieceKind,null);
  assert.equal(p.staging.guard.othersUnchanged,['G11-07','G11-09','G11-19'].includes(id));
 });
}
test('G11-06 keeps the directed delivery as a garnish below the precise threshold',()=>{
 const p=fixture('G11-06');assert(p.staging.show);assert.deepEqual(p.staging.precise,[]);
 assert(targets(p).some(([id,action])=>id==='resident.postman'&&action==='letter_round'));
});
test('Absolute scope without a usable lead or literal acknowledges quietly',()=>{
 const p=fixture('G11-07',a=>a.lead.probabilities.children=.59);
 assert.deepEqual(p.items,[]);assert.equal(p.staging.show,null);assert.equal(p.summary,PRECISE_FALLBACK); // VF2: an exclusive wish never gets the stillness line
});
test('Strong lead drops unrelated literals unless independently scoped at .8',()=>{
 const plan=scope=>fixture('G11-03',a=>{
  Object.assign(a['resident.elder'],{choice:'sip_tea'});a['resident.elder'].probabilities.sip_tea=.95;a['resident.elder'].probabilities.keep=0;
  Object.assign(a['scope:resident.elder'],{choice:'yes'});a['scope:resident.elder'].probabilities.yes=scope;
 });
 assert.equal(plan(.79).items.length,1);assert.equal(plan(.8).items.length,2);
});
test('G03-03 ritual retains family identity and dispatches just its actual job',()=>{
 const p=fixture('G03-03');assert.equal(p.staging.show,'paper_note');
 assert.deepEqual(targets(p),[['paper','hang']]);assert.equal(p.summary,replyLines.paper_note);
 const below=fixture('G03-03',a=>{a.ritual.probabilities.none=.60;});
 assert.deepEqual(below.staging.precise,[]);
});
test('G02-03 keeps fireworks at night and at town scale, suppressing a weak musician',()=>{
 const p=fixture('G02-03');
 assert.deepEqual([p.staging.sky,p.staging.weather,p.staging.glow,p.staging.wind,p.staging.scale,p.staging.lead],['night','clear','bright','lively','town','anyone_nearby']);
 assert(!p.staging.imagery.includes('time'));assert(!('image:time' in makeSheetRequest('time').questions));
});
test('Six distinct mood palettes per performance, with physical constraints and a reply for each',()=>{
 for(const [show,moods] of Object.entries(palettes)){
  assert.equal(new Set(Object.values(moods).map(p=>JSON.stringify(p))).size,6);
  for(const [mood,expected] of Object.entries(moods)){
   const p=fixture('G02-03',a=>{
    for(const [id,choice] of Object.entries({show,mood,scale:'two',sky:'as_is',air:'as_is',wind:'as_is',glow:'as_is',weather:'as_is'})){
     a[id].choice=choice;a[id].probabilities[choice]=1;
    }
   });
   for(const [k,v] of Object.entries(expected))assert.equal(p.staging[k],v,show+' '+mood+' '+k);
   assert.equal(p.staging.scale,defaultScale[show]);assert.equal(p.summary,replyLines[show]);
   assert.equal(compileStaging({...p.staging,source:'local'}).summary,p.summary+' (guessing)');
   assert.notDeepEqual([expected.sky,expected.glow,expected.wind,expected.air],['dusk','warm','gentle','none']);
  }
 }
 assert.equal(Object.keys(roleActions).length,10);
});
test('Thresholds on palette overrides, greetings and negation',()=>{
 const plan=value=>fixture('G13-11',a=>{a.show.probabilities.market=value;a.sky.choice='day';a.sky.probabilities.day=value;});
 assert.equal(plan(.49).staging.sky,palettes.market[plan(.49).staging.mood].sky);
 assert.equal(plan(.5).staging.sky,'day');
 assert.equal(plan(.44).staging.show,localStaging('whos cooking inside that big building at the back').show);
 const p=fixture('G12-07',a=>{a.reading.probabilities.impossible=.29;a.reading.probabilities.feeling=.3;});
 assert.equal(p.staging.show,'morning');
});
test('House lights use existing show envelope and respect the lighting lock',()=>{
 for(const show of ['tea','paper_note','homecoming','music','reunion','rest','train']){
  const house=createHouseLights(),s={time:2,inputSession:{phase:'running',activeAt:0,staging:{show,guard:{}}}};
  assert(house.frame(s,0)>=.62&&house.value()<=.75);
  s.inputSession.staging.guard.lightsUnchanged=true;assert.equal(house.frame(s,0),1);
  s.inputSession.phase='done';assert.equal(house.frame(s,0),1);
 }
});

import {loadTownNavigation} from '../src/town-navigation.mjs';
import {createWorld,step,restore} from '../src/simulation.mjs';
import {beginInput,activateInput} from '../src/input-session.mjs';
import {queueIntent} from '../src/life-plans.mjs';
import {ensemblePose} from '../src/ensemble.mjs';
const asset=async n=>JSON.parse(readFileSync(new URL('../public/assets/'+n+'.json',import.meta.url)));
const nav=await loadTownNavigation(asset,await asset('runtime-registry'));
test('Greeting curtain plays before the show batch starts',()=>{
 const s=createWorld(nav),p=fixture('G13-01'),opt={plan:p,source:'words',quietResponse:true};
 beginInput(s,[],{source:'words',listening:true});
 const r=queueIntent(s,p.items,opt,nav.activities.objectCatalog);
 activateInput(s,p.items,r.receipt.id,opt);
 for(let i=0;i<15;i++)step(s,nav);
 assert.equal(s.sceneEvent,null);assert.equal(s.day_phase,'dusk');
 assert(Object.keys(s.residents).some(id=>ensemblePose(s,id,nav.activities.spaces)?.mood==='greeting'));
 for(let i=0;i<13;i++)step(s,nav);
 assert.equal(s.sceneEvent.kind,'lantern');assert.equal(s.day_phase,'night');
});
test('Resuming an incomplete kite-child pose restores the authored body scale',()=>{
 const s=createWorld(nav),child=s.actors.find(a=>a.id==='resident.kite_child'),scale=child.scale;
 delete child.scale;
 const restored=restore(JSON.stringify(s),nav);
 assert.equal(restored.actors.find(a=>a.id===child.id).scale,scale);
});
test('Role runner-up at .35 can win over keep, and .34 uses the role default',()=>{
 const plan=p=>fixture('G11-03',a=>{
  Object.assign(a['object.fox'],{choice:'keep'});
  Object.assign(a['object.fox'].probabilities,{keep:.6,sniff:p});
 });
 assert.equal(plan(.35).items[0].action,'sniff');assert.equal(plan(.34).items[0].action,'explore');
});
test('Absolute offline reply preserves scope when no model is available',()=>{
 const p=compileStaging(localStaging('Move only that one child holding the kite.'));
 assert.deepEqual(targets(p),[['resident.kite_child','kite_play']]);assert.equal(p.event,null);
 assert.equal(compileStaging(localStaging('Only this unknown object.')).summary,PRECISE_FALLBACK+' (guessing)');
});

import {interpolateWorld} from '../src/presentation.mjs';
test('Local few-scale inspection can present the latest tick without a frame fraction',()=>{
 const s=createWorld(nav);
 const p=compileStaging(localStaging('3',s),s),opt={plan:p,quietResponse:true};
 assert.equal(p.staging.scale,'few');
 beginInput(s,[],{listening:true});const r=queueIntent(s,p.items,opt,nav.activities.objectCatalog);
 activateInput(s,p.items,r.receipt.id,opt);
 const prior=structuredClone(s);step(s,nav);
 for(const alpha of [undefined,NaN]){
  const frame=interpolateWorld(prior,s,alpha);
  assert.equal(frame.time,s.time);
  assert.deepEqual(frame.boatJourney.p,s.boatJourney.p);
  assert.deepEqual(frame.actors.find(a=>a.id==='resident.kite_child').p,s.actors.find(a=>a.id==='resident.kite_child').p);
 }
});

test('Exclusive object subset dispatches only matching registered lilies',()=>{
 const p=fixture('G11-20');
 assert.equal(p.items.length,8);assert(p.items.every(i=>i.target.startsWith('plant.water_lily_')));
});
