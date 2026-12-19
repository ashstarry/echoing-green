import fs from 'node:fs';
const [version,label]=process.argv.slice(2);
const app=new URL('../../app/runtime-cp'+version+'/',import.meta.url);
const load=p=>import(new URL(p,app));
const {browserTown}=version==='63'?await import('./browser-town-63.mjs'):await load('tests/support/browser-town.mjs');
const {ACTION_LIBRARY}=await load('src/actions.mjs');
const {applyDecision,step}=await load('src/simulation.mjs');
const {runInput}=await load('src/input-session.mjs');
const rows=[];
const inspector=process.argv.includes('--cpu')?new (await import('node:inspector/promises')).Session():null;
if(inspector){inspector.connect();await inspector.post('Profiler.enable');await inspector.post('Profiler.setSamplingInterval',{interval:75});}

for(const [age,seed] of [[0,62417],[120,62417],[400,90210]]){
 if(process.env.K5_TOWN_AGE&&Number(process.env.K5_TOWN_AGE)!==age)continue;
 const {s:base,nav,ctx}=await browserTown(age,seed);
 for(const id of ['shadow_play','sky_lanterns','bon_dance','rain','market_visit','far_sea']){
  if(inspector&&!['shadow_play','market_visit','rain','sky_lanterns'].includes(id))continue;
  const s=structuredClone(base),trial=ACTION_LIBRARY.find(a=>a.id===id);
  const items=Object.entries(trial.decisions).map(([target,action])=>({kind:'macro',target,action}));
  ctx.life.frame(base,0);
  const live=nav.liveView;
  const probes={builds:0,buildMs:0,screens:0,screenMs:0};
  nav.liveView=()=>{
   const begin=performance.now(),view=live();probes.builds++;probes.buildMs+=performance.now()-begin;
   const screen=view.screen;
   view.screen=(...args)=>{const t=performance.now();const value=screen(...args);probes.screens++;probes.screenMs+=performance.now()-t;return value;};
   return view;
  };
  let start=performance.now();
  runInput(s,items,()=>applyDecision(s,trial.decisions),trial.input);
  const trigger=performance.now()-start,steps=[],frames=[],cpuSteps=[];
  for(let i=0;i<60;i++){
   if(inspector&&i===0)await inspector.post('Profiler.start');
   const cpu=process.threadCpuUsage?.();
   start=performance.now();step(s,nav);steps.push(performance.now()-start);
   if(cpu){const used=process.threadCpuUsage(cpu);cpuSteps.push((used.user+used.system)/1000);}
   if(inspector&&i===0){
    const {profile}=await inspector.post('Profiler.stop');
    const by=new Map(profile.nodes.map(n=>[n.id,n]));for(const n of by.values())for(const c of n.children??[])by.get(c).parent=n;
    const counts={};
    for(const hit of profile.samples){let n=by.get(hit);while(n){const name=n.callFrame.functionName;if(name)counts[name]=(counts[name]??0)+1;n=n.parent;}}
    console.log(age,id,steps[0].toFixed(2),Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(2,16));
   }
   start=performance.now();ctx.life.frame(s,.05);frames.push(performance.now()-start);
  }
  nav.liveView=live;
  const p=s.setPiece;
  rows.push({id,age,ring:p?.ring,treeRing:p?.treeRing,audience:p?.audience,cpuSteps,probes,trigger,steps,frames,site:p?{kind:p.kind,theatre:p.theatre,drum:p.drum,poles:p.poles,cast:p.cast,slots:s.cueSheet?.cast?.map(c=>[c.id,c.node])}:s.sceneEvent?.slots});
 }
}
fs.writeFileSync(new URL('./'+label+'-p3.json',import.meta.url),JSON.stringify(rows));
