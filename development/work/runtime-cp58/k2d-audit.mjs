import fs from 'node:fs';
import * as T from '../../app/runtime-cp58/node_modules/three/build/three.module.js';
import {browserTown} from './browser-town.mjs';
import {display} from './k2b-display.mjs';
import {applyDecision,step,restore,serialize,captureControls,restoreControls} from '../../app/runtime-cp58/src/simulation.mjs';
import {runInput,abortInput} from '../../app/runtime-cp58/src/input-session.mjs';
import {prepareTheatre} from '../../app/runtime-cp58/src/paper-theatre.mjs';
import {createHouseLights,houseFactor} from '../../app/runtime-cp58/src/house-lights.mjs';
import {ACTION_LIBRARY} from '../../app/runtime-cp58/src/actions.mjs';
import {canopyObstacles} from '../../app/runtime-cp58/src/canopy-clearance.mjs';
import {bonRoute} from '../../app/runtime-cp58/src/bon-ring.mjs';
import {clearLaunch} from '../../app/runtime-cp58/src/set-pieces.mjs';
const atlas=await import('../../app/runtime-cp58/src/puppet-atlas.mjs');
const records=[];
const round=v=>Math.round(v*1000)/1000;
const wait=()=>new Promise(r=>setImmediate(r));
const v=new T.Vector3(),m=new T.Matrix4();
function wish(s,id){
 const a=ACTION_LIBRARY.find(a=>a.id===id),items=Object.entries(a.decisions).map(([target,action])=>({kind:'macro',target,action}));
 runInput(s,items,()=>applyDecision(s,a.decisions),a.input);
}
for(const [w,seed] of [[0,62417],[120,62417],[400,90210]]){
 if(process.argv[2]&&Number(process.argv[2])!==w)continue;
 const {s:base,nav,ctx}=await browserTown(w,seed),tree=nav.activities.objectCatalog['tree.lantern_tree'].position;
 ctx.camera.left=-14.7;ctx.camera.right=14.7;const height=29.4/(16/9),lift=.12*.14*height;ctx.camera.top=height*.55-lift;ctx.camera.bottom=-height*.45-lift;
 const initialDirection=ctx.camera.getWorldDirection(new T.Vector3());ctx.controls.target.copy(ctx.camera.position).addScaledVector(initialDirection,ctx.camera.position.y/-initialDirection.y);ctx.camera.updateProjectionMatrix();
 const roofs=[];
 ctx.scene.traverse(o=>{
  if(!o.isMesh||!['WEB paper','WEB glass','WEB wood'].includes(o.material.name))return;
  let owner=o;while(owner&&!/district.*(Teahouse|Residential|Station|Water_Garden|Hillside)/.test(owner.name))owner=owner.parent;
  if(!owner)return;
  const g=o.geometry,idx=g.index,pos=g.attributes.position,verts=Array.from({length:pos.count},(_,i)=>new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld));
  for(let i=0;i<idx.count;i+=3){const [a,b,c]=[0,1,2].map(k=>verts[idx.getX(i+k)]);if(Math.min(a.y,b.y,c.y)<tree[2]+1.55)continue;
  if(Math.abs(new T.Triangle(a,b,c).getNormal(v).y)>=.3)roofs.push(new T.Box3().setFromPoints([a,b,c]));}
 });
 const canopyClear=canopyObstacles(ctx.parts,ctx.entities);
 const dynamic=[];for(const [id,owner] of ctx.entities)if(/^(resident|animal|bird|fish|bicycle|kite|letter|umbrella|guitar)\./.test(id))
  owner.traverseVisible(o=>{if(o.isMesh&&!dynamic.includes(o))dynamic.push(o);});
 const ray=new T.Raycaster();ray.far=8;const direction=ctx.camera.getWorldDirection(new T.Vector3()).negate();
 const ridge=Math.max(...roofs.map(b=>b.max.y));
 for(const id of ['shadow_play','sky_lanterns','bon_dance','rain']){
 if(process.argv[3]&&process.argv[3]!==id)continue;
 const house=createHouseLights(),s=structuredClone(base),start=s.time,r={w,id,peakH:1,frameMax:0,spread:0,cluster:0,air:0,firstAir:null,ridge,above9:0,roofHits:0,roofSamples:0,travel:[],band:0},angles=new Map(),departures=new Map(),before=captureControls(s);
 ctx.life.frame(s,.05);const sent=performance.now();wish(s,id);r.submit=round(performance.now()-sent);
 for(let i=1;i<=1200;i++){
  const then=performance.now(),cpu=process.threadCpuUsage();step(s,nav);const tick=performance.now()-then,usage=process.threadCpuUsage(cpu),age=i*.05,p=s.setPiece;
  if(i<=60)r.cpuMax=Math.max(r.cpuMax||0,(usage.user+usage.system)/1000);
  if(i===1&&id==='shadow_play')r.layoutMs=round(globalThis.layoutMilliseconds);
  if(i<=60&&tick>r.frameMax){r.frameMax=round(tick);r.worstTick=i;}
  if(age<=8&&s.cueSheet)for(const c of s.cueSheet.cast){
   if(!c.slot||departures.has(c.id))continue;
   const actual=s.eventGuests?.[c.id]?.active?s.eventGuests[c.id].p:s.actors.find(a=>a.id===c.id)?.p;
   const origin=base.eventGuests?.[c.id]?.active?base.eventGuests[c.id].p:base.actors.find(a=>a.id===c.id)?.p;
   if(actual&&origin&&Math.hypot(actual[0]-origin[0],actual[1]-origin[1])>.035)departures.set(c.id,round(age));
  }
  if(i%2)continue;
  ctx.life.frame(s,.1);r.peakH=Math.min(r.peakH,house.frame(s));ctx.scene.updateMatrixWorld(true);
  if(!p)continue;
  const stage=ctx.life.stage.live.get(p.id),cast=s.cueSheet.cast.filter(c=>c.slot);
  const times=cast.map(c=>c.startAt).sort((a,b)=>a-b);
  if(!r.cast&&times.length){r.cast=times.length;r.spread=round(times.at(-1)-times[0]);r.cluster=Math.max(...times.map(t=>times.filter(u=>u>=t&&u<t+.15).length));}
  if(!stage)continue;
  if(i===160)r.peakLights=[...ctx.life.stage.live.values()].filter(r=>r.light.intensity>0).length;
  if(i===180){
   const observe=()=>{const h=createHouseLights();h.frame({...s,time:s.time-2});h.frame(s);return h;};
   const copy=()=>structuredClone(s);r.restore={};
   const paused=copy(),h=observe();paused.paused=true;h.frame(paused);paused.paused=false;r.restore.pauseResume=h.frame(paused);
   r.restore.reload=createHouseLights().frame(restore(serialize(s),nav));
   const undo=copy();restoreControls(undo,before);r.restore.undo=observe().frame(undo);
   const cancel=copy();abortInput(cancel);r.restore.cancel=observe().frame(cancel);
   const hand=copy();wish(hand,id==='rain'?'sky_lanterns':'rain');step(hand,nav);r.restore.handoff=observe().frame(hand);
  }
  const batch=k=>stage.bins.get(k);
  if(p.kind==='bloom'&&batch('canopy').count){
   for(let j=0;j<batch('canopy').count;j++){batch('canopy').getMatrixAt(j,m);const apex=v.clone().setFromMatrixPosition(m),scale=v.clone().setFromMatrixScale(m);
    r.canopies=(r.canopies||0)+1;r.canopyHits=(r.canopyHits||0)+Number(!canopyClear(apex,scale.x,scale.y*.33));}
  }
  if(p.kind==='shadow'){
   r.width=p.theatre.width;r.height=p.theatre.height;r.center=p.theatre.center;r.clearRays=nav.theatreVisible(p.theatre)?28:0;r.rise=p.riseAge;
   if(batch('screen').count){r.viewport=Math.max(r.viewport||0,round(p.theatre.width*ctx.camera.zoom/(ctx.camera.right-ctx.camera.left)));}
   if(p.riseAge!=null&&age>p.riseAge+.6&&s.time<p.end-1.43&&i%5===0){
    const f=stage.screen;
    for(let x=0;x<7;x++)for(let y=0;y<4;y++){
     const point=new T.Vector3((x/6-.5)*f.width,.44+y/3*f.height,0).applyQuaternion(f.q).add(f.floor);
     ray.set(point,direction);const hits=ray.intersectObjects(dynamic,false);
     if(hits.length){let o=hits[0].object;while(o&&!o.userData.entity_id)o=o.parent;(r.obstructions??=[]).push([round(age),o?.userData.entity_id]);}
     r.actorRays=(r.actorRays||0)+1;r.actorHits=(r.actorHits||0)+Number(hits.length>0);
    }
   }
   r.kiteAudience=p.audience.includes('resident.kite_child');
   if(i===160){
    const front=s.cueSheet.cast.filter(c=>c.row==='front').flatMap(c=>{
     const o=ctx.entities.get(c.id);return o?[o.getWorldPosition(new T.Vector3()).project(ctx.camera)]:[];
    });
    r.frontVisible=front.filter(p=>Math.abs(p.x)<1&&Math.abs(p.y)<1).length;r.frontTotal=front.length;
    r.peakLights=[...ctx.life.stage.live.values()].filter(r=>r.light.intensity>0).length;
   }
   const puppet=batch('puppet0');if(puppet.count){puppet.getMatrixAt(0,m);v.setFromMatrixScale(m);r.maxPuppetWidth=Math.max(r.maxPuppetWidth||0,v.x/p.theatre.width);r.puppetHeight=v.y/p.theatre.height;
    const {silhouettes}=atlas,[left,top,right,bottom]=silhouettes[p.cells[0]];
    const fullWidth=Math.max(p.theatre.width*.145,p.theatre.height*.6*(right-left)/(bottom-top));
    if(!r.firstFull&&v.x>=fullWidth-.0001)r.firstFull=round(age);
   }
  }
  if(p.kind==='sky'){
   const air=p.slots.filter(h=>h.origin&&age>h.releasedAt&&age-h.releasedAt<h.life);
   if(air.length&&r.firstAir==null)r.firstAir=round(age);
   r.air=Math.max(r.air,air.length);r.lanterns=p.slots.length;
   let j=0,visible=0;
   for(const h of p.slots){if(age<(h.prepareAt||0)||h.origin&&age-h.releasedAt>=h.life-.00001)continue;
    if(j>=batch('lantern').count)break;
    batch('lantern').getMatrixAt(j++,m);if(!air.includes(h))continue;
    batch('lantern').geometry.computeBoundingBox();const box=batch('lantern').geometry.boundingBox.clone().applyMatrix4(m);
    const projected=box.getCenter(new T.Vector3()).project(ctx.camera);
    if(Math.abs(projected.x)<1&&Math.abs(projected.y)<1&&Math.abs(projected.z)<1)visible++;
    if(roofs.some(b=>b.intersectsBox(box)))r.roofHits++;r.roofSamples++;
    if(i===180&&box.min.y>ridge)r.above9++;r.visibleAir=Math.max(r.visibleAir||0,visible);
   }
  }

  if(p.kind==='bon'){
   for(const id of p.dancers){const a=s.actors.find(a=>a.id===id),angle=Math.atan2(a.p[1]-tree[1],a.p[0]-tree[0]);let row=angles.get(id);
    if(!row){row={id,last:angle,sum:0};angles.set(id,row);}
    if(p.progress?.[id]!=null)row.sum+=Math.atan2(Math.sin(angle-row.last),Math.cos(angle-row.last));row.last=angle;}
   if(p.formedAt!=null&&s.time>=Math.max(p.formedAt,p.start+6)&&age<p.end-p.start-1){
    const people=s.actors.filter(a=>!p.dancers.includes(a.id)).map(a=>[a.id,s.eventGuests?.[a.id]?.active?s.eventGuests[a.id].p:a.p]);
    const invaders=[...people,...Object.entries(s.movers).map(([id,m])=>[id,m.p])].filter(([id,pos])=>Math.abs(pos[2]-tree[2])<1.8&&Math.abs(Math.hypot(pos[0]-tree[0],pos[1]-tree[1])-p.ring)<=.6);
    if(p.dancers.every(id=>p.progress?.[id]!=null)){
     const pts=p.dancers.map(id=>s.actors.find(a=>a.id===id).p);
     for(let j=1;j<pts.length;j++)for(let k=0;k<j;k++)r.spacing=Math.min(r.spacing??Infinity,Math.hypot(pts[j][0]-pts[k][0],pts[j][1]-pts[k][1]));
    }
    r.gatherAndDanceBand=Math.max(r.gatherAndDanceBand||0,invaders.length);if(p.walkAt!=null){r.formedSamples=(r.formedSamples||0)+1;r.band=Math.max(r.band,invaders.length);}r.intruders=[...new Set([...(r.intruders||[]),...invaders.map(x=>x[0])])];
   }
  }
 }
 r.travel=[...angles.values()].map(a=>[a.id,round(a.sum*180/Math.PI)]);r.endH=house.frame(s);if(r.restore)r.restore.end=r.endH;
 r.departures=Object.fromEntries(departures);const real=[...departures.values()];r.physicalSpread=round(Math.max(...real)-Math.min(...real));
 r.physicalCluster=Math.max(...real.map(t=>real.filter(u=>u>=t&&u<t+.14999).length));
 records.push(r);console.log(JSON.stringify(r));
 if(!process.argv[2])fs.writeFileSync(new URL('../../../outputs/koyoi-2.0-kernel/k2d/scene-observations.json',import.meta.url),JSON.stringify(records,null,2));
 }
}
