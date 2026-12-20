import fs from 'node:fs';
import * as T from '../../node_modules/three/build/three.module.js';
import {model} from '../../scripts/offline-model.mjs';
import {createEventTravelView} from '../../src/event-travel-view.mjs';
const assets=new URL('../../public/assets/',import.meta.url);
const read=n=>JSON.parse(fs.readFileSync(new URL(n+'.json',assets)));
export function stationContacts({scene,entities,parts}){
 const sockets=read('actor-sockets'),trips=read('event-trips');
const view=createEventTravelView({entities,parts,sockets,seated:read('seated-rigs'),support:read('event-support')});
const solids=new Map(),bins=new Map(),ray=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0)),hit=new T.Vector3();
scene.traverse(o=>{
 if(!o.isMesh)return;
 let parent=o;while(parent&&!parent.userData.entity_id)parent=parent.parent;
 if(parent&&!parent.userData.entity_id.startsWith('seat.station_'))return;
 const seat=!!parent,attr=o.geometry.attributes.position,index=o.geometry.index;
 const points=Array.from({length:attr.count},(_,i)=>new T.Vector3().fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld));
 for(let i=0;i<(index?.count??attr.count);i+=3){
  const pts=[0,1,2].map(j=>points[index?index.getX(i+j):i+j]),b=new T.Box3().setFromPoints(pts);
  if(b.min.y>2.6||b.max.y<.35||b.min.z>7.5||b.max.z<2.7||b.min.x>2.6||b.max.x< -7)continue;
  const normal=T.Triangle.getNormal(...pts,new T.Vector3());const surface={pts,seat,box:b,name:o.name};
  for(let x=Math.floor(b.min.x*2);x<=b.max.x*2;x++)for(let z=Math.floor(b.min.z*2);z<=b.max.z*2;z++){
   const k=x+','+z;
   if(!solids.has(k))solids.set(k,[]);solids.get(k).push(surface);
   if(normal.y<.6)continue;
   if(!bins.has(k))bins.set(k,[]);bins.get(k).push({pts,seat});
  }
 }
});
function floor(p,seat=false){
 ray.origin.set(p.x,seat?1.4:1.01,p.z);
 let best=-Infinity;
 for(const row of bins.get(Math.floor(p.x*2)+','+Math.floor(p.z*2))||[]){
  if(row.seat===seat&&ray.intersectTriangle(...row.pts,false,hit))best=Math.max(best,hit.y);
 }
 return best;
}
// Count surface crossings on the actual torso mesh against decoded station
// scenery. The seat surface is measured separately in the seated pose.
function torsoHits(body){
 const box=new T.Box3().setFromObject(body,true),near=new Set(),result=new Set();
 for(let x=Math.floor(box.min.x*2);x<=box.max.x*2;x++)for(let z=Math.floor(box.min.z*2);z<=box.max.z*2;z++){
  for(const row of solids.get(x+','+z)??[])if(!row.seat&&row.box.intersectsBox(box))near.add(row);
 }
 if(!near.size)return [];
 const attr=body.geometry.attributes.position,index=body.geometry.index;
 const verts=Array.from({length:attr.count},(_,i)=>new T.Vector3().fromBufferAttribute(attr,i).applyMatrix4(body.matrixWorld));
 const segment=new T.Ray(),point=new T.Vector3();
 function crosses(a,b,tri){
  const length=segment.direction.subVectors(b,a).length();if(length<.001)return false;
  segment.direction.divideScalar(length);segment.origin.copy(a);
  return segment.intersectTriangle(...tri,false,point)&&point.distanceTo(a)>.001&&point.distanceTo(b)>.001&&point.distanceTo(a)<length;
 }
 for(let i=0;i<(index?.count??attr.count);i+=3){
  const tri=[0,1,2].map(k=>verts[index?index.getX(i+k):i+k]);
  for(const row of near){
   if(result.has(row.name)||!row.box.intersectsTriangle(new T.Triangle(...tri)))continue;
   for(let j=0;j<3;j++)if(crosses(tri[j],tri[(j+1)%3],row.pts)||crosses(row.pts[j],row.pts[(j+1)%3],tri))result.add(row.name);
  }
 }
 return [...result];
}
function solePoints(id,side){
 const part=parts.get(id+'/event_ankle_'+side),o=part.getObjectByProperty('isMesh',true),attr=o.geometry.attributes.position;
 const pts=Array.from({length:attr.count},(_,i)=>new T.Vector3().fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld));
 const min=Math.min(...pts.map(p=>p.y)),bottom=pts.filter(p=>p.y<min+.003);
 return bottom;
}
const rows=[];
for(const id of Object.keys(trips).filter(k=>k.includes('waiting_passenger'))){
 const c=trips[id];
 const body=entities.get(id).getObjectByProperty('isMesh',true);
 const seatGaps=[];
 const attr=body.geometry.attributes.position;
 const pts=Array.from({length:attr.count},(_,i)=>new T.Vector3().fromBufferAttribute(attr,i).applyMatrix4(body.matrixWorld));
 const min=Math.min(...pts.map(p=>p.y));for(const p of pts.filter(p=>p.y<min+.01)){const h=floor(p,true);if(Number.isFinite(h))seatGaps.push(p.y-h);}
 function record(phase,i,g){
  if(g)view.frame({eventGuests:{[id]:{active:true,walked:0,gaitWeight:0,stand:1,...g}},residentActions:{}});
  const torso=torsoHits(body);
  const feet=['left','right'].map(side=>solePoints(id,side).map(p=>p.y-floor(p)));rows.push({id,phase,i,torso,min:feet.map(f=>Math.min(...f)),max:feet.map(f=>Math.max(...f)),...(phase==='home'?{seatGaps}: {})});
 }
 record('home',0);
 for(let i=0;i<=32;i++)record('prepare',i,{phase:'prepare',p:c.home,yaw:c.home[3],stand:i/32});
 for(const phase of ['outFrames','backFrames']){
  for(const [i,f] of c[phase].entries()){
   record(phase,i,{phase:phase==='outFrames'?'entry_out':'entry_home',
    p:[f.root[0],f.root[1],f.poseHeight??f.root[2]],yaw:f.root[3],authorFeet:f.feet});
  }
 }
 for(let i=0;i<=36;i++)record('sit',i,{phase:'sit',p:c.home,yaw:c.home[3],stand:1-i/36});
}
 return rows;
}
export const rows=stationContacts(model());
