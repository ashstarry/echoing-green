import fs from 'node:fs';
import {browserTown} from './browser-town.mjs';
import {applyDecision,step} from '../../app/runtime-cp59/src/simulation.mjs';
import {runInput} from '../../app/runtime-cp59/src/input-session.mjs';
import {ACTION_LIBRARY} from '../../app/runtime-cp59/src/actions.mjs';
import {createHouseLights} from '../../app/runtime-cp59/src/house-lights.mjs';
const {s:base,nav,ctx}=await browserTown(0,62417),rows={};
function wish(s,id){
 const a=ACTION_LIBRARY.find(x=>x.id===id);
 runInput(s,Object.entries(a.decisions).map(([target,action])=>({kind:'macro',target,action})),()=>applyDecision(s,a.decisions),a.input);
}
for(const trigger of ['first visit','bowl']){
 const s=structuredClone(base);ctx.life.frame(s,.05);wish(s,'market_visit');let max=0;
 for(let i=0;i<60;i++){const start=performance.now();step(s,nav);const sim=performance.now()-start;ctx.life.frame(s,.05);if(performance.now()-start>20)console.log(trigger,i,sim,performance.now()-start);max=Math.max(max,performance.now()-start);}
 const steam=ctx.scene.getObjectByName('Steam rising from the restaurant counters');
 rows[trigger]={cpuElapsed:max,steamCount:steam.count,opacity:steam.material.opacity,color:steam.material.color.getHexString(),mesh:steam.isMesh};
}
fs.writeFileSync(new URL('market-profile.json',import.meta.url),JSON.stringify(rows,null,2));
