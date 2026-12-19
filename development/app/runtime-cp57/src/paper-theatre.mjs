// The stage and audience use the same east/north coordinates as the navigation grid.
import {createPavingSupport} from './foot-support.mjs';
const cache=new WeakMap(),validation=new WeakMap();
function axes(direction){
 const length=Math.hypot(...direction);
 const normal=direction.map(x=>x/length);
 return {normal,right:[-normal[1],normal[0]]};
}
export function theatreOffset(stage,p){
 const dx=p[0]-stage.center[0],dy=p[1]-stage.center[1];
 return [dx*stage.right[0]+dy*stage.right[1],dx*stage.normal[0]+dy*stage.normal[1]];
}
export function theatrePoint(stage,x,y){
 return stage.center.slice(0,2).map((v,i)=>v+x*stage.right[i]+y*stage.normal[i]);
}
function candidates(nav,tree,direction,width,height){
 const key=[Boolean(nav.theatreClear),...tree,...direction,width].join('/');
 if(!cache.has(nav))cache.set(nav,new Map());
 const stored=cache.get(nav);
 if(stored.has(key))return stored.get(key);
 const support=createPavingSupport(nav.activities.paving),found=[];
 // Each navigation centre was eroded from the obstacle field by field_radius.
 // Cover a mesh of small tiles with those clearance discs, including the tile corners.
 const across=Math.ceil((width+.2)/nav.step),deep=Math.ceil(.7/nav.step);
 const reach=nav.field_radius-Math.hypot((width+.2)/across,.7/deep)/2;
 const radius=Math.ceil(reach/nav.step);
 function clear(x,y){
  const gx=Math.round((x-nav.origin[0])/nav.step),gy=Math.round((y-nav.origin[1])/nav.step);
  for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++){
   const n=nav.nodes[nav.grid[[gx+i,gy+j]]];
   if(n&&Math.hypot(x-n[0],y-n[1])<=reach)return true;
  }
  return false;
 }
 for(let ix=0;ix<nav.size[0];ix+=.5)for(let iy=0;iy<nav.size[1];iy+=.5){
  const n=[nav.origin[0]+ix*nav.step,nav.origin[1]+iy*nav.step,tree[2]];
  const distance=Math.hypot(tree[0]-n[0],tree[1]-n[1]);
  if(distance<2.6||distance>3.6)continue;
  const stage={center:n.slice(0,3),...axes(direction),width,height};
  const [tx,ty]=theatreOffset(stage,tree);
  if(ty>0&&ty<=6&&Math.abs(tx)<width/2+.2)continue;
  let usable=true;
  for(let i=0;!nav.theatreClear&&i<across&&usable;i++)for(let j=0;j<deep&&usable;j++){
   usable=clear(...theatrePoint(stage,(width+.2)*((i+.5)/across-.5),.7*((j+.5)/deep-.5)));
  }
  if(!usable)continue;
  const floors=[-1,1].map(sign=>{
   const [x,y]=theatrePoint(stage,sign*(width/2+.035),0);
   return support?.highest([x-.001,x+.001,y-.001,y+.001])??nav.theatreGround?.(x,y);
  });
  if(floors.some(z=>z==null)||Math.abs(floors[0]-floors[1])>.05)continue;
  stage.center[2]=(floors[0]+floors[1])/2;stage.feet=floors;
  const area=[];
  for(const [idx,p] of nav.nodes.entries()){
   const [x,y]=theatreOffset(stage,p);
   if(Math.abs(x)<=2.1&&y>=1.5&&y<=4.5)area.push(idx);
  }
  if(area.length>=14)found.push({stage,area});
 }
 stored.set(key,found);return found;
}
export function theatreLayout(nav,free,tree,side,people=[]){
 const allowed=new Set(free);
 for(const [width,height] of [[3.7,1.5],[2.8,1.2]]){
  const choices=[];
  for(const {stage,area} of candidates(nav,tree,side,width,height)){
   const nodes=area.filter(n=>allowed.has(n));
   if(nodes.length<14||people.some(({point,canStep})=>{
    if(!canStep&&screenGap(stage,point)<1.52)return true;
    const [x,y]=theatreOffset(stage,point);
    return Math.abs(x)<width/2+.22&&Math.abs(y)<.45&&Math.abs(point[2]-stage.center[2])<1.8;
   }))continue;
   choices.push({stage,nodes,score:nodes.length,right:-theatreOffset(stage,tree)[0]});
  }
  choices.sort((a,b)=>b.score-a.score||b.right-a.right);
  for(const {stage,nodes,score} of choices){
   // Cache only the static floor and fixed-camera tests. People, free
   // audience nodes and the ranking are evaluated for every performance.
   if(!validation.has(stage)){
    let ok=!nav.theatreClear||nav.theatreClear(stage);
    if(ok&&nav.theatreClear){
     const paving=nav.theatrePaving??=createPavingSupport(nav.activities.paving);
     for(let i=0;i<=24&&ok;i++)for(let j=0;j<=4&&ok;j++){
      const [x,y]=theatrePoint(stage,(i/24-.5)*(width+.2),(j/4-.5)*.7);
      const z=paving.heightAt(x,y)??nav.theatreGround?.(x,y);
      ok=z!=null&&Math.abs(z-stage.center[2])<=nav.step;
     }
    }
    validation.set(stage,ok&&(!nav.theatreVisible||nav.theatreVisible(stage)));
   }
   if(!validation.get(stage))continue;
   return {stage:{...stage,freeAudience:score},nodes,look:stage.center};

  }
 }
 return null;
}

export function screenGap(stage,p){
 const [x,y]=theatreOffset(stage,p);
 return Math.hypot(y,Math.max(0,Math.abs(x)-stage.width/2));
}
// Keep a walking lane around the closed hatch while neighbors clear the site.
export function theatreStep(stage,from,to){
 if(!stage)return true;
 const gap=screenGap(stage,to);
 const before=screenGap(stage,from);
 return before>=1.5?gap>=Math.min(1.55,before)-1e-8:gap>=.4||gap>=before-1e-6;
}

// Fit the two arcs to the reachable part of the rectangle, including people
// who can simply turn in their current place.
export function audienceRows(nav,stage,nodes){
 if(!nodes.length)return {nodes:[],front:[]};
 const seats=nodes.map(n=>({n,xy:theatreOffset(stage,nav.nodes[n])}));
 const depths=seats.map(s=>s.xy[1]).sort((a,b)=>a-b);
 const split=(depths[0]+depths.at(-1))/2;
 const rows=[[],[]];
 for(const row of [0,1]){
  const band=seats.filter(s=>row?s.xy[1]>split:s.xy[1]<=split);
  if(!band.length)continue;
  const xs=band.map(s=>s.xy[0]),start=Math.min(...xs),end=Math.max(...xs);
  const depth=depths[Math.floor((depths.length-1)*(row?.78:.18))];
  const count=Math.max(1,Math.round((end-start)/.68));
  for(let i=0;i<=count;i++){
   const u=i/count,x=start+(end-start)*u,y=depth+.25*Math.sin(u*Math.PI);
   const near=band.reduce((a,b)=>Math.hypot(a.xy[0]-x,a.xy[1]-y)<Math.hypot(b.xy[0]-x,b.xy[1]-y)?a:b);
   if(!rows[row].includes(near.n))rows[row].push(near.n);
  }
 }
 return {nodes:rows.flat(),front:rows[0]};
}
