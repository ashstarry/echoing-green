// K5/P3 six-button replay. Keep the reference saves small-headed in both comparisons.
import fs from 'node:fs';
import {browserTown} from '../../app/runtime-cp64/tests/support/browser-town.mjs';
import {ACTION_LIBRARY} from '../../app/runtime-cp64/src/actions.mjs';
import {runInput} from '../../app/runtime-cp64/src/input-session.mjs';
import {applyDecision,step} from '../../app/runtime-cp64/src/simulation.mjs';
import {isDeepStrictEqual} from 'node:util';
const prior=JSON.parse(fs.readFileSync(new URL('profile-p3.json',import.meta.url)));
const results=[];
for(const [age,seed] of [[0,62417],[120,62417],[400,90210]]){
 const reference=await browserTown(age,seed,false);
 for(const mode of ['off','on']){
  const {nav,ctx}=mode==='off'?reference:await browserTown(0,seed,true);
  for(const row of prior.filter(r=>r.age===age)){
   const s=structuredClone(reference.s);ctx.life.frame(s,0);
   const trial=ACTION_LIBRARY.find(a=>a.id===row.id);
   const items=Object.entries(trial.decisions).map(([target,action])=>({kind:'macro',target,action}));
   const start=performance.now();runInput(s,items,()=>applyDecision(s,trial.decisions),trial.input);
   const trigger=performance.now()-start,first=performance.now();step(s,nav);
   const tick=performance.now()-first;ctx.life.frame(s,.05);
   for(let i=1;i<60;i++){step(s,nav);ctx.life.frame(s,.05);}
   const p=s.setPiece;
   const site=p?{kind:p.kind,theatre:p.theatre,drum:p.drum,poles:p.poles,cast:p.cast,slots:s.cueSheet?.cast?.map(c=>[c.id,c.node])}:s.sceneEvent?.slots;
   const json=JSON.parse(JSON.stringify(site));
   results.push({age,mode,show:row.id,trigger,tick,sameAsP3:isDeepStrictEqual(json,row.site),site:json});
  }
 }
}
fs.writeFileSync(new URL('../../../outputs/koyoi-2.0-kernel/k6/trigger-sites.json',import.meta.url),JSON.stringify(results));
