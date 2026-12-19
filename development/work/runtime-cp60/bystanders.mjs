import fs from 'node:fs';
import {browserTown} from './browser-town.mjs';
import {applyDecision,step} from '../../app/runtime-cp60/src/simulation.mjs';
import {runInput} from '../../app/runtime-cp60/src/input-session.mjs';
import {ACTION_LIBRARY} from '../../app/runtime-cp60/src/actions.mjs';
import {Vector3} from '../../app/runtime-cp60/node_modules/three/build/three.module.js';
const results={};
for(const w of [0,120,400]){
 const {s,nav,ctx}=await browserTown(w,w===400?90210:62417),a=ACTION_LIBRARY.find(a=>a.id==='bon_dance'),v=new Vector3(),row={max:0,samples:0,ids:[]};
 runInput(s,Object.entries(a.decisions).map(([target,action])=>({kind:'macro',target,action})),()=>applyDecision(s,a.decisions),a.input);
 for(let i=0;i<1000;i++){
  step(s,nav);if(i%2)continue;ctx.life.frame(s,.1);const p=s.setPiece;
  if(i>25&&!p)break;if(!p?.drum||p.walkAt==null)continue;
  ctx.scene.updateMatrixWorld(true);const inside=[];
  for(const [id,o] of ctx.entities){
   if(!/^(resident|animal|bird|fish|bicycle)\./.test(id)||p.dancers.includes(id)||id===p.drummer)continue;
   let drawn=false;o.traverseVisible(m=>{if(m.isMesh)drawn=true;});if(!drawn)continue;
   o.getWorldPosition(v);
   if(Math.abs(v.y-p.drum[2])<1.8&&Math.hypot(v.x-p.drum[0],v.z+p.drum[1])<2.05)inside.push(id);
  }
  row.max=Math.max(row.max,inside.length);row.samples++;row.ids=[...new Set([...row.ids,...inside])];
  if(i===180)row.drum=p.drum;
 }
 results[w]=row;fs.writeFileSync(new URL('bystanders.json',import.meta.url),JSON.stringify(results,null,2));
}
