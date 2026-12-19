import {pathTo} from './navigation.mjs';
import {screenGap} from './paper-theatre.mjs';
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function seatAudience(s,nav,p){
 p.aisles??={};
 for(const c of s.cueSheet.cast){
  if(!c.row&&c.role!=='clearance')continue;
  const a=s.actors.find(a=>a.id===c.id);
  if(!a?.mobile||a.interactionLock)continue;
  let route=p.aisles[a.id];
  if(!route){
   const gap=screenGap(p.theatre,a.p);
   const blocked=new Set(nav.nodes.flatMap((n,i)=>screenGap(p.theatre,n)<Math.min(gap,1.56)-.01?[i]:[]));
   route=p.aisles[a.id]=pathTo(nav,a.node,c.node,blocked);
   if(!route.length&&p.riseAge==null)route=p.aisles[a.id]=pathTo(nav,a.node,c.node);
   if(!route.length){delete p.aisles[a.id];continue;}
  }
  if(s.time<c.startAt)continue;
  a.groupDrivenTick=s.tick;
  const speed=Math.min(1.45,Math.max(1.05,c.pathLength/5)),budget=speed/20;
  let left=budget;
  while(left>0&&route.length){
   const n=route[0],target=nav.nodes[n],d=distance(a.p,target),travel=Math.min(left,d);
   if(d>.00001){
    const dx=target[0]-a.p[0],dy=target[1]-a.p[1];
    a.p[0]+=dx*travel/d;a.p[1]+=dy*travel/d;
    const turn=Math.atan2(dy,dx)+Math.PI/2-a.yaw;
    a.yaw+=Math.max(-.15,Math.min(.15,Math.atan2(Math.sin(turn),Math.cos(turn))));
   }
   left-=travel;if(travel>=d){a.node=n;route.shift();}
  }
  a.walked+=budget-left;a.actualSpeed=a.speed=(budget-left)*20;
  a.p[2]=nav.nodes[a.node][2]-.02*a.scale+.006;a.path=[];a.target=null;
  a.mode=a.speed?'walk':'idle';a.gaitWeight=Math.min(1,a.speed);
  if(!route.length){a.reservation=c.node;const turn=c.facing-a.yaw;a.yaw+=Math.max(-.16,Math.min(.16,Math.atan2(Math.sin(turn),Math.cos(turn))));}
 }
}
