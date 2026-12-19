import {display} from './production-view.mjs';
import {loadTownNavigation} from '../../app/runtime-cp60/src/town-navigation.mjs';
import {createWorld,applyDecision,step} from '../../app/runtime-cp60/src/simulation.mjs';
import {stimulateTown} from '../../app/runtime-cp60/src/town-response.mjs';
import {prepareStages} from '../../app/runtime-cp60/src/stage-preparation.mjs';
import {runInput} from '../../app/runtime-cp60/src/input-session.mjs';
import {ACTION_LIBRARY} from '../../app/runtime-cp60/src/actions.mjs';
import fs from 'node:fs';
const assets=new URL('../../app/runtime-cp60/public/assets/',import.meta.url);
const read=n=>JSON.parse(fs.readFileSync(new URL(n+'.json',assets)));
const data=read('stage-sites'),runs=[];
for(const hash of ['stale',data.hash]){
 const nav=await loadTownNavigation(read,read('runtime-registry')),base=createWorld(nav,62417),ctx=display(nav,false);
 stimulateTown(base,[],{id:'visit-0',opening:true});ctx.life.frame(base,0);
 await prepareStages(nav,ctx.life.stage,ctx.renderer,()=>new Promise(r=>setImmediate(r)),data,hash);
 const outcomes=[];
 for(const id of ['shadow_play','bon_dance','sky_lanterns','market_visit']){
  const s=structuredClone(base),a=ACTION_LIBRARY.find(x=>x.id===id);ctx.life.frame(s,.05);
  runInput(s,Object.entries(a.decisions).map(([target,action])=>({kind:'macro',target,action})),()=>applyDecision(s,a.decisions),a.input);
  for(let i=0;i<80;i++){step(s,nav);ctx.life.frame(s,.05);}
  const p=s.setPiece;outcomes.push({id,kind:p?.kind??s.sceneEvent.kind,center:p?.theatre?.center??p?.drum,width:p?.theatre?.width,rise:p?.riseAge,audience:p?.audience,cast:s.cueSheet.cast.map(c=>[c.id,c.node??null])});
 }
 runs.push(outcomes);console.log(hash==='stale'?'fallback completed':'compiled completed');
}
fs.writeFileSync(new URL('fallback-check.json',import.meta.url),JSON.stringify({equal:JSON.stringify(runs[0])===JSON.stringify(runs[1]),fallback:runs[0],compiled:runs[1]},null,2));
