import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {scopedWish,prepareSpokenWish,stageForWish,stageStrength,streetLampWave,wishFlight} from '../src/wish-scenery.mjs';
import {createStreetDressing} from '../src/street-dressing.mjs';
const plan=(choice,items=[{kind:'macro',target:'light',action:'warm'}])=>({status:'change',items,resolution:{source:'jev-atmosphere',choice}});
const state=(style,time,phase='running')=>({time,birds:'fly',inputSession:{activeAt:0,phase,closingAt:6,scenery:{style,flight:true,lamps:true}}});
test('A local or explicitly preserved world cannot acquire a town-wide performance',()=>{
 const p=plan('tender');
 assert.equal(stageForWish({...p,resolution:{...p.resolution,expression:'small'}}),null);
 assert.equal(stageForWish({...p,status:'no_change'}),null);
 assert.equal(stageForWish({...p,resolution:{...p.resolution,scopeGuard:'explicit-others-unchanged'}}),null);
 assert.equal(stageForWish(p,'','resident.gardener'),null);
 assert.equal(stageForWish(plan('celebration'),'天气先别变，想让街坊们开心一点。').tint,false);
});
test('Street dressing unfurls from its hinge, and existing lamps respond in order',()=>{
 const scene=new THREE.Scene(),{frame,flags,steam}=createStreetDressing(scene),matrix=new THREE.Matrix4();
 function sizeAt(i){flags.getMatrixAt(i,matrix);return new THREE.Vector3().setFromMatrixScale(matrix).y;}
 frame(state('kitchen',0));const rest=sizeAt(0);
 frame(state('kitchen',1));assert(sizeAt(0)>rest*10);assert.equal(sizeAt(9),rest);assert(steam.visible);
 assert(streetLampWave(state('welcome',2),0)>.99);assert.equal(streetLampWave(state('welcome',2),11),0);
 frame(state('kitchen',8,'closing'));assert.equal(sizeAt(0),rest);assert(!steam.visible);
 frame(state('festivalCloth',4));assert(sizeAt(9)>.98);assert(!steam.visible);
 assert.equal(stageStrength(state('letters',5,'done')),0);
});
test('A flock pass is bounded, respects stopped birds and grace periods, and a greeting has available subjects',()=>{
 const s=state('letters',3.5);
 assert(wishFlight(s,'bird.paper_bird_0')[0]>5);assert.equal(wishFlight({...s,birds:'rest'},'bird.paper_bird_0'),null);
 assert.equal(wishFlight({...s,time:7.9},'bird.paper_bird_2'),null);
 const p={status:'change',items:[{kind:'resident',target:'resident.vendor_flower',action:'greet',label:'街坊听见了，向你挥挥手。'}],summary:'街坊听见了，向你挥挥手。',resolution:{source:'jev-gentle-reply',choice:'greeting'}};
 const world={residentActions:{'resident.station_attendant':{},'resident.quiet_reader':{requested:true}}};
 assert.deepEqual(prepareSpokenWish(p,world,'嗨').plan.items.map(i=>i.target),['resident.vendor_flower','resident.station_attendant']);
});

test('A separate keep clause protects the named field, including current rain, while a positive wish can execute',()=>{
 const words='Keep every light as it is; let the town celebrate.';
 assert.deepEqual(scopedWish(words),{words:'let the town celebrate',keep:['light']});
 assert.deepEqual(scopedWish('Keep every light as it is.'),{words:'Keep every light as it is.',keep:[]});
 const items=[{kind:'macro',target:'light',action:'warm',label:'灯光'}, {kind:'macro',target:'occasion',action:'reunion',label:'相聚'}];
 const town={weather:'clear',residentActions:{'resident.elder':{}}};
 const p=prepareSpokenWish(plan('celebration',items),town,words);
 assert(!p.plan.items.some(i=>i.target==='light'));assert.equal(p.scenery.lamps,false);
 assert.equal(p.scenery.tint,false);assert(p.plan.items.some(i=>i.action==='tap_music'));
 const wet=prepareSpokenWish(plan('celebration',items),{...town,weather:'rain'},'天气先别变，让街坊们开心一点。');
 assert.deepEqual(wet.plan.items.map(i=>i.target),['resident.elder']);
});
test('Transport failure acknowledges locally, identifies its source, and never overrides a refusal or explicit keep',async()=>{
 const {fetchSpokenDecision}=await import('../src/spoken-decision.mjs');
 const down={fetcher:async()=>{throw new TypeError('fetch failed')}};
 const get=(words,options)=>fetchSpokenDecision('local',words,words,{},{...options,listen:'old'});
 assert.equal((await get('下雪了',down)).plan.items[0].action,'snow');
 const hi=await get('hello',down);assert.equal(hi.model,null);assert.equal(hi.plan.resolution.source,'local-connection-response');
 await assert.rejects(get('保持原样',down));
 await assert.rejects(get('hello',{fetcher:async()=>({ok:false,status:403,json:async()=>({error:'Forbidden'})})}),/Forbidden/);
});
