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
for(const [a,b] of [['bon_dance','sky_lanterns'],['bon_dance','shadow_play'],['sky_lanterns','rain']]){
 const s=structuredClone(base),house=createHouseLights(),f=[];
 ctx.life.frame(s,0);wish(s,a);
 for(let i=0;i<230;i++){step(s,nav);ctx.life.frame(s,.05);house.frame(s);}
 const fromKind=s.setPiece?.kind,from=house.value();wish(s,b);const requested=house.frame(s);f.push(requested);
 for(let i=0;i<80;i++){step(s,nav);ctx.life.frame(s,.05);f.push(house.frame(s));}
 rows[a+' to '+b]={fromKind,from,to:f.at(-1),min:Math.min(...f),max:Math.max(...f),samples:f.length,actual:s.setPiece?.kind};
}
for(const trigger of ['first visit','bowl']){
 const s=structuredClone(base);ctx.life.frame(s,.05);wish(s,'market_visit');let max=0;
 for(let i=0;i<60;i++){const start=performance.now();step(s,nav);ctx.life.frame(s,.05);max=Math.max(max,performance.now()-start);}
 const steam=ctx.scene.getObjectByName('Steam rising from the restaurant counters');
 rows[trigger]={cpuElapsed:max,steamCount:steam.count,opacity:steam.material.opacity,color:steam.material.color.getHexString(),mesh:steam.isMesh};
}
fs.writeFileSync(new URL('transitions.json',import.meta.url),JSON.stringify(rows,null,2));
