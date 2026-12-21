import {LANTERN_CLEARANCE} from './lantern-clearance.mjs';
import {LANTERN_STATIONS} from './lantern-scene.mjs';
import {foxFloor} from './fox-path.mjs';

const areas=new WeakMap();
const CELL=.04, FOX='animal.garden_fox';
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

// All heights here are relative to the pavement. Keep even low planters
// and railings. The samples include the walls and footprints of the shops.
const scenery=[];
for(let i=0;i<LANTERN_CLEARANCE.length;i+=4){
 const [x,y,z,h]=LANTERN_CLEARANCE.slice(i,i+4);
 if(h>=.28&&z<=.68)scenery.push([x,y]);
}
export function foxIntrusion({p,yaw}){
 const c=Math.cos(yaw),s=Math.sin(yaw);
 let depth=0;
 for(const [x,y] of scenery){
  const dx=x-p[0],dy=y-p[1];
  if(Math.abs(dx)>.62||Math.abs(dy)>.62)continue;
  const u=dx*c+dy*s,v=dy*c-dx*s;
  depth+=Math.max(0,.19-Math.hypot(u-Math.max(-.42,Math.min(.25,u)),v));
 }
 return depth;
}

// The connected low pedestrian mask has a .16 pitch and a .27 resident
// radius. Erode its supported footprint by .52, allowing for raster error.
// Legal roots must ALSO be on the original mask. A .66 exclusion around
// fixed scenery covers the .42 nose + .19 capsule at every orientation,
// half a raster diagonal and a margin. Never extend down the retreat spur.
export function foxArea(data,nav){
 let area=areas.get(data.nodes);if(area)return area;
 const nodes=data.nodes,ox=Math.min(...nodes.map(p=>p[0]))-1,oy=Math.min(...nodes.map(p=>p[1]))-1;
 const w=Math.ceil((Math.max(...nodes.map(p=>p[0]))-ox+1)/CELL),h=Math.ceil((Math.max(...nodes.map(p=>p[1]))-oy+1)/CELL);
 const support=new Uint8Array(w*h),open=new Uint8Array(w*h);
 const ix=x=>Math.round((x-ox)/CELL),iy=y=>Math.round((y-oy)/CELL);
 function disc(field,x,y,r,value){
  const a=(x-ox)/CELL,b=(y-oy)/CELL,t=r/CELL;
  for(let j=Math.max(0,Math.ceil(b-t));j<=Math.min(h-1,b+t);j++){
   const dx=Math.sqrt(Math.max(0,t*t-(b-j)**2));
   if(a+dx>=0&&a-dx<w)field.fill(value,j*w+Math.max(0,Math.ceil(a-dx)),j*w+Math.min(w,Math.floor(a+dx)+1));
  }
 }
 for(const [x,y,z] of nodes){
  if(Math.abs(z-.624)>.04)continue;
  disc(support,x,y,.26,1);
  disc(open,x,y,.134,1);
 }
 // Keep a full raster cell around tiny seams in the stand mask.
 const roots=open.slice();
 for(let k=w;k<open.length-w;k++)if(!roots[k-1]||!roots[k+1]||!roots[k-w]||!roots[k+w])open[k]=0;
 // Only the boundary of unsupported ground needs to cast an exclusion.
 for(let k=w;k<support.length-w;k++)if(!support[k]&&(support[k-1]||support[k+1]||support[k-w]||support[k+w]))
  disc(open,ox+(k%w)*CELL,oy+Math.floor(k/w)*CELL,.53,0);
 if(nav){
  for(const [x,y] of scenery)disc(open,x,y,.66,0);
  for(const hook of LANTERN_STATIONS)disc(open,...hook.anchor.slice(0,2),.75,0);
  for(const [id,clip] of Object.entries(nav.activities.clips)){
   if(id===FOX||!['ride','creature_walk','swim'].includes(clip.motion))continue;
   for(const [x,y] of clip.samples)disc(open,x,y,clip.motion==='ride'?1.17:.68+(clip.radius||.3),0);
  }
  // Authored entry walks, unlike the crowd, cannot steer around the fox.
  for(const trip of Object.values(nav.activities.eventTrips||{})){
   for(const path of [trip.entry,...Object.values(trip.paths||{})])
    for(const [x,y,z] of path)if(Math.abs(z-.624)<1)disc(open,x,y,1.16,0);
  }
  for(const [x,y] of nav.activities.rail?.points||[])disc(open,x,y,1.45,0);
  for(const [i,info] of (nav.activities.spaces?.nodes||[]).entries())if(info.covered)disc(open,...nav.nodes[i].slice(0,2),.54,0);
 }
 // Retain only the largest open component. No isolated doorway, landing
 // or pocket beyond the cycle lane is a destination.
 let main=[];
 for(let i=0;i<open.length;i++)if(open[i]===1){
  const group=[i];open[i]=2;
  for(let j=0;j<group.length;j++){
   const k=group[j];
   for(const q of [k-1,k+1,k-w,k+w])if(open[q]===1){open[q]=2;group.push(q);}
  }
  if(group.length>main.length)main=group;
 }
 open.fill(0);for(const i of main)open[i]=1;
 const has=(x,y)=>{const i=ix(x),j=iy(y);return i>=0&&i<w&&j>=0&&j<h&&open[i+j*w]===1;};
 const contains=p=>has(p[0],p[1])&&foxFloor(data,p)!=null;
 // Search one sample inside the boundary. The interpolated chords
 // between consecutive samples then stay within the legal raster.
 const inside=open.slice();
 for(const k of main)for(const d of [1,-1,w,-w,w+1,w-1,-w+1,-w-1])if(!open[k+d])inside[k]=0;
 const interior=(x,y)=>inside[ix(x)+iy(y)*w]===1;
 const points=nodes.filter(p=>interior(...p));
 area={has,interior,contains,points,nav,data};
 areas.set(data.nodes,area);return area;
}

// Tangent-continuous motion primitives. Five of the tightest arcs would
// make one complete turn. Use the same angular pitch for the exit test.
const SPAN=.32,STEPS=8,TURN=2*Math.PI/5;
const arcs=[0,.28,-.28,.59,-.59,.94,-.94,TURN,-TURN].map(turn=>{
 const samples=[];
 for(let i=1;i<=STEPS;i++){
  const a=turn*i/STEPS;
  samples.push([turn?-SPAN*Math.sin(a)/turn:-SPAN*i/STEPS,turn?SPAN*(Math.cos(a)-1)/turn:0,a,Math.cos(a),Math.sin(a)]);
 }
 return {turn,samples};
});
function extend(area,from,arc,clear){
 const {x,y,yaw}=from,c=Math.cos(yaw),s=Math.sin(yaw);
 let u,v;
 for(const [dx,dy,a,ca,sa] of arc.samples){
  u=x+dx*c-dy*s;v=y+dy*c+dx*s;
  if(!area.interior(u,v)||!clear(u,v,c*ca-s*sa,s*ca+c*sa))return null;
 }
 return {x:u,y:v,yaw:yaw+arc.turn,prev:from,arc};
}
function trace(area,m,end){
 const path=[];
 while(end.prev){path.push(end);end=end.prev;}
 const poses=[{p:m.p.slice(),yaw:m.yaw,d:0}];
 for(const {prev,arc} of path.reverse()){
  const c=Math.cos(prev.yaw),s=Math.sin(prev.yaw);
  for(const [dx,dy,a] of arc.samples){
   const p=[prev.x+dx*c-dy*s,prev.y+dy*c+dx*s,m.p[2]],last=poses.at(-1);
   if(!area.contains(p)||!area.contains([(p[0]+last.p[0])/2,(p[1]+last.p[1])/2]))return null;
   poses.push({p,yaw:prev.yaw+a,d:last.d+distance(last.p,p)});
  }
 }
 return {poses,length:poses.at(-1).d};
}
// A stop needs a way out. Certify a complete turning disc here, even
// though the planner will usually leave it along a much gentler tangent.
// The disc is a clearance test only. It is never played as a circle.
function escape(area,q,clear,margin=.04){
 for(const sign of [-1,1]){
  const R=SPAN/TURN,cx=q.x+sign*R*Math.sin(q.yaw),cy=q.y-sign*R*Math.cos(q.yaw);
  let good=true;
  for(let i=0;i<40;i++){
   const yaw=q.yaw+sign*i*Math.PI/20,c=Math.cos(yaw),s=Math.sin(yaw);
   const x=cx-sign*R*s,y=cy+sign*R*c;
   if(!area.interior(x,y)||!area.interior(x+margin,y)||!area.interior(x-margin,y)||!area.interior(x,y+margin)||!area.interior(x,y-margin)||!clear(x,y,c,s)){good=false;break;}
  }
  if(good)return [cx,cy];
 }
 return null;
}
export function planRoam(area,m,target,clear,{span=10,breadth=20,face=null,bias=0,turnStart=null,faceLimit=Infinity}={}){
 if(!area.contains(m.p))return null;
 let beam=[{x:m.p[0],y:m.p[1],yaw:m.yaw,cost:0}];
 const choices=[];
 for(let depth=1;depth<=span;depth++){
  const next=[];
  for(const from of beam)for(const arc of arcs){
   const q=extend(area,from,arc,clear);if(!q)continue;
   const dx=target[0]-q.x,dy=target[1]-q.y,d=Math.sqrt(dx*dx+dy*dy);
   const steering=arc.turn-(from.arc?.turn||0),sweep=Math.abs(q.yaw-m.yaw);
   q.cost=from.cost+.075*arc.turn**2+.055*steering**2+.55*Math.max(0,sweep-3.65);
   const heading=(dx*Math.cos(q.yaw)+dy*Math.sin(q.yaw))/Math.max(.25,d);
   // Avoid following one tight bend with another in the same direction.
   const local=turnStart&&Math.hypot(q.x-turnStart.p[0],q.y-turnStart.p[1])<1.2;
   const winding=local?Math.abs(q.yaw-turnStart.yaw):0;
   const windup=Math.max(0,Math.abs(q.yaw-m.yaw+bias)-3.7,winding-3.6);
   q.score=q.cost+d+.27*heading+1.23*windup**2;
   next.push(q);
  }
  if(!next.length)break;
  next.sort((a,b)=>a.score-b.score);
  beam=[];const seen=new Set();
  for(const q of next){
   const key=(Math.round(q.x*6)*128+Math.round(q.y*6))*32+((Math.round(q.yaw*3.18)%20+20)%20);
   if(seen.has(key))continue;
   seen.add(key);beam.push(q);if(beam.length===breadth)break;
  }
  if(depth<2)continue;
  for(const q of beam){
   const d=Math.hypot(q.x-m.p[0],q.y-m.p[1]);
   const angle=face?Math.abs(Math.atan2(Math.sin(face(q)-q.yaw),Math.cos(face(q)-q.yaw))):0;
   if(angle>faceLimit)continue;
   choices.push({q,value:q.score-.15*depth+.78*angle+Math.max(0,1.65-d)*1.5});
  }
 }
 choices.sort((a,b)=>a.value-b.value);
 for(const {q} of choices){
  const disc=escape(area,q,clear,breadth>40?0:.04);if(!disc)continue;
  const route=trace(area,m,q);
  if(route)return {...route,disc};
 }
 return null;
}
