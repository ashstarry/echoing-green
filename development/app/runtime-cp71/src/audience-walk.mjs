import {bowHolding} from './ensemble.mjs';
import {navigationGraph,pathTo} from './navigation.mjs';
import {onHatch,screenGap} from './paper-theatre.mjs';
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
// Leave an occupied hatch monotonically, then stay outside its perimeter.
function aisle(nav,stage,start,end,origin){
 const graph=navigationGraph(nav);
 const gaps=nav.nodes.map(n=>screenGap(stage,n));
 for(const clearance of [1.55,1.20,.98,.75,.62,.53]){
  const parents=new Int32Array(nav.nodes.length).fill(-1),queue=[start];
  parents[start]=start;
  for(let i=0;i<queue.length&&parents[end]<0;i++){
   const n=queue[i],before=n===start?screenGap(stage,origin):gaps[n];
   for(const next of graph.edges[n]){
    if(parents[next]>=0||gaps[next]+.015<Math.min(before,clearance))continue;
    parents[next]=n;queue.push(next);
   }
  }
  if(parents[end]>=0){
   const route=[];for(let n=end;n!==start;n=parents[n])route.push(n);
   return route.reverse();
  }
 }
 // A resident on the lid must leave even if their ultimate seat is
 // disconnected by the open screen. Stop at a supported clearance node.
 if(onHatch(stage,origin)){
  const exits=nav.nodes.map((p,i)=>({i,p})).filter(q=>gaps[q.i]>1.55&&graph.components[q.i]===graph.components[start]);
  exits.sort((a,b)=>distance(origin,a.p)-distance(origin,b.p));
  for(const exit of exits){const route=pathTo(nav,start,exit.i);if(route.length)return route;}
 }
 return [];
}
export function seatAudience(s,nav,p){
 p.aisles??={};
 for(const c of s.cueSheet.cast){
  if(bowHolding(s,c.id))continue;
  if(!c.row&&c.role!=='clearance')continue;
  const a=s.actors.find(a=>a.id===c.id);
  if(!a?.mobile||a.interactionLock)continue;
  let route=p.aisles[a.id];
  if(!route){
   route=p.aisles[a.id]=aisle(nav,p.theatre,a.node,c.node,a.p);
  }
  if(s.time<c.startAt)continue;
  a.groupDrivenTick=s.tick;
  const speed=onHatch(p.theatre,a.p)?1.8:Math.min(1.45,Math.max(1.05,c.pathLength/5)),budget=speed/20;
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
