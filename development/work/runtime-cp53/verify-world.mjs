import {readFileSync,writeFileSync} from 'node:fs';
import {setup,step,runInput,queueIntent,inputBusy} from './audit-utils.mjs';
import {conversationGesture} from '../../app/runtime-cp53/src/plaza-conversation.mjs';
import {restore,serialize} from '../../app/runtime-cp53/src/simulation.mjs';
const root='outputs/runtime-checkpoint-53/';
const plans=JSON.parse(readFileSync(root+'revised.json'));
const reports=[];
for (const [seed,warm] of [[62417,10],[1127,32],[83207,64]]) {
 for (const [idx,{wish,plan}] of plans.entries()) {
  if(!plan.items.length)continue;
  const {s,nav}=setup(seed,warm),start=s.time;
  const roles=new Map();let peakPairs=0,firstPair=null,peakPetals=0,watchSeconds=0,restored=false,resumedEqual=null;
  runInput(s,plan.items,()=>queueIntent(s,plan.items,{source:'words',sourceText:wish,preserveOthers:!!plan.resolution?.scopeGuard},nav.activities.objectCatalog));
  for(let i=0;i<2000&&inputBusy(s);i++){
   step(s,nav);
   const pairs=s.sceneEvent?.conversations||[];
   if(pairs.length&&firstPair===null)firstPair=s.time-start;
   peakPairs=Math.max(peakPairs,pairs.length);
   for(const p of pairs){const key=p.first+'|'+p.second;let set=roles.get(key);if(!set)roles.set(key,set=new Set());set.add(conversationGesture(s,p.first).speaking);}
   peakPetals=Math.max(peakPetals,s.blossomDrift?.petals.length||0);
   if(s.residentActions['resident.water_visitor']?.action==='watch_ripples')watchSeconds+=.05;
   if(!restored&&(pairs.length||peakPetals||watchSeconds>.5)&&i>15){restored=true;const clone=restore(serialize(s),nav),copy=structuredClone(s);step(copy,nav);step(clone,nav);resumedEqual=JSON.stringify(copy.sceneEvent?.conversations)===JSON.stringify(clone.sceneEvent?.conversations)&&JSON.stringify(copy.blossomDrift)===JSON.stringify(clone.blossomDrift);}
  }
  const jobs=s.intentRuntime.jobs.filter(j=>s.inputSession.requestIds.includes(j.requestId));
  reports.push({seed,idx,firstPair,peakPairs,swapped:[...roles.values()].filter(v=>v.size===2).length,watchSeconds,peakPetals,resumedEqual,elapsed:s.time-start,outcome:s.inputSession.outcome,phase:s.inputSession.phase,jobs:jobs.map(j=>[j.target,j.action,j.status])});
 }
}
writeFileSync(root+'world.json',JSON.stringify(reports,null,2));
console.table(reports.map(({seed,idx,peakPairs,swapped,watchSeconds,peakPetals,phase,outcome})=>({seed,idx,peakPairs,swapped,watchSeconds:watchSeconds.toFixed(1),peakPetals,phase,outcome})));
