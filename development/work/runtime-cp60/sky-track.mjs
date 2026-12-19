import * as T from '../../app/runtime-cp60/node_modules/three/build/three.module.js';
import fs from 'node:fs';
import {browserTown} from './browser-town.mjs';
import {applyDecision,step} from '../../app/runtime-cp60/src/simulation.mjs';
import {runInput} from '../../app/runtime-cp60/src/input-session.mjs';
import {ACTION_LIBRARY} from '../../app/runtime-cp60/src/actions.mjs';
const out={};
for(const w of [0,120,400]){
 const {s,nav,ctx}=await browserTown(w,w===400?90210:62417),a=ACTION_LIBRARY.find(a=>a.id==='sky_lanterns');
 const h=29.4/(16/9),off=.12*.14*h;Object.assign(ctx.camera,{left:-14.7,right:14.7,top:h*.55-off,bottom:-h*.45-off});ctx.camera.updateProjectionMatrix();
 runInput(s,Object.entries(a.decisions).map(([target,action])=>({kind:'macro',target,action})),()=>applyDecision(s,a.decisions),a.input);
 const centers=[],m=new T.Matrix4(),pt=new T.Vector3();
 for(let i=1;i<=280;i++){
  step(s,nav);if(i%2)continue;ctx.life.frame(s,.1);
  if(i!==120&&i!==280)continue;
  const obj=ctx.life.stage.live.get(s.setPiece.id).bins.get('lantern');
  obj.geometry.computeBoundingBox();const mean=new T.Vector2();
  for(let j=0;j<obj.count;j++){obj.getMatrixAt(j,m);obj.geometry.boundingBox.getCenter(pt).applyMatrix4(m).applyMatrix4(obj.matrixWorld).project(ctx.camera);mean.add(new T.Vector2(pt.x,pt.y));}
  centers.push(mean.multiplyScalar(1/obj.count));
 }
 const moon=ctx.entities.get('moon.paper_crescent').getWorldPosition(pt).project(ctx.camera);
 const angle=centers[1].clone().sub(centers[0]).angleTo(new T.Vector2(moon.x,moon.y).sub(centers[0]));
 out[w]={angle:angle*180/Math.PI,centers:centers.map(v=>v.toArray()),moon:[moon.x,moon.y]};fs.writeFileSync(new URL('sky-track.json',import.meta.url),JSON.stringify(out,null,2));
}
