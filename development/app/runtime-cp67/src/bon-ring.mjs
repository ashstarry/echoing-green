import {headGap} from './head-scale.mjs';
import {bowHolding} from './ensemble.mjs';
import {createPavingSupport} from './foot-support.mjs';
import {pathTo} from './navigation.mjs';
import {Vector3} from 'three';
import {LANTERN_STATIONS} from './lantern-scene.mjs';
const cache=new WeakMap(),tau=2*Math.PI;
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const nearest=(nav,p)=>nav.nodes.reduce((best,n,i)=>gap(n,p)<gap(nav.nodes[best],p)?i:best,0);
// VF4 classic staging: the lantern tree is the centre; the drum stands by the tree on the near (camera) side, a little
// toward the open east of the musician; dancers circle on the largest band the paving and furniture allow.
export const TREE_RING={radii:[3.3,3.2,3.1,3.0,2.9,2.8,2.6],band:.4,drumRadius:2.0,drumAngle:-.77};
function treeSite(nav,tree,paving){
 const probe=paving.heightAt(tree[0]+2.5,tree[1])??paving.heightAt(tree[0]-2.5,tree[1]);if(probe==null)return null;
 // Paving support has thin grout gaps; a sample in one counts if the tiles either side are at the ring's level.
 const center=[tree[0],tree[1],probe],ground=(x,y)=>{for(const[dx,dy]of[[0,0],[.05,0],[-.05,0],[0,.05],[0,-.05]]){const z=paving.heightAt(x+dx,y+dy);if(z!=null)return z;}return nav.theatreGround?.(x,y);};
 const at=(r,a)=>[center[0]+r*Math.cos(a),center[1]+r*Math.sin(a)];
 let drumAt=null;
 for(const turn of [0,.17,-.17,.35,-.35,.52,-.52]){const p=at(TREE_RING.drumRadius,TREE_RING.drumAngle+turn),z=ground(...p);
  if(z!=null&&Math.abs(z-probe)<.06&&nav.plazaDisc?.([...p,probe],.32)!==false){drumAt=[...p,probe];break;}}
 if(!drumAt)return null;
 for(const radius of TREE_RING.radii){
  if(nav.plazaRing&&!nav.plazaRing(center,radius-TREE_RING.band,radius+TREE_RING.band))continue;
  // The two lantern stands are set out at runtime: keep a hand's width between them and the outer dancers.
  if(LANTERN_STATIONS.some(st=>gap(st.stand,center)-radius-TREE_RING.band<.15))continue;
  let supported=true;
  for(const r of [radius-.45,radius,radius+.45])for(let i=0;i<48&&supported;i++){const p=at(r,i*tau/48),z=ground(...p);supported=z!=null&&Math.abs(z-probe)<.06;}
  if(!supported)continue;
  return {radius,center,drum:nearest(nav,drumAt),drumAt,tree:true,nodes:Array.from({length:12},(_,i)=>nearest(nav,at(radius,i*tau/12)))};
 }
 return null;
}
function* searchDiscs(nav,tree){
 if(cache.has(nav))return cache.get(nav);
 if(nav.bonSites)return nav.bonSites;
 const paving=createPavingSupport(nav.activities.paving);
 const candidates=nav.nodes.map((center,drum)=>({center,drum})).filter(c=>gap(c.center,tree)<6)
  .sort((a,b)=>gap(a.center,tree)-gap(b.center,tree));
 // The clear patch between the station and the plaza has its centre between grid nodes.
 // Keep a reachable drum approach and run the ordinary disc, height and margin tests.
 const sweetSpot=[2.36,-2.88],approach=nearest(nav,sweetSpot);
 candidates.push({center:[...sweetSpot,nav.nodes[approach][2]],drum:approach});
 const sites=[];
 const ringed=treeSite(nav,tree,paving);if(ringed)sites.push(ringed);
 for(const {center,drum} of candidates){
  yield;
  
  const at=(r,i,n)=>[center[0]+r*Math.cos(i*tau/n),center[1]+r*Math.sin(i*tau/n),center[2]];
  for(const radius of [1.9,1.8,1.7,1.6,1.5,1.4,1.3]){
  const physical=nav.plazaDisc?.(center,radius+.5);
  if(physical===false)continue;
  let supported=true;
  for(const r of [.45,.9,radius,radius+.5])for(let i=0;i<32&&supported;i++){
   const p=at(r,i,32),gx=Math.round((p[0]-nav.origin[0])/nav.step),gy=Math.round((p[1]-nav.origin[1])/nav.step);
   // The navigation mesh is eroded by field_radius. Its support discs can
   // cover the outer margin even where there is no pedestrian node.
   let covered=false;
   for(let x=-3;x<=3&&!covered;x++)for(let y=-3;y<=3&&!covered;y++){
    const n=nav.nodes[nav.grid[[gx+x,gy+y]]];covered=n&&gap(p,n)<nav.field_radius-.04;
   }
   const z=paving.heightAt(p[0],p[1])??nav.theatreGround?.(p[0],p[1]);
   supported=(covered||physical===true)&&z!=null&&Math.abs(z-center[2])<.12;
  }
  if(supported){
   sites.push({radius,center,drum,nodes:Array.from({length:12},(_,i)=>nearest(nav,at(radius,i,12)))});break;
  }
  }
 }
 cache.set(nav,sites);return sites;
}
export function bonRoute(nav,tree){
 const it=searchDiscs(nav,tree);let step;do{step=it.next();}while(!step.done);return step.value;
}
export async function prepareBon(nav,tree,idle){
 const it=searchDiscs(nav,tree);
 for(;;){
  const start=performance.now();
  do{if(it.next().done)return;}while(performance.now()-start<8);
  await idle();
 }
}
export function chooseRing(nav,tree,stop){
 const every=bonRoute(nav,tree),view=nav.liveView?.();
 if((nav.bonStaging??'tree')==='tree'){
  for(const site of every.filter(s=>s.tree)){
   let clear=0;
   for(let i=0;i<36;i++){const a=tau*i/36,p=new Vector3(site.center[0]+site.radius*Math.cos(a),site.center[2]+.55,-site.center[1]-site.radius*Math.sin(a));if(!view?.blocker(p))clear++;}
   if(clear>=24)return site;
  }
 }
 const all=every.filter(s=>!s.tree);
 // Keep the stop clear. For a bicycle still travelling, first try the
 // complete approach as well. Prefer a site the fox already watches from outside.
 const bicycle=nav.moverRadii?.['bicycle.street_bicycle']??.9;
 const fox=nav.moverRadii?.['animal.garden_fox']??.55;
 const parkedClear=stop?all.filter(s=>gap(s.center,stop.path.at(-1))>=s.radius+.75+bicycle):all;
 const beyondStop=parkedClear.length?parkedClear:stop?all.filter(s=>gap(s.center,stop.path.at(-1))>=s.radius+.75):all;
 const clearAnimals=beyondStop.filter(s=>!stop?.fox||gap(s.center,stop.fox)>=s.radius+.75+fox);
 const safe=clearAnimals.length?clearAnimals:beyondStop;
 const beyondRoute=stop?beyondStop.filter(s=>stop.path.every(p=>gap(s.center,p)>=s.radius+.75+bicycle)):safe;
 const available=beyondRoute.length?beyondRoute:safe;
 const sites=available.slice().sort((a,b)=>b.radius-a.radius);
 let best=null,maximum=-1;
 for(const site of sites){
  let clear=0;
  for(let i=0;i<36;i++){
   const a=tau*i/36,p=new Vector3(site.center[0]+site.radius*Math.cos(a),site.center[2]+1,-site.center[1]-site.radius*Math.sin(a));
   if(!view?.blocker(p))clear++;
   if(clear+35-i<=maximum)break;
  }
  const score=clear-(stop?.fox&&gap(site.center,stop.fox)<site.radius+.75?.5:0);
  if(best&&best.radius>site.radius)break;
  if(score>maximum){best=site;maximum=score;}
  if(score===36)break;
 }
 return best;
}
export function danceStep(s,nav,p){
 if(!p.drum||!p.dancers?.length)return;
 const actors=p.dancers.map(id=>s.actors.find(a=>a.id===id)),center=p.drum;
 p.stations??=Object.fromEntries(actors.map(a=>{
  const seat=s.cueSheet.cast.find(c=>c.id===a.id).slot;
  return [a.id,Math.atan2(seat.y-center[1],seat.x-center[0])];
 }));
 const count=actors.length;
 if(!p.phases){
  const ordered=actors.slice().sort((a,b)=>p.stations[a.id]-p.stations[b.id]);
  const offset=ordered.reduce((sum,a,i)=>sum+p.stations[a.id]-tau*i/count,0)/count;
  p.phases=Object.fromEntries(ordered.map((a,i)=>[a.id,offset+tau*i/count]));
  if(nav.headRadii){
   const arcs=ordered.map((a,i)=>2*Math.asin(Math.min(1,headGap(nav,a.id,ordered[(i+1)%count].id,0)/(2*(p.ring-.05)))));
   const slack=(tau-arcs.reduce((sum,v)=>sum+v,0))/count;
   if(slack>=0){let angle=offset;ordered.forEach((a,i)=>{p.phases[a.id]=angle;angle+=arcs[i]+slack;});}
  }
 }
 const age=s.time-p.start;
 // Predict each walker's entry angle on the moving formation once, so
 // late arrivals approach an empty slot instead of racing past a neighbor.
 p.gates??={};
 p.progress??={};
 for(const a of actors){
  if(bowHolding(s,a.id))continue;
  const phase=p.phases[a.id];
  const prior=p.progress[a.id];
  const delay=p.treeRing?6:3,moving=Math.max(0,age-delay)*.39/p.ring;
  const angle=phase+moving;
  const phaseStep=phase+age*3.2,radius=p.ring+.05*Math.sin(phaseStep);
  let x=center[0]+radius*Math.cos(angle),y=center[1]+radius*Math.sin(angle);
  const cue=s.cueSheet.cast.find(c=>c.id===a.id);
  if(!a.mobile||s.time<p.start+.45*(cue.startAt-p.start))continue;
  if(prior==null&&p.gates[a.id]==null){
   const walk=age+gap(a.p,[cue.slot.x,cue.slot.y])/2.2;
   p.gates[a.id]=phase+Math.max(0,walk-(p.treeRing?6:3))*.39/p.ring;
  }
  const gate=p.gates[a.id],entry=[center[0]+p.ring*Math.cos(gate),center[1]+p.ring*Math.sin(gate)];
  if(prior==null&&!p.entering?.[a.id]&&gap(a.p,entry)>.24){
   p.approach??={};const route=p.approach[a.id]??=pathTo(nav,a.node,nearest(nav,entry)).slice();
   while(route.length&&gap(a.p,nav.nodes[route[0]])<.065)route.shift();
   [x,y]=route.length?nav.nodes[route[0]]:entry;
  }else{
   p.entering??={};p.entering[a.id]=true;
   if(prior!=null||gap(a.p,[x,y])<=.06)p.progress[a.id]=angle;
  }
  const dx=x-a.p[0],dy=y-a.p[1],d=Math.hypot(dx,dy);
  const travel=Math.min(d,(prior==null||d>.16 ? 2.2 : Math.max(.42,Math.min(1.3,d*20)))/20);
  a.groupDrivenTick=s.tick;
  if(d){a.p[0]+=dx*travel/d;a.p[1]+=dy*travel/d;}
  const gx=Math.round((a.p[0]-nav.origin[0])/nav.step),gy=Math.round((a.p[1]-nav.origin[1])/nav.step);
  a.node=nav.grid[[gx,gy]]??a.node;
  a.p[2]=(nav.nodes[a.node]?.[2]??center[2])-.02*a.scale+.006;
  a.walked+=travel;a.speed=a.actualSpeed=travel*20;a.mode=travel?'walk':'idle';
  if(travel){const turn=Math.atan2(dy,dx)+Math.PI/2-a.yaw;a.yaw+=Math.max(-.15,Math.min(.15,Math.atan2(Math.sin(turn),Math.cos(turn))));}
  a.gaitWeight=Math.min(1,a.speed/.39);a.path=[];a.target=null;
 }
 const joined=Object.keys(p.progress).length;
 if(p.walkAt==null&&joined>=Math.min(8,actors.length))p.walkAt=s.time;
 if(p.allJoinedAt==null&&joined===actors.length){
  p.allJoinedAt=s.time;p.end=Math.max(p.end,s.time+Math.PI*p.ring/.39+2.5);
 }
}
export function ringStep(p,id,from,to){
 if(p?.kind!=='bon'||!p.drum||p.dancers.includes(id)||p.drummer===id)return true;
 return gap(to,p.drum)>=Math.min(p.ring+.75,gap(from,p.drum))-.00001;
}
