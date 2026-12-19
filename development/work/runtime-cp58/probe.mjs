import {setup} from '../runtime-cp55/audit-utils.mjs';
import {step,applyDecision} from '../../app/runtime-cp58/src/simulation.mjs';
import {runInput} from '../../app/runtime-cp58/src/input-session.mjs';
import {motionPose} from '../../app/runtime-cp58/src/living-motion.mjs';
import {ensemblePose} from '../../app/runtime-cp58/src/ensemble.mjs';
import {objectCatalog} from '../../app/runtime-cp58/src/object-actions.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
const {s:base,nav}=setup();nav.activities.objectCatalog=objectCatalog(JSON.parse(readFileSync(new URL('../../app/runtime-cp58/public/assets/runtime-registry.json',import.meta.url))));
const result={};
for(const [target,action] of [['festival','fireworks'],['occasion','market'],['occasion','reunion']]){
 const s=structuredClone(base), signatures=[],times=[],seen=new Set(),starts={},idle={total:0,shift:0};let collisions=0,startsCount=0;
 for(let repeat=0;repeat<5;repeat++){
  if(repeat===0)for(const id of Object.keys(s.residents))starts[id]=[s.residentActions[id]?.action&&'action/'+s.residentActions[id].action,motionPose(s,id,nav.activities.spaces)?.walking&&'walk'].filter(Boolean);
  runInput(s,[{kind:'macro',target,action}],()=>applyDecision(s,{[target]:action}));
  for(let i=0;i<170;i++){
   step(s,nav);
   const newStarts=[];
   for(const id of Object.keys(s.residents)){
    const pose=motionPose(s,id,nav.activities.spaces),r=s.residentActions[id],ep=ensemblePose(s,id,nav.activities.spaces);
    const a=s.actors.find(a=>a.id===id);
    const layers=[ep&&'ensemble/'+ep.mood,r?.action&&'action/'+r.action,pose?.walking&&'walk',a?.heldPose===s.sceneEvent?.id&&a?.heldPose&&'arrived/'+s.sceneEvent.kind].filter(Boolean);
    if(pose?.stepAt&&pose.headAt!=null){const k=id+pose.headAt;if(!seen.has(k)){seen.add(k);times.push(pose.stepAt-pose.headAt);}}
    if(pose?.idle&&!ep){idle.total++;if(pose.weightShift)idle.shift++;}
    for(const key of layers.filter(k=>!starts[id]?.includes(k))){
     const p=s.actors.find(a=>a.id===id)?.p||nav.activities.spaces.residents[id]?.position;
     if(p){collisions+=newStarts.filter(b=>b.key===key&&Math.hypot(b.p[0]-p[0],b.p[1]-p[1])<=2).length;startsCount++;newStarts.push({key,p});}
    }
    starts[id]=layers;
   }
  }
  signatures.push(s.cueSheet?.signature);console.log(action,repeat,s.cueSheet?.cast.filter(c=>c.slot).length,signatures.at(-1));
 }
 times.sort((a,b)=>a-b);result[action]={signatures,collisions,startsCount,idle,headLeads:times};
}
writeFileSync(new URL('../../../outputs/koyoi-2.0-kernel/k2d/projections.json',import.meta.url),JSON.stringify(result,null,2));
