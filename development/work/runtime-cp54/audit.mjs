import {setup,step,runInput,queueIntent,inputBusy} from './audit-utils.mjs';
import {prepareSpokenWish,streetLampWave,stageStrength} from '../../app/runtime-cp54/src/wish-scenery.mjs';
import {restore,serialize} from '../../app/runtime-cp54/src/simulation.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
const file='outputs/runtime-checkpoint-54/';
const raw=[...JSON.parse(readFileSync(file+'original-plans.json')),...JSON.parse(readFileSync(file+'holdout.json'))];
const corrected=JSON.parse(readFileSync(file+'constraints.json'));
const rows=raw.map(row=>corrected.find(x=>x.wish===row.wish)||row);
const data=[];
for(const [seed,warm] of [[62417,10],[1127,42]])for(const row of rows){
 const {s,nav}=setup(seed,warm);
 const {plan,scenery}=prepareSpokenWish(row.plan,s,row.wish);
 const record={seed,wish:row.wish,style:scenery?.style||null,actions:plan.items.map(i=>i.target+'='+i.action)};
 if(!plan.items.length){data.push({...record,outcome:plan.status});continue;}
 const base=s.time,targets=plan.items.map(i=>i.target);
 runInput(s,plan.items,()=>queueIntent(s,plan.items,{source:'words',sourceText:row.wish,preserveOthers:!!plan.resolution?.scopeGuard},nav.activities.objectCatalog));
 s.inputSession.scenery=scenery;
 let level=0,lamps=0,flight=0,first=null,restored=false;
 for(let k=0;k<3400&&inputBusy(s);k++){
  step(s,nav);const strength=stageStrength(s);
  if(first===null&&strength>=.5)first=+(s.time-base).toFixed(2);
  level=Math.max(level,strength);lamps=Math.max(lamps,Array.from({length:12},(_,n)=>streetLampWave(s,n)>.5).filter(Boolean).length);
  flight=Math.max(flight,...Object.values(s.movers).map(m=>Math.abs((m.wishOffset||[0])[0])));
  if(k===53){const copy=restore(serialize(s),nav);restored=stageStrength(copy)===strength&&JSON.stringify(copy.inputSession.scenery)===JSON.stringify(s.inputSession.scenery);}
 }
 data.push({...record,firstHalf: first,level,lamps,flight:+flight.toFixed(2),restored,outcome:s.inputSession.outcome,phase:s.inputSession.phase,seconds:+(s.time-base).toFixed(1),jobs:s.intentRuntime.jobs.filter(j=>s.inputSession.requestIds.includes(j.requestId)).map(j=>j.status)});
}
writeFileSync(file+'executions.json',JSON.stringify(data,null,2));
console.table(data.map(({seed,style,firstHalf,lamps,flight,phase,outcome})=>({seed,style,firstHalf,lamps,flight,phase,outcome})));
