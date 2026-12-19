import {gardenRefuges} from './garden-refuges.mjs';
import {GARDEN_RETREAT,foxFloor} from './fox-path.mjs';
import {pathTo,navigationGraph} from './navigation.mjs';
import {inAudienceLane,theatreOffset} from './paper-theatre.mjs';
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function forbidden(piece,point,margin=0){
 if(piece.theatre)return inAudienceLane(piece.theatre,point,.6+margin);
 return piece.drum&&gap(piece.drum,point)<piece.ring+(piece.treeRing?.35:.75)+margin;
}
export function holdGroundAnimal(s,nav,id,m,dt){
 const p=s.setPiece;
 if(!p||!['shadow','bon'].includes(p.kind)){
  if(id==='animal.garden_fox'&&m.stageWalk&&foxFloor(nav.activities.foxRoaming,m.p)==null){
   if(!m.stageWalk.returnPath){
    const nearest=nav.nodes.reduce((best,n,i)=>gap(n,m.p)<gap(nav.nodes[best],m.p)?i:best,0);
    const home=nav.activities.foxRoaming.navNodes.reduce((a,b)=>gap(nav.nodes[a],m.p)<gap(nav.nodes[b],m.p)?a:b);
    m.stageWalk.returnPath=pathTo(nav,nearest,home);
   }
   const route=m.stageWalk.returnPath;
   if(route.length){
    const dest=nav.nodes[route[0]],d=gap(dest,m.p),travel=Math.min(d,dt);
    if(d){m.yaw=Math.atan2(dest[1]-m.p[1],dest[0]-m.p[0])+Math.PI;
     m.p=m.p.map((v,k)=>v+((k===2?dest[k]-.03:dest[k])-v)*travel/d);}
    m.distance+=travel;m.speed=travel/dt;m.strideWeight=m.speed;
    if(d===travel)route.shift();return true;
   }
  }
  delete m.stageWalk;return false;
 }
 if(id!=='animal.garden_fox'){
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
 if(m.stageWalk?.id!==p.id){
  const garden=nav.activities.foxRoaming,graph=navigationGraph(nav);
  const nearest=nav.nodes.reduce((best,n,i)=>gap(n,m.p)<gap(nav.nodes[best],m.p)?i:best,0);
  function room(pos){
   if(p.drum)return gap(pos,p.drum)-p.ring-.75;
   const [x,y]=theatreOffset(p.theatre,pos);
   return Math.max(Math.abs(x)-p.theatre.width/2-.70,-.96-y,y-(p.theatre.audienceDepth??4.5));
  }
  const targets=gardenRefuges(nav).filter(n=>graph.components[n]===graph.components[nearest])
   .map(n=>({n,pos:nav.nodes[n]}));
  const edge=targets.filter(t=>garden.navNodes.includes(t.n)).sort((a,b)=>gap(a.pos,GARDEN_RETREAT)-gap(b.pos,GARDEN_RETREAT))[0];
  if(edge&&Array.from({length:20},(_,i)=>edge.pos.map((v,k)=>v+(GARDEN_RETREAT[k]-v)*(i+1)/20)).every(pos=>foxFloor(garden,pos)!=null)){
   targets.push({n:edge.n,pos:GARDEN_RETREAT,retreat:true});
  }
  // Prefer a close refuge that clears the whole animal. If the garden is
  // narrow, maximize available space and turn the long axis along its rim.
  const safe=nav.moverRadii?.[id]??.85;
  targets.sort((a,b)=>Math.min(safe,room(b.pos))-Math.min(safe,room(a.pos))||gap(a.pos,m.p)-gap(b.pos,m.p));
  const goal=targets[0],path=goal?pathTo(nav,nearest,goal.n).map(i=>nav.nodes[i].slice(0,3)):[];
  if(goal?.retreat)path.push([goal.pos[0],goal.pos[1],goal.pos[2]+.03]);
  m.stageWalk={id:p.id,path};
  Object.assign(s.foxBehavior,{route:null,phase:'look',clock:0});
 }
 const path=m.stageWalk.path;
 const pace=p.drum?2.5:2.15;let remaining=pace*dt;
 while(path.length&&remaining>0){
  const dest=path[0],dx=dest[0]-m.p[0],dy=dest[1]-m.p[1],d=Math.hypot(dx,dy),move=Math.min(d,remaining);
  if(d){m.p[0]+=dx*move/d;m.p[1]+=dy*move/d;m.p[2]+=(dest[2]-.03-m.p[2])*move/d;m.yaw=Math.atan2(dy,dx)+Math.PI;}
  remaining-=move;m.distance+=move;if(move>=d)path.shift();
 }
 if(!path.length){
  const center=p.drum??p.theatre.center;
  const xy=p.theatre&&theatreOffset(p.theatre,m.p);
  const axis=xy&&Math.abs(xy[0])-p.theatre.width/2-.7>Math.max(-.96-xy[1],xy[1]-(p.theatre.audienceDepth??4.5))?p.theatre.normal:p.theatre?.right;
  const tangent=p.drum?Math.atan2(m.p[1]-center[1],m.p[0]-center[0])+Math.PI/2:Math.atan2(axis[1],axis[0]);
  const turn=tangent-m.yaw;
  m.yaw+=Math.max(-dt*2.4,Math.min(dt*2.4,Math.atan2(Math.sin(turn),Math.cos(turn))));
 }
 m.speed=(pace*dt-remaining)/dt;m.strideWeight=Math.min(1,m.speed);m.intent=m.speed?'walk':'look';return true;
}
