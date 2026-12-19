import fs from 'node:fs';
import {loadTownNavigation} from '../../app/runtime-cp64/src/town-navigation.mjs';
import {pathTo,navigationGraph} from '../../app/runtime-cp64/src/navigation.mjs';
import {createWorld,step} from '../../app/runtime-cp64/src/simulation.mjs';
import {beginInput,activateInput} from '../../app/runtime-cp64/src/input-session.mjs';
import {queueIntent} from '../../app/runtime-cp64/src/life-plans.mjs';
import {resolveActionItems} from '../../app/runtime-cp64/src/action-availability.mjs';
import {makeSheetRequest,parseSheet} from '../../app/runtime-cp64/decision-api.mjs';
import {shows} from '../../app/runtime-cp64/src/sheet-v2.mjs';
import {answerFixture} from '../runtime-cp61/fixture.mjs';
const read=n=>JSON.parse(fs.readFileSync(new URL('../../app/runtime-cp64/public/assets/'+n+'.json',import.meta.url)));
const nav=await loadTownNavigation(read,read('runtime-registry')),sites=read('stage-sites');
Object.assign(nav,{stageCameraSide:sites.normal,theatreSites:sites.theatre,bonSites:sites.bon});
const grid=new Map(nav.nodes.map((n,i)=>[n,i]));nav.clearFlight=p=>sites.flight[grid.get(p)]??false;
const graph=navigationGraph(nav),result=[];
for(const [age,seed] of [[0,62417],[120,62417],[400,90210]]){
 const base=createWorld(nav,seed);for(let i=0;i<age*20;i++)step(base,nav);
 for(const [show,def] of Object.entries(shows)){
 const s=structuredClone(base),text=show.replaceAll('_',' '),scale=['tea','paper_note','homecoming','train'].includes(show)?'two':show==='stillness'?'one':['music','play','spring'].includes(show)?'few':'town';
 const req=makeSheetRequest(text,{day_phase:s.day_phase,weather:s.weather,light:s.light,breeze:s.breeze,train_at_station:s.train.mode==='dwell',traveler_available:!s.eventGuests?.['resident.station_traveler']?.active,passenger_phase:s.passengers['resident.station_traveler'].phase==='waiting'?'waiting':'riding'});
 const plan=parseSheet(answerFixture(req,{reading:show==='stillness'?'still':'request',show,place:def.place,scale,energy:'lively',mood:'joyful'}),req);
 const items=resolveActionItems(plan.items,nav.activities.objectCatalog);
 beginInput(s,[],{source:'words',listening:true});const res=queueIntent(s,items,{continueInput:true,plan,sourceText:text,quietResponse:true},nav.activities.objectCatalog);activateInput(s,items,res.receipt.id,{plan,sourceText:text});
 const checked=new Set(),failed=[],fixed=new Set();
 function check(id,n){
 if(n==null||checked.has(id+'/'+n))return;
 const a=base.actors.find(a=>a.id===id),start=a?.mobile?a.node:nav.activities.eventTrips[id]?.portal;
 if(start==null){fixed.add(id);return;}
 checked.add(id+'/'+n);
 if(graph.components[start]!==graph.components[n]||!pathTo(nav,start,n).length)failed.push({id,start,n});
 }
 for(let i=0;i<1200;i++){
 step(s,nav);for(const [id,n] of Object.entries(s.sceneEvent?.slots??{}))check(id,n);
 for(const c of s.cueSheet?.cast??[])if(c.slot)check(c.id,c.node);
 for(const w of [s.craftWorld,s.paperWorld,s.neighborhoodWorld])for(const j of w.jobs)if(!j.context.fixed)for(const k of ['supplyNode','writingNode','destinationNode'])check(j.actor,j.context[k]);
 if(s.inputSession.phase==='done'&&!s.sceneEvent&&!s.setPiece)break;
 }
 result.push({show,age,assignments:checked.size,failed,fixed:[...fixed]});
 }
}
console.log(JSON.stringify(result));
