// Cast from the assigned audience eyes to the actual screen, and from the seated audience/ring to camera.
import fs from 'node:fs';
import {model} from '../../app/runtime-cp64/scripts/offline-model.mjs';
import {liveSightlines,fixedStageObject} from '../../app/runtime-cp64/src/live-sightlines.mjs';
import * as T from '../../app/runtime-cp64/node_modules/three/build/three.module.js';
const read=url=>JSON.parse(fs.readFileSync(new URL(url,import.meta.url)));
const {scene,camera}=model(),staticMeshes=[];
scene.traverseVisible(o=>{if(o.isMesh&&fixedStageObject(o)){o.material=o.material.clone();o.material.side=T.DoubleSide;staticMeshes.push(o);}});
const sight=liveSightlines(scene,camera,new Set(),fixedStageObject);
const nav=read('../../app/runtime-cp64/public/assets/navigation.json'),rows=[];
const world=([x,n,h],offset)=>new T.Vector3(x,h+offset,-n);
for(const r of read('./profile-p3.json')){
 const row={age:r.age,id:r.id},s=r.site;
 if(r.id==='shadow_play'){
  row.screen=sight.screen(s.theatre);
  const goal=world(s.theatre.center,.44+s.theatre.height/2);
  row.seats=s.slots.filter(([id])=>r.audience.includes(id)).map(([id,n])=>{
   const eye=world(nav.nodes[n],.7),delta=goal.clone().sub(eye),far=delta.length();
   const ray=new T.Raycaster(eye,delta.normalize(),.02,far-.02);
   const hit=ray.intersectObjects(staticMeshes,false)[0];
   return {id,node:n,toScreenBlocker:hit?.object.name??null,cameraBlocker:sight.blocker(eye)?.o.name??null};
  });
 }else if(r.id==='bon_dance'){
  row.blockers=[];
  for(let i=0;i<36;i++){
   const a=Math.PI*2*i/36,p=world(s.drum,r.treeRing?.55:1);
   p.x+=r.ring*Math.cos(a);p.z-=r.ring*Math.sin(a);
   const hit=sight.blocker(p);if(hit)row.blockers.push(hit.o.name);
  }
  row.visible=36-row.blockers.length;
 }else continue;
 rows.push(row);
}
console.log(JSON.stringify(rows,null,2));
