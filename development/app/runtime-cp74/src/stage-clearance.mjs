import {inAudienceLane} from './paper-theatre.mjs';
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function forbidden(piece,point,margin=0){
 if(piece.theatre)return inAudienceLane(piece.theatre,point,.6+margin);
 return piece.drum&&gap(piece.drum,point)<piece.ring+(piece.treeRing?.35:.75)+margin;
}
export function holdGroundAnimal(s,nav,id,m,dt){
 // The fox uses the same open-ground planner inside and outside shows.
 if(id==='animal.garden_fox')return false;
 const p=s.setPiece;
 if(!p||!['shadow','bon'].includes(p.kind))return false;
  const clip=nav.activities.clips[id];
  if(!forbidden(p,m.p,nav.moverRadii?.[id]??.35)){m.speed=0;m.strideWeight=0;return true;}
  // Follow the animal's existing ground clip to its next clear sample.
  // Keep its clock at the actual reached pose so resuming is continuous.
  const clock=(m.clock+dt*1.4)%clip.duration;
  const at=clock/clip.duration*(clip.samples.length-1),i=Math.floor(at),a=clip.samples[i],b=clip.samples[i+1]??a,u=at-i;
  const point=a.slice(0,3).map((v,k)=>v+(b[k]-v)*u);
  m.distance+=gap(m.p,point);m.p=point;m.clock=clock;m.speed=1.4;m.strideWeight=1;
  m.yaw=a[3]+u*Math.atan2(Math.sin(b[3]-a[3]),Math.cos(b[3]-a[3]));return true;
 }
