import fs from 'node:fs';
const version=Number(process.argv[2]);
const {browserTown}=await import('../runtime-cp'+version+'/browser-town.mjs');
const src=name=>import('../../app/runtime-cp'+version+'/src/'+name+'.mjs');
const {applyDecision,step}=await src('simulation'),{runInput}=await src('input-session'),{ACTION_LIBRARY}=await src('actions');
const results=[];
const {s:base,nav,ctx}=await browserTown(0,62417);
for(const warm of [0,120,400]){
 const town=structuredClone(base);
 if(warm===400){const {createWorld}=await src('simulation'),{stimulateTown}=await src('town-response');Object.assign(town,createWorld(nav,90210));stimulateTown(town,[],{id:'visit-0',opening:true});}
 for(let i=0;i<warm*20;i++)step(town,nav);
 for(const id of ['shadow_play','bon_dance','sky_lanterns','market_visit']){
  const s=structuredClone(town),a=ACTION_LIBRARY.find(x=>x.id===id),row={warm,id,cpu:0,elapsed:0};
  ctx.life.frame(s,.05);
  function time(fn){const cpu=process.threadCpuUsage(),start=performance.now();fn();const elapsed=performance.now()-start,u=process.threadCpuUsage(cpu);row.elapsed=Math.max(row.elapsed,elapsed);row.cpu=Math.max(row.cpu,(u.user+u.system)/1000);}
  time(()=>runInput(s,Object.entries(a.decisions).map(([target,action])=>({kind:'macro',target,action})),()=>applyDecision(s,a.decisions),a.input));
  for(let i=0;i<60;i++){time(()=>{step(s,nav);ctx.life.frame(s,.05);});}
  results.push(row);
 }
}
fs.writeFileSync(new URL('trigger-'+version+'.json',import.meta.url),JSON.stringify(results,null,2));
