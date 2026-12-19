import {writeFileSync} from 'node:fs';
import * as T from '../../../development/app/runtime-cp60/node_modules/three/build/three.module.js';
import {warm} from '../../../development/work/runtime-cp60/k2b-warm.mjs';
import {display} from '../../../development/work/runtime-cp60/k2b-display.mjs';
import {applyDecision,step} from '../../../development/app/runtime-cp60/src/simulation.mjs';
import {queueIntent} from '../../../development/app/runtime-cp60/src/life-plans.mjs';
import {runInput,inputBusy} from '../../../development/app/runtime-cp60/src/input-session.mjs';
import {handWorldPoint} from '../../../development/app/runtime-cp60/src/prop-attachment.mjs';
import {opening,durations,fallbackReply} from '../../../development/app/runtime-cp60/src/set-pieces.mjs';
import {localWishReceipt} from '../../../development/app/runtime-cp60/src/spoken-decision.mjs';
const out=new URL('../../../outputs/koyoi-2.0-kernel/k2f/',import.meta.url),runs=[],extra=[],starts=[];
const cases=[['sky','day_phase','night','Let the paper lanterns brighten a gentle night.'],['bon','occasion','reunion','Let the whole town dance together.'],['bloom','weather','rain','Let it rain.'],['shadow',null,null,'Let a dragon eat the moon.']];
import {createPavingSupport} from '../../app/runtime-cp60/src/foot-support.mjs';
const vec=()=>new T.Vector3(),r3=n=>Math.round(n*1000)/1000;
function submit(s,[kind,target,action,text],guard=false){
 const reply=!target&&localWishReceipt(text).plan;
 const items=target?[{kind:'macro',target,action}]:reply.items;
 runInput(s,items,()=>target?applyDecision(s,{[target]:action}):queueIntent(s,items,{sourceText:text,preserveOthers:guard}),{sourceText:text,preserveOthers:guard,greeting:!!reply,fallback:reply&&fallbackReply(reply)});
}
function matrix(batch,i){const m=new T.Matrix4();batch.getMatrixAt(i,m);return m.premultiply(batch.matrixWorld);}
function bbox(batch,i){batch.geometry.computeBoundingBox();return batch.geometry.boundingBox.clone().applyMatrix4(matrix(batch,i));}
function roofPatches(scene,ground){
 const boxes=[],a=vec(),b=vec(),c=vec(),normal=vec();
 scene.traverse(o=>{let owner=o;while(owner&&!/district.*(Teahouse|Residential|Station|Water_Garden|Hillside)/.test(owner.name))owner=owner.parent;if(!o.isMesh||!owner||!['WEB paper','WEB wood','WEB glass'].includes(o.material?.name))return;
 const g=o.geometry,attr=g.attributes.position,idx=g.index;
 for(let i=0;i<idx.count;i+=3){
  [a,b,c].forEach((v,k)=>v.fromBufferAttribute(attr,idx.getX(i+k)).applyMatrix4(o.matrixWorld));
  if(Math.min(a.y,b.y,c.y)<ground+1.55)continue;
  normal.crossVectors(vec().subVectors(b,a),vec().subVectors(c,a)).normalize();if(Math.abs(normal.y)<.30)continue;
  boxes.push(new T.Box3().setFromPoints([a,b,c]));
 }});return boxes;
}
for(const [seed,w] of [[62417,10],[62417,120],[90210,400]]){
 const {s:base,nav,hash}=warm(seed,w);starts.push({seed,w,hash});
 for(const spec of cases){
 const guarded=structuredClone(base);submit(guarded,spec,true);for(let j=0;j<35;j++)step(guarded,nav);
 const s=structuredClone(base),ctx=display(nav),start=s.time,m={seed,w,piece:spec[0],guardStarted:!!guarded.setPiece,build:null,peak:null,unlock:null,counts:0,strings:0,lanternsPerString:0,triangles:0,drawBatches:0,handGap:0,heldSamples:0,canopyRatio:null,headGap:null,stringGap:null,feetError:0,normalError:0,minimumGap:null,standingGap:null,slotGap:null,viewHits:0,roofHits:0,flightSamples:0,variety:null,release:null,disposed:0,resources:0,leakedJobs:null};runs.push(m);
 ctx.life.frame(s,.05);submit(s,spec);
 const patches=spec[0]==='sky'?roofPatches(ctx.scene,nav.activities.objectCatalog['tree.lantern_tree'].position[2]):[];
 const pavement=createPavingSupport(nav.activities.paving),view=ctx.camera.getWorldDirection(vec()).negate();view.y=0;view.normalize();
 let cast=[],sceneId,resourceSeen=new Set(),handoff=false;
 const observed=(field,value)=>{m[field]=m[field]==null?value:Math.min(m[field],value);};
 for(let i=1;i<=20*(durations[spec[0]]+30);i++){
  step(s,nav);const age=r3(s.time-start),p=s.setPiece;
  if(m.unlock==null&&!inputBusy(s))m.unlock=age;
  if(i%2&&i!==21)continue;
  if(age<=durations[spec[0]]+.2||ctx.life.stage.live.size)ctx.life.frame(s,.1);
  const stage=p&&ctx.life.stage.live.get(p.id);
  if(age===9&&!handoff){
   const copy=structuredClone(s),nextView=display(nav);nextView.life.frame(copy,.05);const oldId=p?.id;submit(copy,spec[0]==='shadow'?cases[2]:cases[3]);
   let first=null;for(let j=1;j<=60;j++){step(copy,nav);nextView.life.frame(copy,.05);const incoming=nextView.life.stage.live.get(copy.setPiece?.id);if(incoming&&[...incoming.bins.values()].some(o=>o.count)&&!nextView.life.stage.live.has(oldId)&&!copy.retiringPiece){first=r3(copy.time-s.time);break;}}
   m.handoff=first;handoff=true;
  }
  if(!stage){
   if(m.build!=null&&!p&&!ctx.life.stage.live.size&&m.release==null){
    const e=s.sceneEvent,assigned=e?.id===sceneId?Object.keys(e.slots||{}):[];
    const liveJobs=[...s.intentRuntime.jobs,...s.craftWorld.jobs,...s.neighborhoodWorld.jobs,...s.paperWorld.jobs].filter(j=>['pending','running'].includes(j.status)&&(j.requestId&&s.inputSession.requestIds.includes(j.requestId)||cast.includes(j.actor)));
    if(!assigned.some(id=>cast.includes(id))&&!cast.some(id=>s.eventGuests?.[id]?.active||s.actors.find(a=>a.id===id)?.interactionLock)&&!liveJobs.length){m.release=r3(age-durations[spec[0]]);m.leakedJobs=0;}
   }continue;
  }
  for(const obj of stage.resources)if(!resourceSeen.has(obj)){resourceSeen.add(obj);m.resources++;obj.addEventListener('dispose',()=>m.disposed++);}
  const batch=k=>stage.bins.get(k),counts=[...stage.bins.values()].filter(o=>o.count>0);
  if(counts.length&&m.build==null)m.build=age;
  if(!counts.length)continue;
  stage.root.updateMatrixWorld(true);sceneId=s.cueSheet.id;cast=p.audience;
  m.drawBatches=Math.max(m.drawBatches,counts.length);m.triangles=Math.max(m.triangles,counts.reduce((n,b)=>n+b.count*(b.geometry.index?.count||b.geometry.attributes.position.count)/3,0));
  const active=spec[0];if(p.kind!==active)continue;let peak=false;
  if(active==='sky'||active==='bloom'){
   const size=p.slots.map(h=>h.size);m.variety=r3(Math.min(...size.slice(1).map((v,i)=>Math.abs(v-size[i])/Math.max(v,size[i])))*100);
   m.counts=Math.max(m.counts,batch(active==='sky'?'lantern':'canopy').count);
   peak=active==='sky'?p.slots.every(h=>h.origin)&&!batch('grip').count:p.slots.every((h,i)=>Math.abs(vec().setFromMatrixScale(matrix(batch('canopy'),i)).x-h.size)<1e-5&&opening(p,h,s.time)>=.999);
   const ctxHands={...ctx,sockets:nav.activities.sockets};
   if(active==='sky'){
    let g=0,l=0;
    for(const h of p.slots){if(age+1e-8<(h.prepareAt||0))continue;if(!h.origin||s.time-p.start-(h.releasedAt??h.at)<=0){
     const mat=matrix(batch('grip'),g++),a=vec().set(0,-.5,0).applyMatrix4(mat),b=vec().set(0,.5,0).applyMatrix4(mat);
     const left=handWorldPoint(ctxHands,h.id,'left'),right=handWorldPoint(ctxHands,h.id,'right');m.heldSamples+=2;m.handGap=Math.max(m.handGap,left.distanceTo(b),right.distanceTo(a));l++;
    }else if(s.time-p.start-(h.releasedAt??h.at)<h.life){const box=bbox(batch('lantern'),l++);m.flightSamples++;if(patches.some(b=>b.intersectsBox(box)))m.roofHits++;}
    }
   }else{
    const circles=[];
    for(const [j,h] of p.slots.entries()){
     const mat=matrix(batch('shaft'),j),hand=vec().set(0,-.5,0).applyMatrix4(mat),actual=handWorldPoint(ctxHands,h.id,'right');
     m.handGap=Math.max(m.handGap,hand.distanceTo(actual));m.heldSamples++;
     const cm=matrix(batch('canopy'),j),center=vec().setFromMatrixPosition(cm),radius=vec().setFromMatrixScale(cm).x;
     const head=ctx.parts.get(h.id+'/anim_head');if(head)observed('headGap',bbox(batch('canopy'),j).min.y-new T.Box3().setFromObject(head).max.y);
     if(radius>0)for(const b of circles)observed('canopyRatio',Math.hypot(center.x-b.x,center.z-b.z)/(radius+b.r));circles.push({x:center.x,z:center.z,r:radius});
    }
   }
  }else if(active==='bon'){
   m.counts=Math.max(m.counts,batch('paper').count);m.strings=stage.anchors.length;m.lanternsPerString=m.counts/(m.strings||1);
   m.dancers=p.dancers.length;m.ringSamples=p.freeSamples;
   const arrived=p.dancers.filter(id=>{const g=s.eventGuests[id],a=s.actors.find(a=>a.id===id),v=g?.active?g.p:a.p,n=nav.nodes[s.sceneEvent?.slots[id]];return n&&Math.hypot(v[0]-n[0],v[1]-n[1])<=.28;});
   peak=age>=2&&p.dancers.length>0&&p.dancers.every(id=>p.progress?.[id]!=null);
   if(age>=2&&age<=6.5)m.arrivedByDeadline=Math.max(m.arrivedByDeadline||0,arrived.length);
   for(const [id,o] of ctx.parts)if(id.endsWith('/anim_head')){
    const head=new T.Box3().setFromObject(o).expandByScalar(.01);for(let j=3;j<batch('string').count;j++){const str=bbox(batch('string'),j);if(head.min.x<=str.max.x&&head.max.x>=str.min.x&&head.min.z<=str.max.z&&head.max.z>=str.min.z)observed('stringGap',str.min.y-head.max.y);}
   }
  }else{
   const puppets=counts.filter(o=>o.name.startsWith('puppet'));m.counts=Math.max(m.counts,puppets.length);peak=puppets.some(o=>vec().setFromMatrixScale(matrix(o,0)).x>.001);
   const f=stage.screen,w=f.width,h=f.height,stageP=p.theatre;
   m.width=w;m.height=h;m.freeNodes=stageP.freeAudience;m.treeDistance=Math.hypot(stageP.center[0]-p.tree[0],stageP.center[1]-p.tree[1]);
   m.cast=p.audience;m.riseAge=p.riseAge;
   m.rows=['front','back'].map(row=>s.cueSheet.cast.filter(c=>c.row===row).length);
   m.backChildren=s.cueSheet.cast.filter(c=>c.row==='back'&&c.id.includes('child')&&!c.id.endsWith('parent')).length;
   m.zoom=Math.max(m.zoom||0,ctx.camera.zoom);
   if(peak)m.puppetHeights=puppets.map(o=>vec().setFromMatrixScale(matrix(o,0)).y/h);
   m.realLight=stage.light.isPointLight;
   m.emissions??=[];if(batch('screen').count)m.emissions.push(batch('screen').material.emissiveIntensity);
   if(batch('screen').count){
    const mat=matrix(batch('screen'),0),center=vec().setFromMatrixPosition(mat),normal=vec().set(0,0,1).transformDirection(mat);
    m.normalError=Math.max(m.normalError,normal.angleTo(view)*180/Math.PI);
    if(!m.sightTested){m.viewHits+=Number(!nav.theatreVisible(stageP));m.sightTested=true;}
    const geometry=batch('frame').geometry.attributes.position,fm=matrix(batch('frame'),0);
    if(s.time>=p.start+p.riseAge+.6&&p.end-s.time>=1.43)for(const sign of [-1,1]){
     const postX=sign*(w/2+.035);
     let footY=Infinity;
     for(let i=0;i<geometry.count;i++)if(Math.abs(geometry.getX(i)-postX)<.08&&Math.abs(geometry.getZ(i))>.28){
      footY=Math.min(footY,vec().fromBufferAttribute(geometry,i).applyMatrix4(fm).y);
     }
     const pt=vec().set(postX,0,0).applyMatrix4(fm);
     const ground=pavement.highest([pt.x-.001,pt.x+.001,-pt.z-.001,-pt.z+.001])??nav.theatreGround(pt.x,-pt.z);
     m.feetError=Math.max(m.feetError,Math.abs(footY-ground));
    }
    const right=vec().set(1,0,0).transformDirection(mat);
    function gap(v){v.sub(center);return Math.hypot(v.dot(normal),Math.max(0,Math.abs(v.dot(right))-w/2));}
    for(const c of s.cueSheet?.cast||[]){
     const actor=ctx.entities.get(c.id);if(!actor)continue;
     const d=gap(actor.getWorldPosition(vec()));
     if(m.minimumGap==null||d<m.minimumGap){m.minimumGap=d;m.closest={id:c.id,age};}
     m.gapSamples=(m.gapSamples||0)+1;
     const moving=s.actors.find(a=>a.id===c.id)?.actualSpeed||0;
     if(moving<.05)observed('standingGap',d);
     if(p.audience.includes(c.id)&&c.slot)observed('slotGap',gap(vec().set(c.slot.x,0,-c.slot.y)));
    }
   }
  }
  if(peak&&m.peak==null)m.peak=age;
 }
 console.log(w,m.piece,JSON.stringify(m));
 }
 for(const text of ['42','a walking mountain','let a dragon eat the moon','Hello, little town.']){
  const s=structuredClone(base);submit(s,['shadow',null,null,text]);for(let j=0;j<25;j++)step(s,nav);extra.push({w,text,piece:s.setPiece?.kind||null,mood:s.inputSession.mood});
 }
 writeFileSync(new URL('results-k2b.json',out),JSON.stringify({starts,runs,extra},null,2)+'\n');
}
