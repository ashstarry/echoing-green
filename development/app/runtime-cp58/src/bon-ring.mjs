// A closed counter-clockwise route on the same clearance-eroded graph as ordinary walks.
import {pathTo} from './navigation.mjs';
const cache=new WeakMap();
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function bonRoute(nav,tree){
 if(cache.has(nav))return cache.get(nav);
 const radius=2.7,anchors=[];
 for(let i=0;i<72;i++){
  const angle=i*Math.PI/36,p=[tree[0]+radius*Math.cos(angle),tree[1]+radius*Math.sin(angle)];
  let nearest=0,dist=Infinity;
  for(const [n,node] of nav.nodes.entries()){const d=gap(node,p);if(d<dist){dist=d;nearest=n;}}
  if(anchors.at(-1)!==nearest)anchors.push(nearest);
 }
 // A fixed structure cuts across the plaza's pedestrian ring. Cut the loop
 // at its longest detour and use the uninterrupted CCW section for the dance.
 const paths=anchors.map((n,i)=>pathTo(nav,n,anchors[(i+1)%anchors.length]));
 const cut=paths.reduce((best,path,i)=>path.length>paths[best].length?i:best,0);
 const nodes=[];
 for(let k=1;k<paths.length;k++)nodes.push(...paths[(cut+k)%paths.length].slice(0,-1));
 nodes.push(anchors[cut]);
 const result={radius,nodes:[...nodes]};cache.set(nav,result);return result;
}
export function danceStep(s,nav,p){
 if(!p.arc?.length)return;
 p.progress??={};
 const actors=p.dancers.map(id=>s.actors.find(a=>a.id===id));
 if(!p.stations){
  p.stations={};
  const nearest=point=>p.arc.reduce((best,n,i)=>gap(nav.nodes[n],point)<gap(nav.nodes[p.arc[best]],point)?i:best,0);
  for(const a of actors){
   const seat=s.cueSheet.cast.find(c=>c.id===a.id);
   p.stations[a.id]=nearest(nav.nodes[seat.node]);
  }
 }
 for(const a of actors){
  const id=a.id;
  if(p.progress[id]==null){
   let station=p.stations[id],target=nav.nodes[p.arc[station]];
   if(gap(a.p,target)>.48){
    const alternate=p.arc.slice(0,Math.floor(p.arc.length*.60)).findIndex((n,i)=>
     gap(a.p,nav.nodes[n])<.28&&actors.every(b=>b===a||gap(nav.nodes[p.arc[p.stations[b.id]]],nav.nodes[n])>1.12));
    if(alternate<0)continue;
    station=p.stations[id]=alternate;target=nav.nodes[p.arc[station]];
   }
   p.progress[id]=station;
  }
  a.groupDrivenTick=s.tick;
  let cursor=p.progress[id];
  if(p.walkAt!=null&&gap(a.p,nav.nodes[p.arc[cursor]])<.001)cursor=Math.min(p.arc.length-1,cursor+1);
  p.progress[id]=cursor;
  const point=nav.nodes[p.arc[cursor]],dx=point[0]-a.p[0],dy=point[1]-a.p[1],d=Math.hypot(dx,dy);
  const beat=(s.time-p.start)*1.6%8,travel=Math.min(d,beat<7&&!p.finished?.[id] ? .41/20:0),u=d?travel/d:0;
  a.p=[a.p[0]+dx*u,a.p[1]+dy*u,a.p[2]+(point[2]-.02*a.scale+.006-a.p[2])*u];
  a.node=p.arc[cursor];a.walked+=travel;a.speed=a.actualSpeed=travel*20;
  a.mode=travel?'walk':'idle';
  if(travel){const turn=Math.atan2(dy,dx)+Math.PI/2-a.yaw;a.yaw+=Math.max(-.15,Math.min(.15,Math.atan2(Math.sin(turn),Math.cos(turn))));}
  a.gaitWeight=Math.min(1,a.speed/.41);a.path=[a.node];a.target=a.node;
  if(p.walkAt!=null){
   const start=nav.nodes[p.arc[p.stations[id]]],angle=Math.atan2(a.p[1]-p.tree[1],a.p[0]-p.tree[0])-Math.atan2(start[1]-p.tree[1],start[0]-p.tree[0]);
   if(Math.atan2(Math.sin(angle),Math.cos(angle))>=2.35)p.finished[id]=true;
  }
 }
 const ringClear=()=>s.actors.every(a=>p.dancers.includes(a.id)||Math.abs(a.p[2]-p.tree[2])>1.8||
  Math.abs(gap(a.p,p.tree)-p.ring)>.6);
 if(p.walkAt==null&&ringClear()&&actors.every(a=>p.progress[a.id]!=null&&gap(a.p,nav.nodes[p.arc[p.stations[a.id]]])<.001)){
  p.walkAt=s.time;p.finished={};p.end=Math.max(p.end,s.time+28);
 }
}

export function ringStep(piece,id,from,to){
 if(piece?.kind!=='bon'||piece.dancers.includes(id)||piece.drummer===id)return true;
 const outside=p=>Math.abs(gap(p,piece.tree)-piece.ring);
 return outside(from)<.64||outside(to)>=.64;
}
