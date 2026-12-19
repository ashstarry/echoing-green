import {assemblyInside} from './mesh-clearance.mjs';
import fs from 'node:fs';
import {Vector3, Matrix4} from '../../app/runtime-cp60/node_modules/three/build/three.module.js';
import {browserTown} from './browser-town.mjs';
import {applyDecision,step,createWorld} from '../../app/runtime-cp60/src/simulation.mjs';
import {stimulateTown} from '../../app/runtime-cp60/src/town-response.mjs';
import {runInput} from '../../app/runtime-cp60/src/input-session.mjs';
import {ACTION_LIBRARY} from '../../app/runtime-cp60/src/actions.mjs';
import {forbidden} from '../../app/runtime-cp60/src/stage-clearance.mjs';
import {position} from '../../app/runtime-cp60/src/set-pieces.mjs';
const output={towns:[],seeds:[]};
function wish(s,id){
 const a=ACTION_LIBRARY.find(a=>a.id===id);
 runInput(s,Object.entries(a.decisions).map(([target,action])=>({kind:'macro',target,action})),()=>applyDecision(s,a.decisions),a.input);
}
for(const w of [0,120,400]){
 const {s:base,nav,ctx}=await browserTown(w,w===400?90210:62417);
 for(const id of ['shadow_play','bon_dance']){
  const s=structuredClone(base),start=s.time,r={w,id,upSteps:0,moverSamples:0,meshHits:{},hits:{},bystanderSteps:0,crownDisplacement:0};
  const angles=new Map();
  ctx.life.frame(s,.05);
  const crown=ctx.parts.get('tree.lantern_tree/foliage'),rest=crown.getWorldPosition(new Vector3()),restMatrix=crown.matrixWorld.clone();
  nav.auditSites=data=>Object.assign(r,data);
  wish(s,id);
  for(let i=1;i<=1200;i++){
   step(s,nav);const age=+(i*.05).toFixed(2),p=s.setPiece;
   if(!p||!['shadow','bon'].includes(p.kind))break;
   ctx.life.frame(s,.05);const group=ctx.life.stage.live.get(p.id);
   r.crownDisplacement=Math.max(r.crownDisplacement,crown.getWorldPosition(new Vector3()).distanceTo(rest));
   r.crownMatrixDelta=Math.max(r.crownMatrixDelta||0,...crown.matrixWorld.elements.map((n,k)=>Math.abs(n-restMatrix.elements[k])));
   if(i===1){r.garland=p.theatre?.garland??null;r.width=p.theatre?.width;r.ring=p.ring;r.dancers=p.dancers.length;r.drummer=p.drummer;r.audience=p.audience.length;}
   if(!group)continue;
   const batch=k=>group.bins.get(k),m=new Matrix4();
   if(p.kind==='shadow'){
    if(batch('hatchAndRods').count){batch('hatchAndRods').getMatrixAt(0,m);if(Math.abs(m.elements[5])<.022-1e-6)r.hatch??=age;}
    if(batch('screen').count){batch('screen').getMatrixAt(0,m);r.lift??=age;if(m.elements[5]>=p.theatre.height-1e-6)r.up??=age;}
    if([0,1,2].some(k=>batch('puppet'+k).count)){r.firstInk??=age;r.lastInk=age;}
    if(!batch('screen').count)continue;
   }else{
    if(batch('flap').count){batch('flap').getMatrixAt(0,m);if(Math.abs(m.elements[5])<.025-1e-6)r.hatch??=age;}
    if(p.phases){
     const phases=Object.values(p.phases);r.phaseCount=new Set(phases).size;
     r.targetSway=Math.max(r.targetSway||0,...phases.map(v=>Math.abs(.05*Math.sin(v+age*3.2))));
    }
    if(p.rise===1)r.up??=age;
    if(!p.rise)continue;
   }
   r.upSteps++;
   for(const [id,m] of Object.entries(s.movers)){
    if(!['ride','creature_walk'].includes(nav.activities.clips[id].motion))continue;
    r.moverSamples++;
    if(assemblyInside(ctx.entities.get(id),p))r.meshHits[id]=(r.meshHits[id]||0)+1;
    if(forbidden(p,m.p))r.hits[id]=(r.hits[id]||0)+1;
   }
   if(p.kind==='bon'){
    const invaders=Object.keys(s.residents).filter(id=>id!==p.drummer&&!p.dancers.includes(id)).some(id=>{
     const point=position(s,id)??nav.activities.spaces.residents[id]?.position;
     return point&&Math.abs(point[2]-p.drum[2])<1.8&&forbidden(p,point);
    });
    if(invaders)r.bystanderSteps++;
    for(const id of p.dancers){
     if(p.progress?.[id]==null)continue;
     const pt=position(s,id),angle=Math.atan2(pt[1]-p.drum[1],pt[0]-p.drum[0]),offset=Math.hypot(pt[0]-p.drum[0],pt[1]-p.drum[1])-p.ring;
     const row=angles.get(id)??{last:angle,sum:0,time:0,lo:offset,hi:offset,join:age};
     row.sum+=Math.atan2(Math.sin(angle-row.last),Math.cos(angle-row.last));row.last=angle;row.time=age-row.join;row.lo=Math.min(row.lo,offset);row.hi=Math.max(row.hi,offset);angles.set(id,row);
    }
   }
  }
  r.individual=Object.fromEntries([...angles].map(([id,x])=>[id,{degrees:x.sum*180/Math.PI,speed:x.sum*r.ring/x.time,join:x.join}]));
  output.towns.push(r);console.log(r);
 }
 if(w===0)for(let i=0;i<30;i++){
  const seed=62417+i,s=createWorld(nav,seed);stimulateTown(s,[],{id:'visit-'+s.tick,opening:true});
  // Let the random walkers leave their common authored starts.
  for(let k=0;k<20*(i%10);k++)step(s,nav);
  ctx.life.frame(s,.05);delete nav.auditSites;wish(s,'shadow_play');
  let hatch=null;
  for(let n=0;n<65;n++){step(s,nav);ctx.life.frame(s,.05);if(s.setPiece?.hatchAge!=null){hatch=s.setPiece.hatchAge;break;}}
  output.seeds.push({seed,warm:i%10,hatch});
 }
 fs.writeFileSync(new URL('stage-audit.json',import.meta.url),JSON.stringify(output,null,2));
}
