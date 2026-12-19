// The stage and audience use the same east/north coordinates as the navigation grid.
import {routeZones,decodeZones} from './theatre-routes.mjs';
import {gardenRefuges} from './garden-refuges.mjs';
import {navigationGraph} from './navigation.mjs';
import {GARDEN_RETREAT} from './fox-path.mjs';
import {createPavingSupport} from './foot-support.mjs';
const cache=new WeakMap();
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
function supportedSite(nav,stage){
    let ok=(!nav.theatreVisible||nav.theatreVisible(stage))&&(!nav.theatreClear||nav.theatreClear(stage));
    if(ok&&nav.theatreClear){
     const paving=nav.theatrePaving??=createPavingSupport(nav.activities.paving);
     for(let i=0;i<=24&&ok;i++)for(let j=0;j<=4&&ok;j++){
      const [x,y]=theatrePoint(stage,(i/24-.5)*(stage.width+.2),(j/4-.5)*.7);
      const supported=(dx,dy)=>{
       const z=paving.heightAt(x+dx,y+dy)??nav.theatreGround?.(x+dx,y+dy);
       return z!=null&&Math.abs(z-stage.center[2])<=.085;
      };
      ok=supported(0,0);
      for(const r of [.06,.12])for(let k=0;!ok&&k<12;k++)
       ok=supported(r*Math.cos(k*Math.PI/6),r*Math.sin(k*Math.PI/6));
     }
    }
 return ok;
}
function* computeCandidates(nav,tree,direction,width,height){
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
 // Cover the plaza grid first, then refine the neighborhood of viable
 // coarse sites down to one fifth of a navigation cell.
 const points=[],seen=new Set();
 function enqueue(ix,iy){
  const key=Math.round(ix*5)+','+Math.round(iy*5);
  if(!seen.has(key)){seen.add(key);points.push([ix,iy]);}
 }
 for(let ix=0;ix<nav.size[0];ix++)for(let iy=0;iy<nav.size[1];iy++)enqueue(ix,iy);
 const coarseCount=points.length;
 for(let k=0;k<points.length;k++){
  const [ix,iy]=points[k],n=[nav.origin[0]+ix*nav.step,nav.origin[1]+iy*nav.step,tree[2]];
  yield;
  const stage={center:n.slice(0,3),...axes(direction),width,height};


  let usable=true;
  for(let i=0;!nav.theatreClear&&i<across&&usable;i++)for(let j=0;j<deep&&usable;j++){
   usable=clear(...theatrePoint(stage,(width+.2)*((i+.5)/across-.5),.7*((j+.5)/deep-.5)));
  }
  if(!usable)continue;
  const floors=[-1,1].map(sign=>{
   const [x,y]=theatrePoint(stage,sign*(width/2+.035),0);
   return support?.heightAt(x,y)??nav.theatreGround?.(x,y);
  });
  if(floors.some(z=>z==null)||Math.abs(floors[0]-floors[1])>.05)continue;
  stage.center[2]=(floors[0]+floors[1])/2;stage.feet=floors;
  if(!supportedSite(nav,stage))continue;
  if(k<coarseCount)for(let dx=-4;dx<=4;dx++)for(let dy=-4;dy<=4;dy++)enqueue(ix+dx/5,iy+dy/5);
  // Neighboring placements share the same piece of paving. Retain spaced
  // representatives for occupancy checks instead of duplicating seat lists.
  if(found.some(o=>Math.hypot(o.stage.center[0]-n[0],o.stage.center[1]-n[1])<.064))continue;
  const area=[];
  for(const [idx,p] of nav.nodes.entries()){
   const [x,y]=theatreOffset(stage,p);
   if(Math.abs(x)<=4.2&&y>=1.6&&y<=4.5)area.push(idx);
  }
  if(area.length>=14)found.push({stage,area});
 }
 stored.set(key,found);return found;
}
function candidates(nav,tree,side,width,height){
 const it=computeCandidates(nav,tree,side,width,height);
 let step; do {step=it.next();}while(!step.done);
 return step.value;
}
function* variants(side){
 for(const w of [3.7,3.2])for(const degrees of [0,-15,15,-10,10,-5,5]){
  const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  yield [w,[side[0]*c-side[1]*s,side[0]*s+side[1]*c]];
 }
}
export async function prepareTheatre(nav,tree,side,wait){
 const all=[];
 for(const [w,normal] of variants(side)){
  const it=computeCandidates(nav,tree,normal,w,1.5);
  let start=performance.now(),result;
  while(!(result=it.next()).done){
   if(performance.now()-start>=8){await wait();start=performance.now();}
  }
  all.push(...result.value);
 }
 return nav.theatreSites=all;
}
export function theatreLayout(nav,free,tree,side,people=[],movers=[],cyclePath=[]){
 const allowed=new Set(free),view=nav.liveView?.();
 const sites=nav.theatreSites??=Array.from(variants(side)).flatMap(([w,d])=>candidates(nav,tree,d,w,1.5));
 const foxRadius=nav.moverRadii?.['animal.garden_fox']??.55;
 const bikeRadius=nav.moverRadii?.['bicycle.street_bicycle']??.9;
 const graph=navigationGraph(nav),mobile=new Set(people.filter(o=>o.canStep).map(o=>o.id));
 const components=new Set(nav.actors.filter(a=>mobile.has(a.id)&&a.entry.length).map(a=>graph.components[a.entry.at(-1)]));
 const choices=[];
  for(const site of sites){
   const {stage:base,area}=site;
   let stage=base;
   if(stage.restClear===false&&stage.swungClear===false)continue;
   const width=stage.width;
   let nodes=area.filter(n=>allowed.has(n)&&(!components.size||components.has(graph.components[n])));
   // Keep the audience in front of the bicycle approach when the paving
   // offers enough laterally spaced places on the near side of that lane.
   const approach=cyclePath.map(p=>theatreOffset(stage,p)).filter(([x,y])=>Math.abs(x)<stage.width/2+bikeRadius+.7&&y>0);
   const depth=Math.min(4.5,...approach.map(([,y])=>y-bikeRadius-.15));
   if(depth>=1.6&&depth<4.5){
    const compact=nodes.filter(n=>theatreOffset(stage,nav.nodes[n])[1]<=depth);
    if(compact.length>=14){stage={...stage,audienceDepth:depth};nodes=compact;}
   }
   const zones=site.zones??=(site.ranges?decodeZones(site.ranges,nav.nodes.length):routeZones(nav,stage));
   const supply=new Map();
   for(const o of people)if(o.canStep&&o.node!=null&&o.id!=='resident.cyclist'){
    const zone=zones[o.node];supply.set(zone,(supply.get(zone)||0)+1);
   }
   const moving=movers.filter(point=>inAudienceLane(stage,point)).length;
   const seats=[];
   for(const n of nodes){
    if(seats.every(i=>Math.hypot(nav.nodes[i][0]-nav.nodes[n][0],nav.nodes[i][1]-nav.nodes[n][1])>=.7))seats.push(n);
    if(seats.length===8)break;
   }
   if(seats.length<7||nodes.length<14||people.some(({point,canStep})=>{
    if(!canStep&&onHatch(stage,point))return true;
    const [x,y]=theatreOffset(stage,point);
    return !canStep&&Math.abs(x)<width/2+.22&&Math.abs(y)<.45&&Math.abs(point[2]-stage.center[2])<1.8;
   }))continue;
   const seatsByZone=new Map();
   for(const n of seats)seatsByZone.set(zones[n],(seatsByZone.get(zones[n])||0)+1);
   const capacity=[...seatsByZone].reduce((sum,[zone,count])=>sum+Math.min(count,supply.get(zone)||0),supply.get(-1)||0);
   const hatch=people.filter(o=>onHatch(stage,o.point)).length+movers.filter(p=>onHatch(stage,p)).length;
   const gardenBlocked=nav.activities.foxRoaming&&inAudienceLane(stage,GARDEN_RETREAT,.6+foxRadius)&&gardenRefuges(nav).every(n=>inAudienceLane(stage,nav.nodes[n],.6+foxRadius));
   const penalty=(gardenBlocked?100000:0)+(movers.length&&inAudienceLane(stage,movers.at(-1),.6+bikeRadius)?20000:0)+movers.filter(p=>onHatch(stage,p)).length*5000+hatch*100+moving*10+people.reduce((sum,o)=>{const d=screenGap(stage,o.point);return sum+(d<1.56?2+1.56-d:0);},0);
   const outside=Math.hypot(tree[0]-stage.center[0],tree[1]-stage.center[1])>3.6;
   choices.push({stage,nodes,seats,capacity,score:nodes.length,penalty,outside,right:-theatreOffset(stage,tree)[0]});
  }
  choices.sort((a,b)=>Math.min(7,b.capacity)-Math.min(7,a.capacity)||a.penalty-b.penalty||b.stage.width-a.stage.width||a.outside-b.outside||b.score-a.score||b.right-a.right);
  const walkers=new Set(people.filter(o=>o.canStep).map(o=>o.id));
  function gathering(o){
   for(let node=o;node;node=node.parent){
    const id=node.userData.entity_id||node.userData.owner_entity;
    if(id==='bicycle.street_bicycle'||id==='animal.garden_fox'||walkers.has(id)||id==='kite.plaza_kite'||node.userData.retiringStage||nav.retiringRoot===node)return true;
    if(node.name?.startsWith('runtime_resident.')&&[...walkers].some(id=>node.name.startsWith('runtime_'+id+'_')))return true;
   }
   return false;
  }
  function select(sight,garland,depart=false,requireRefuge=true){
   for(const {stage,nodes,seats,score,capacity} of choices){
    if(requireRefuge&&people.length&&capacity<7)continue;
    if(requireRefuge&&movers.length&&(inAudienceLane(stage,movers.at(-1),.6+bikeRadius)||
      nav.activities.foxRoaming&&inAudienceLane(stage,GARDEN_RETREAT,.92)&&gardenRefuges(nav).every(n=>inAudienceLane(stage,nav.nodes[n],.92))))continue;
    if((garland==null?stage.restClear:stage.swungClear)===false)continue;
    if(sight?!sight.screen(stage,false,depart?gathering:null):nav.theatreVisible&&!nav.theatreVisible(stage))continue;
    return {stage:{...stage,freeAudience:score,awaitClear:depart,...(garland!=null?{garland,swing:-1}:{})},nodes,seats,look:stage.center};
   }
   return null;
  }
  if(nav.auditSites){
   nav.auditSites({eligible:choices.length,clear:choices.filter(c=>c.capacity>=7&&(!view||view.screen(c.stage))).length});
  }
  const clear=select(view)??select(view,null,true);
  if(clear)return clear;
  if(choices.length&&nav.previewGarland){
   const shifted=nav.previewGarland(1,sight=>select(sight,1)??select(sight,1,true));
   if(shifted)return shifted;
  }
  const last=select(view,null,true,false)??nav.previewGarland?.(1,sight=>select(sight,1,true,false))??null;
  // why the plaza had no room, for the lead's survey (read by director.mjs when it falls back)
  if(!last)nav.theatreWhy={sites:sites.length,eligible:choices.length,cap7:choices.filter(c=>c.capacity>=7).length,
   lane:choices.filter(c=>movers.length&&inAudienceLane(c.stage,movers.at(-1),.6+bikeRadius)).length,
   seen:view?choices.filter(c=>view.screen(c.stage,false,null)).length:-1,people:people.length,fixedOnSite:people.filter(o=>!o.canStep).length,movers:movers.length,
   blockers:view&&globalThis.location?.search?.includes('theatrewhy')?(()=>{const n={};for(const c of choices.slice(0,8)){const hits=[];view.screen(c.stage,hits,null);for(const k of new Set(hits.map(h=>(h[2]||'?')+'|'+(h[3]||''))))n[k]=(n[k]||0)+1;}return Object.entries(n).sort((a,b)=>b[1]-a[1]).slice(0,14);})():undefined};
  return last;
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
 return before>=1.5?gap>=Math.min(1.55,before)-1e-8:true;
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

export function inAudienceLane(stage,p,r=.6){
 const [x,y]=theatreOffset(stage,p);
 return Math.abs(x)<=stage.width/2+.10+r&&y>=-.36-r&&y<=(stage.audienceDepth??4.5)+Math.max(0,r-.6);
}
export function onHatch(stage,p,margin=.35){
 const [x,y]=theatreOffset(stage,p);
 return Math.abs(x)<=stage.width/2+.10+margin&&Math.abs(y)<=.36+margin&&Math.abs(p[2]-stage.center[2])<1.6;
}
