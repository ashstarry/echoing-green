import * as T from '../../app/runtime-cp60/node_modules/three/build/three.module.js';
import fs from 'node:fs';
import {browserTown} from './browser-town.mjs';
import {applyDecision,step} from '../../app/runtime-cp60/src/simulation.mjs';
import {runInput} from '../../app/runtime-cp60/src/input-session.mjs';
import {ACTION_LIBRARY} from '../../app/runtime-cp60/src/actions.mjs';
const {s:base,ctx,nav}=await browserTown(0,62417),detail={};
for(const id of ['sky_lanterns','bon_dance']){
 const s=structuredClone(base);ctx.life.frame(s,.05);
 const wish=ACTION_LIBRARY.find(a=>a.id===id);
 runInput(s,Object.entries(wish.decisions).map(([target,action])=>({kind:'macro',target,action})),()=>applyDecision(s,wish.decisions),wish.input);
 let prev=0;
 for(let i=0;i<480;i++){
  step(s,nav);ctx.life.frame(s,.05);const p=s.setPiece,r=p&&ctx.life.stage.live.get(p.id);if(!r)continue;
  if(i===160&&r.bins.has('paper')){
   const mesh=r.bins.get('paper'),lamps=ctx.scene.getObjectByProperty('name','unused')||ctx.scene.children.find(o=>o.userData.runtime_effect_id==='effect.lantern_evening_lamps');
   const dimensions=(o,i)=>{o.geometry.computeBoundingBox();const matrix=new T.Matrix4();o.getMatrixAt(i,matrix);return o.geometry.boundingBox.clone().applyMatrix4(matrix).getSize(new T.Vector3());};
   const town=dimensions(lamps,0),colors=[],ratios=[];
   for(let j=0;j<mesh.count;j++){colors.push('#'+new T.Color().fromArray(mesh.instanceColor.array,j*3).getHexString());ratios.push(dimensions(mesh,j).y/town.y);}
   detail.strings={colors,minHeightRatio:Math.min(...ratios)};
  }
  if(p.kind==='sky'&&prev>=3&&r.inFrame<3){detail.thinAt=s.time;detail.before=ctx.environment.houseLights();}
  if(detail.thinAt&&p.kind==='sky'&&s.time>=detail.thinAt+.2&&!detail.after)detail.after=ctx.environment.houseLights();
  if(p.kind==='sky')prev=r.inFrame;
 }
}
fs.writeFileSync(new URL('details.json',import.meta.url),JSON.stringify(detail,null,2));
