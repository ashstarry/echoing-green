import {shelterPlaces} from './rain-staging.mjs';
import {headGap} from './head-scale.mjs';
import {routeZones} from './theatre-routes.mjs';
import {nearby} from './nav-nearby.mjs';
import {theatreLayout,onHatch,screenGap,theatreOffset,audienceRows} from './paper-theatre.mjs';
import {actionSubjects} from './action-subjects.mjs';
import {stagingSheet} from './sheet-v2.mjs';
import {choosePiece,legacyPiece,makePiece,advancePiece,stageLayout,position} from './set-pieces.mjs';
import {requestSceneEvent} from './scene-events.mjs';
import {navigationGraph} from './navigation.mjs';
import {protectedNow} from './ensemble.mjs';
import {sceneSheet,townKinds} from './scene-sheet.mjs';
import {groupPlaces} from './group-layout.mjs';
import {LANTERN_STATIONS} from './lantern-scene.mjs';
import {SEA_OPEN} from './far-sea.mjs';
import {replyLines} from './show-palettes.mjs';
import {cycleApproach,moverBlocks,sampleClip} from './motion.mjs';

const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const vendors=['resident.vendor_bread','resident.vendor_flower','resident.vendor_lamp'];
const isChild=id=>id.includes('child')&&!id.endsWith('parent');
const spacing=.62, minPath=1.3, maxPath=7;
const stageDistances=new WeakMap();
function distancesFrom(nav,start){
 let table=stageDistances.get(nav);
 if(!table)stageDistances.set(nav,table=new Map());
 if(table.has(start))return table.get(start);
 const result=costs(nav,{node:start,p:nav.nodes[start]},null,false,Infinity);
 table.set(start,result);return result;
}
export async function warmDirector(nav,wait){
 // Static path lengths, unlike cast membership, survive changes in town occupancy.
 let start=performance.now();
 for(let n=0;n<nav.nodes.length;n++){
  distancesFrom(nav,n);
  if(performance.now()-start>=5){await wait();start=performance.now();}
 }
}
function costs(nav,actor,entry,prepared=false,limit=maxPath) {
 const graph=navigationGraph(nav), cost=new Float64Array(nav.nodes.length).fill(Infinity);
 const start=entry?.portal??actor.node;
 let last=actor.p,total=0;
 if(entry?.castEntryLength!=null){
  // Keep the authored assignment cost when a contact refit detours around a post.
  const first=entry.frames[0].root;total=entry.castEntryLength+Math.hypot(...first.slice(0,3).map((x,i)=>x-last[i]));
  last=entry.frames.at(-1).root;
 }else for(const frame of entry?.frames||[]) {const p=frame.root;total+=Math.hypot(...p.slice(0,3).map((x,i)=>x-last[i]));last=p;}
 cost[start]=total+gap(last,nav.nodes[start]);
 if(prepared){
  const offset=cost[start],dist=distancesFrom(nav,start);
  for(let n=0;n<dist.length;n++)cost[n]=dist[n]+offset<=limit?dist[n]+offset:Infinity;
  return cost;
 }
 // Label correcting shortest paths on the bounded, weighted navigation graph.
 const queue=[start];
 for(let i=0;i<queue.length;i++){
  const n=queue[i];
  for(let j=0;j<graph.edges[n].length;j++){
   const k=graph.edges[n][j],d=cost[n]+graph.lengths[n][j];
   if(d<=limit&&d<cost[k]-1e-9){cost[k]=d;queue.push(k);}
  }
 }
 return cost;
}
function formation(nav,s,e,focus,v,free) {
 const {kind}=e, market=['market','supper'].includes(kind);
 const catalog=Object.values(nav.activities.objectCatalog||{});
 const lights=catalog.filter(x=>x.kind==='light'&&x.position).map(x=>x.position);
 // Offer the three actual lanes before the promenade. Keep paths
 // reachable and preserve queues as people pass one another on the way.
 const queue=market?groupPlaces(nav,kind,s).filter(x=>x.index<5):[];
 const hints=queue.map(p=>({...p,queue:true}));
 const ring=(center,r,n,rotation)=>Array.from({length:n},(_,i)=>{
  const a=rotation+i*2*Math.PI/n;return [center[0]+r*Math.cos(a),center[1]+r*Math.sin(a)];
 });
 const plaza=nav.activities.objectCatalog?.['tree.lantern_tree']?.position||focus;
 let points=[];
 const eligible=new Set(free);
 function add(p,metadata={}){
  let nearest,minimum=2;
  nearby(nav,p,2,(n,point)=>{
   if(!eligible.has(n))return;
   const d=gap(point,p);
   if(d<minimum||d===minimum&&n<nearest){minimum=d;nearest=n;}
  });
  if(nearest!==undefined)hints.push({...metadata,node:nearest,p:nav.nodes[nearest]});
 }
 if(market){
  // Spread the stroll along the restaurant, garden and station frontages.
  for(const id of [...vendors,'resident.gardener','resident.station_attendant']){
   const p=nav.activities.spaces.residents[id].position;
   points.push(...ring(p,1.7+v*.38,10,v*.6),...ring(p,3.2,8,v*.34));
  }
  for(const trip of Object.values(nav.activities.eventTrips||{})){
   const p=nav.nodes[trip.portal];points.push(...ring(p,.9,6,v*.4));
  }
 }else if(kind==='festival'||kind==='reunion'){
  for(const r of [1.7,2.8,3.8]){
   const centers=ring(plaza,r,kind==='festival'?16:5,v*.48+r*.2);
   for(const p of centers)points.push(...(kind==='reunion'?ring(p,.52,3,v):[p]));
  }
 }else if(kind==='quiet') points=groupPlaces(nav,kind,s).map(x=>x.p);
 else if(kind==='lantern'){
  for(const lamp of [...lights,...LANTERN_STATIONS.map(l=>l.stand)])
   for(const p of [lamp,...ring(lamp,.85,4,0)])add(p,{look:lamp});
 }else if(kind==='rain'){
  for(const n of free)if(nav.activities.spaces.nodes[n]?.covered)hints.push({node:n,p:nav.nodes[n]});
  // Two neighboring free places for a shared look under an umbrella.
  for(const a of s.actors.filter(a=>a.mobile)){
   const partner=s.actors.filter(b=>b.mobile&&b!==a).sort((x,y)=>gap(x.p,a.p)-gap(y.p,a.p))[0];
   if(!partner)continue;
   const middle=a.p.map((v,i)=>(v+partner.p[i])/2);
   for(const p of ring(middle,.5,4,0))add(p,{look:middle});
  }
 }else{
  for(const n of free)if(!nav.activities.spaces.nodes[n]?.covered)hints.push({node:n,p:nav.nodes[n],adults:true});
  for(const p of ring(plaza,2.4,20,0))add(p);
 }
 for(const p of points)add(p);
 return hints.filter(h=>eligible.has(h.node));
}
export function selectSceneVariant(s,nav){
 let e=s.sceneEvent;const q=s.inputSession;
 if(s.time<q?.showStartsAt)return;
 if(q?.activeAt!=null&&q.phase!=='listening'&&!q.sceneSheet){
  const text=q.sourceText||s.intentRuntime.jobs.find(j=>q.requestIds.includes(j.requestId))?.sourceText||'';
  q.sceneSheet=sceneSheet({items:q.items,preserveOthers:q.scoped},{actors:s.actors,activities:nav.activities},text);
  if(q.staging){
   q.sceneSheet=stagingSheet(q.sceneSheet,q.staging,{actors:s.actors,activities:nav.activities});
   q.pieceKind=choosePiece({pieceKind:q.selectedPiece});
   if(!q.staging.precise.length&&q.staging.show&&q.staging.show!=='stillness'&&!q.staging.guard.othersUnchanged){
    q.mood=({tender:'lantern',joyful:'market',longing:'homecoming',playful:'greeting',calm:'quiet',wonder:'festival'})[q.staging.mood];
    if(q.staging.air==='leaves'&&!q.staging.guard.othersUnchanged){
     const patches=s.craftWorld.leaves,spot=q.sceneSheet.focus;
     const ground=nav.nodes.reduce((best,n)=>gap(n,[spot.x,spot.y])<gap(best,[spot.x,spot.y])?n:best);
     const prior=patches.findIndex(p=>p.sheetAir);
     const patch={id:q.id+'-air',sheetAir:true,center:ground.slice(0,3),started:s.time,amount:1,gather:0,collected:false};
     if(prior>=0)patches[prior]=patch;else if(patches.length<3)patches.push(patch);
    }
   }
   const small=q.staging.precise.length||['tea','paper_note','homecoming','train'].includes(q.staging.show);
   if(small){
    q.scoped=q.staging.guard.othersUnchanged;q.mood='watch';q.localAudience=true;
   }else if(q.staging.show&&q.staging.show!=='stillness'){
    const count={solo:1,pair:2,few:5}[q.sceneSheet.scale];
    const f=[q.sceneSheet.focus.x,q.sceneSheet.focus.y];
    if(count)q.available=q.available.filter(id=>position(s,id)).sort((a,b)=>Number(q.sceneSheet.leads.includes(b))-Number(q.sceneSheet.leads.includes(a))||gap(position(s,a),f)-gap(position(s,b),f)).slice(0,count);
   }
  }else{
  const rotation=s.wishMemory.setPieceRotation??={};
  const key=q.sceneSheet.kind,turn=rotation[key]||0;
  q.pieceKind=legacyPiece(q.sceneSheet,{fallback:q.fallback,text,rotation:turn,weather:q.weatherAtAcceptance||s.weather,mood:q.moodHint});
  if(!q.sceneSheet.guard.othersUnchanged)rotation[key]=turn+1;
  }
  if(q.pieceKind==='shadow'){
   const tree=nav.activities.objectCatalog['tree.lantern_tree'].position;
   const free=freeNodes(s,nav,e?.slots||{});
   const people=Object.keys(s.residents).map(id=>({
    id,node:s.actors.find(a=>a.id===id)?.node,point:position(s,id)||nav.activities.spaces.residents[id]?.position,
    canStep:id==='resident.cyclist'||s.actors.some(a=>a.id===id&&a.mobile&&!a.interactionLock)&&!protectedNow(s,id)&&!q.sceneSheet.leads.includes(id)
   })).filter(person=>person.point);
   nav.retiringRoot=nav.stageRoot?.(s.retiringPiece?.id);
   const movers=Object.entries(s.movers).filter(([id])=>['ride','creature_walk'].includes(nav.activities.clips[id].motion)).map(([,m])=>m.p);
   const cycle=s.movers['bicycle.street_bicycle'],ride=nav.activities.clips['bicycle.street_bicycle'];
   const cyclePath=[];
   if(cycle.tripState!=='parked'){
    const remaining=cycleApproach(cycle,ride).delta;
    for(let i=1;i<=12;i++)cyclePath.push(sampleClip(ride,(cycle.clock+remaining*i/12+ride.duration)%ride.duration).p);
   }
   if(cycle.tripState==='parked')cyclePath.push(cycle.p);
   q.theatre=theatreLayout(nav,free,tree,nav.stageCameraSide||[0,-1],people,[...movers,...cyclePath],cyclePath);
   if(q.theatre){delete q.scenery;q.mood='shadow';q.shadowFocus=q.theatre.look;}
   else{q.pieceKind=s.weather==='rain'?'bloom':'sky';q.theatreFallback=q.pieceKind;if(globalThis.location?.search?.includes('theatrewhy'))console.info('[theatre] none '+JSON.stringify(nav.theatreWhy||null));
    // the slip must not promise shadows when the plaza has no room for the theatre
    if(q.replyLine===replyLines.shadow_play)q.replyLine=replyLines[q.pieceKind==='bloom'?'umbrella_bloom':'sky_lanterns'];}
  }
  if(q.pieceKind==='sea'){delete q.scenery;q.mood='sea';}
  if(q.pieceKind&&!townKinds.has(q.expectedSceneKind)){
   q.expectedSceneKind='reunion';
   requestSceneEvent(s,{occasion:'reunion'},()=>{});e=s.sceneEvent;q.sceneId=e.next?.id||e.id;
  }
 }
}
const entryLanes=new WeakMap();
function freeNodes(s,nav,slots){
 const blocked=new Uint8Array(nav.nodes.length);
 function mark(p,r,predicate){
  nearby(nav,p,r,(n,node)=>{if(predicate(node))blocked[n]=1;});
 }
 for(const n of Object.values(slots))mark(nav.nodes[n],spacing,p=>gap(p,nav.nodes[n])<spacing);
 // On a lantern night nobody is placed where a station lamp is taken down, turned and hung back up (the carrier's
 // stand, and the reach of the lamp on its stick round it).
 if(s.sceneEvent?.kind==='lantern')for(const c of LANTERN_STATIONS){mark(c.stand,.8,p=>Math.abs(p[2]-c.hook[2])<1&&gap(p,c.stand)<.8);mark(c.anchor,.95,p=>Math.abs(p[2]-c.hook[2])<1&&gap(p,c.anchor)<.95);}
 for(const a of s.actors)if(!(s.inputSession?.pieceKind==='shadow'&&a.mobile&&!protectedNow(s,a.id)))mark(a.p,.51,p=>gap(p,a.p)<=.51);
 for(const [id,m] of Object.entries(s.movers)){
  const clip=nav.activities.clips[id];if(!['ride','creature_walk'].includes(clip.motion))continue;
  mark(m.p,nav.radius+(clip.motion==='ride'?1.4:(clip.dynamic_clearance||clip.radius||.5)+.03),p=>moverBlocks(p,m,clip,nav.radius));
 }
 if(!entryLanes.has(nav)){
  const lanes=new Set();for(const trip of Object.values(nav.activities.eventTrips||{}))for(const q of trip.entry)
   nearby(nav,q,.64,(n,p)=>{if(Math.abs(p[2]-q[2])<=1&&gap(p,q)<=.64)lanes.add(n);});
  entryLanes.set(nav,lanes);
 }
 // VF5b: the far sea's watchers may stand on the bridge pair's and the terrace guests' entry lanes at the plaza's east
 // edge (those guests are not called to the sea and stay where they are), unless one of them is out on a trip.
 const seaLanes=s.inputSession?.pieceKind==='sea'&&!Object.values(s.eventGuests||{}).some(g=>g?.active);
 if(!seaLanes)for(const n of entryLanes.get(nav))blocked[n]=1;
 if(['bon','shadow'].includes(s.inputSession?.pieceKind)){
  const bike=s.movers['bicycle.street_bicycle'],clip=nav.activities.clips['bicycle.street_bicycle'];
  const stop=clip.stops[(bike.stopIndex+(bike.tripState==='parked'?1:0))%clip.stops.length];
  const pose={...sampleClip(clip,stop.clock),footDown:1};
  mark(pose.p,2,p=>moverBlocks(p,pose,clip,.50));
 }
 const result=[];
 for(let n=0;n<blocked.length;n++)if(!blocked[n]&&(!nav.noStopping.has(n)||s.inputSession?.pieceKind==='shadow'&&s.sceneEvent?.kind!=='delivery'))result.push(n);
 return result;
}
function directLocalAudience(s,nav,q){
 if(!q?.localAudience||q.scoped||s.time-q.activeAt>3.6)return;
 const subjects=actionSubjects(s);
 const anchor=subjects[0]||q.sceneSheet.focus.entityId;
 const focus=position(s,anchor)||nav.activities.objectCatalog[anchor]?.position||nav.activities.spaces.residents[anchor]?.position;
 if(!focus)return;
 q.watchFocus=focus.slice(0,2);
 if(q.watchCast)return;
 const workers=new Set([...subjects,...q.items.filter(i=>i.kind==='resident').map(i=>i.target)]);
 const point=id=>position(s,id)||nav.activities.spaces.residents[id]?.position;
 q.watchCast=q.available.filter(id=>!workers.has(id)&&id!==anchor&&point(id))
  .sort((a,b)=>gap(point(a),focus)-gap(point(b),focus)).slice(0,3);
 q.available=q.watchCast;
}
export function directScene(s,nav){
 advancePiece(s,nav);if(s.retiringPiece&&s.time>=s.retiringPiece.end)delete s.retiringPiece;
 const e=s.sceneEvent,q=s.inputSession;
 directLocalAudience(s,nav,q);
 if(!e?.wish||!q?.sceneSheet||!townKinds.has(e.kind)||!['active','gather'].includes(e.phase)||e.directed||q.expectedSceneKind!==e.kind)return;
 const sheet=q.sceneSheet;
 if(sheet.guard.othersUnchanged){e.slotsAssigned=true;return;}
 const memory=s.wishMemory.formations??={};
 const variant=memory[e.kind]??0;memory[e.kind]=(variant+1)%3;
 const focus=[sheet.focus.x,sheet.focus.y],free=freeNodes(s,nav,e.slots);
 let piece=q.pieceKind;
 const tree=nav.activities.objectCatalog?.['tree.lantern_tree']?.position||focus;
 let stop;
 if(piece==='bon'){
  const bike=s.movers['bicycle.street_bicycle'],clip=nav.activities.clips['bicycle.street_bicycle'];
  const remaining=cycleApproach(bike,clip).delta;
  stop=Array.from({length:12},(_,i)=>sampleClip(clip,(bike.clock+remaining*i/11+clip.duration)%clip.duration).p);
  stop={path:stop,fox:s.movers['animal.garden_fox']?.p};
 }
 const side=nav.stageCameraSide||[0,-1];
 let layout=piece==='shadow'?q.theatre:piece?stageLayout(piece,nav,free,tree,side,stop):null;
 if(piece==='bon'&&layout.drum==null){
  piece=q.pieceKind='sky';layout=stageLayout(piece,nav,free,tree,side);
 }
 const pool=[];
 for(const a of s.actors){
  const g=s.eventGuests?.[a.id], trip=nav.activities.eventTrips?.[a.id];
  if(protectedNow(s,a.id)||e.protectedIds.includes(a.id)||sheet.leads.includes(a.id)||a.interactionLock||s.residentActions[a.id]?.requested||s.localWalkers?.[a.id]?.clip)continue;
  if(!a.mobile&&(!trip||g.phase!=='home'||s.passengers?.[a.id]&&s.passengers[a.id].phase!=='waiting'))continue;
  if(!a.mobile&&trip.waitForBicycleBay){const bike=s.movers['bicycle.street_bicycle'];if(bike.tripState!=='parked'||bike.stopIndex!==0)continue;}
  if(!a.mobile&&trip.departAfter){
   const other=s.eventGuests[trip.departAfter];
   if(!['ground_out','hold'].includes(other?.phase)&&!(other?.phase==='entry_out'&&other.entryClock>=trip.departAfterAt))continue;
  }
  const entry=a.mobile?null:{...trip,frames:trip.outFramePaths?.[s.localWalkers?.[a.id]?.anchor]||trip.outFrames};
  // The short plaza play draws its audience from neighbors already on
  // the walking floor. Seated guests keep their independent entry/return trips.
  if(['shadow','sea'].includes(piece)&&entry)continue;
  pool.push({a,cost:costs(nav,a,entry,!!piece||e.kind==='market',['shadow','bon','sea'].includes(piece)?Infinity:maxPath)});
 }
 if(piece==='bon'&&pool.filter(({cost})=>layout.nodes.some(n=>Number.isFinite(cost[n]))).length<9){
  piece=q.pieceKind='sky';layout=stageLayout(piece,nav,free,tree,side);
 }
 const seatedHere=new Map();
 if(piece==='shadow'){
  for(const {a} of pool){
   const [x,y]=theatreOffset(layout.stage,a.p);
   if(a.mobile&&Math.abs(x)<=2.6&&y>=1.0&&y<=5){
    nearby(nav,a.p,.51,(n,point)=>{
     if(nav.noStopping.has(n)||gap(point,a.p)>.51||s.actors.some(b=>a!==b&&gap(point,b.p)<.60))return;
     const [nx,ny]=theatreOffset(layout.stage,point);
     if(Math.abs(nx)<=3.5&&ny>=2.20&&ny<=(layout.stage.audienceDepth??4.5)&&!Object.values(e.slots).includes(n)&&
        !entryLanes.get(nav).has(n)&&
        Object.entries(s.movers).every(([id,m])=>!['ride','creature_walk'].includes(nav.activities.clips[id].motion)||!moverBlocks(point,m,nav.activities.clips[id],nav.radius)))seatedHere.set(n,a.id);
    });

   }
  }
  const reachable=[...new Set([...layout.nodes,...seatedHere.keys()])].filter(n=>pool.some(({cost})=>Number.isFinite(cost[n])));
  const arcs=audienceRows(nav,layout.stage,reachable);
  // Keep alternatives on each arc for cases where a sampled seat is
  // occupied or two neighbors approach the same end of the row.
  const frontDepth=arcs.front.length?Math.max(...arcs.front.map(n=>theatreOffset(layout.stage,nav.nodes[n])[1])):1.5;
  layout.front=reachable.filter(n=>theatreOffset(layout.stage,nav.nodes[n])[1]<=frontDepth+.12);
  layout.nodes=reachable;
 }
 const hints=layout&&piece!=='bloom'?layout.nodes.map(node=>({node,p:nav.nodes[node],look:layout.look||tree,adults:piece==='shadow'&&!layout.front.includes(node)})):formation(nav,s,e,focus,variant,free);
 const slotOwners=new Map();
 const used=[],taken=new Map(),valid=d=>d>=(['shadow','bon'].includes(piece)?0:piece==='sky'?.48:minPath)&&d<=(['shadow','bon'].includes(piece)?Infinity:piece==='sea'?11:maxPath)&&Number.isFinite(d);
 function select(candidates){
  const options=candidates.filter(o=>!taken.has(o.actor.a.id));
  options.sort((a,b)=>a.cost-b.cost||a.actor.a.id.localeCompare(b.actor.a.id)||a.h.node-b.h.node);
  for(const o of options)if(!taken.has(o.actor.a.id)&&used.every(h=>gap(h.p,o.h.p)>=headGap(nav,slotOwners.get(h),o.actor.a.id,piece==='sky'?.9:piece==='bon'&&!o.h.clearance?.42:spacing))){
   slotOwners.set(o.h,o.actor.a.id);used.push(o.h);taken.set(o.actor.a.id,o);
  }
 }
 if(piece==='bloom'&&(!q.staging||sheet.scale==='town')){
  select(shelterPlaces(pool,layout.nodes,nav,tree,variant));
 }
 if(piece==='bon'&&layout.drum!=null){
  const drum=layout.drumAt||layout.center;
  const stools=nav.nodes.flatMap((p,n)=>gap(p,drum)>=.48&&gap(p,drum)<=.63&&(!layout.tree||gap(p,layout.center)>=1.55&&gap(p,layout.center)<=layout.radius-.6)?[n]:[]);
  const adults=pool.filter(({a})=>a.mobile&&!isChild(a.id)).sort((a,b)=>gap(a.a.p,drum)-gap(b.a.p,drum));
  for(const actor of adults){
   const node=stools.filter(n=>actor.cost[n]<=maxPath).sort((a,b)=>actor.cost[a]-actor.cost[b])[0];
   if(node==null)continue;
   const h={p:nav.nodes[node],node,look:drum,drummer:true};slotOwners.set(h,actor.a.id);used.push(h);taken.set(actor.a.id,{actor,h,cost:actor.cost[node]});layout.drummer=actor.a.id;break;
  }
 }
 const options=[];
 const zones=piece==='shadow'?(nav.stageZones?.get(layout.stage.center)??routeZones(nav,layout.stage)):null;
 for(const actor of pool)for(const h of hints)if((!zones||zones[actor.a.node]<0||zones[actor.a.node]===zones[h.node])&&(!seatedHere.has(h.node)||seatedHere.get(h.node)===actor.a.id)&&!(h.adults&&isChild(actor.a.id))&&valid(actor.cost[h.node]))options.push({actor,h,cost:actor.cost[h.node]});
 if(piece==='shadow'){
  // Make room before raising the frame. A neighbor behind the hatch can
  // step back on their own side instead of trying to cross the screen.
  const stage=layout.stage;
  // A neighbor clearing the hatch can take an actual seat instead of
  // consuming one of the few free walkers as an offstage extra.
  const kiteSeats=options.filter(o=>o.actor.a.id==='resident.kite_child'&&!o.h.adults)
   .sort((a,b)=>Math.abs(theatreOffset(stage,b.h.p)[0])-Math.abs(theatreOffset(stage,a.h.p)[0]));
  if(kiteSeats.length)select(kiteSeats.filter(o=>layout.seats?.includes(o.h.node)).slice(0,1));
  const reserved=options.filter(o=>layout.seats?.includes(o.h.node));
  select(reserved.filter(o=>isChild(o.actor.a.id)));
  select(reserved);
  const leaving=pool.filter(({a})=>a.mobile&&screenGap(stage,a.p)<1.55)
   .sort((a,b)=>screenGap(stage,a.a.p)-screenGap(stage,b.a.p));
  for(const actor of leaving){
   if(taken.has(actor.a.id))continue;
   const sameSide=options.filter(o=>o.actor===actor);
   select(sameSide);
   if(taken.has(actor.a.id))continue;
   const origin=actor.a.p,side=theatreOffset(stage,origin)[1];
   const nearby=free.filter(n=>{
    const point=nav.nodes[n],depth=theatreOffset(stage,point)[1];
    return screenGap(stage,point)>=1.62&&actor.cost[n]<=5;
   });
   // Prefer a short clear lane. Keep reserved stopping points out of
   // the corridor another neighbor is about to walk through.
   const clearance=(p,a,b)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));
    return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);
   };
   const order=nearby.map(node=>{
    const p=nav.nodes[node];
    const conflicts=[...taken.values()].filter(other=>clearance(p,other.actor.a.p,other.h.p)<.65||clearance(other.h.p,origin,p)<.65).length;
    const crowded=s.actors.filter(b=>b!==actor.a&&clearance(b.p,origin,p)<.55).length;
    return {node,score:actor.cost[node]+(theatreOffset(stage,p)[1]*side<0?.45:0)+conflicts*4+crowded*2};
   }).sort((a,b)=>a.score-b.score);
   for(const {node} of order){
    select([{actor,cost:actor.cost[node],h:{node,p:nav.nodes[node],look:stage.center,clearance:true}}]);
    if(taken.has(actor.a.id))break;
   }
  }
 }
 if(piece==='shadow'){
  const kite=options.filter(o=>o.actor.a.id==='resident.kite_child'&&!o.h.adults)
   .sort((a,b)=>Math.abs(theatreOffset(layout.stage,b.h.p)[0])-Math.abs(theatreOffset(layout.stage,a.h.p)[0]));
  if(kite.length)select(kite.slice(0,1));
  select(options.filter(o=>isChild(o.actor.a.id)));
  if(!used.some(h=>layout.front.includes(h.node))){
   const first=options.filter(o=>!o.h.adults&&!taken.has(o.actor.a.id)&&used.every(h=>gap(h.p,o.h.p)>=spacing)).sort((a,b)=>a.cost-b.cost)[0];
   if(first)select([first]);
  }
  // First fill the rear arc with adults. Remaining adults may fill front gaps.
  select(options.filter(o=>o.h.adults));
 }
 if(piece==='bon')select(options.filter(o=>o.actor.a.mobile));
 select(options.filter(o=>o.h.queue));select(options.filter(o=>!o.h.queue));
 if(piece==='bon'){
  for(const actor of pool){
   if(taken.has(actor.a.id)||!actor.a.mobile||!layout.center||gap(actor.a.p,layout.center)>layout.radius+.9)continue;
   const opts=free.filter(n=>gap(nav.nodes[n],layout.center)>layout.radius+.84&&actor.cost[n]<=maxPath)
    .map(node=>({actor,cost:actor.cost[node],h:{node,p:nav.nodes[node],look:tree,clearance:true}}));
   select(opts);
  }
 }
 const local=[];
 for(const actor of pool.filter(x=>!taken.has(x.a.id)))for(const n of (['sky','bon','shadow','sea'].includes(piece)?[]:free)){
  const p=nav.nodes[n],a=actor.a,cost=actor.cost[n];
  const towardFocus=(p[0]-a.p[0])*(focus[0]-a.p[0])+(p[1]-a.p[1])*(focus[1]-a.p[1])>=0;
  const rainSpace=nav.activities.spaces.nodes[n];
  const rainAlternative=nav.headRadii&&piece==='bloom'&&(rainSpace?.covered||rainSpace?.umbrellaClear);
  if(valid(cost)&&(cost<=2.5&&towardFocus||rainAlternative&&cost<=maxPath))local.push({actor,h:{p,node:n,local:true},cost});
 }
 if(!['sky','bon','shadow','sea'].includes(piece))select(local);
 const assignments=[...taken.values()];
 // VF5: three to five neighbours walk out to the east paving for the far sea, the nearest first.
 if(piece==='sea'){assignments.sort((a,b)=>a.cost-b.cost||a.actor.a.id.localeCompare(b.actor.a.id));for(const extra of assignments.splice(5))taken.delete(extra.actor.a.id);}
 if(q.staging&&!['shadow','bon'].includes(piece)){
  const limit={solo:1,pair:2,few:5}[sheet.scale];
  if(limit){assignments.sort((a,b)=>gap(a.actor.a.p,focus)-gap(b.actor.a.p,focus));for(const extra of assignments.splice(limit))taken.delete(extra.actor.a.id);}
 }
 let changed=true;
 while(changed){changed=false;for(const [i,x] of assignments.entries())for(const y of assignments.slice(i+1)){
  if(x.h.canopy||y.h.canopy)continue;
  if(piece==='shadow'&&[x,y].some(o=>o.actor.a.id==='resident.kite_child')||seatedHere.has(x.h.node)||seatedHere.has(y.h.node)||x.h.clearance||y.h.clearance||x.h.drummer||y.h.drummer||x.h.local||y.h.local||x.h.adults&&isChild(y.actor.a.id)||y.h.adults&&isChild(x.actor.a.id))continue;
  if(nav.headRadii&&assignments.some(z=>z!==x&&z!==y&&(
   gap(y.h.p,z.h.p)<headGap(nav,x.actor.a.id,z.actor.a.id,0)||
   gap(x.h.p,z.h.p)<headGap(nav,y.actor.a.id,z.actor.a.id,0))))continue;
  const dx=x.actor.cost[y.h.node],dy=y.actor.cost[x.h.node];
  const side=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
  const A=x.actor.a.p,B=y.actor.a.p,P=x.h.p,Q=y.h.p;
  const crossed=side(A,P,B)*side(A,P,Q)<0&&side(B,Q,A)*side(B,Q,P)<0;
  if(valid(dx)&&valid(dy)&&(dx+dy<x.cost+y.cost-1e-8||crossed&&Math.abs(dx+dy-x.cost-y.cost)<1e-8&&gap(A,Q)+gap(B,P)<gap(A,P)+gap(B,Q)-1e-8)){[x.h,y.h]=[y.h,x.h];x.cost=dx;y.cost=dy;changed=true;}
 }}
 assignments.sort((x,y)=>Number(!!y.h.clearance)-Number(!!x.h.clearance)||gap(x.actor.a.p,focus)-gap(y.actor.a.p,focus));
 e.queue??={};e.directed=true;e.openRideLane=true;e.slotsAssigned=true;
 const departures=assignments.filter(x=>!x.actor.a.mobile||gap(x.actor.a.p,x.h.p)>.035);
 const cast=assignments.map(({actor:{a},h,cost},i)=>{
  e.slots[a.id]=h.node;
  if(h.queue)e.queue[a.id]={lane:h.lane,index:h.index,vendor:vendors[h.lane]};
  const rank=Math.max(0,departures.findIndex(x=>x.actor.a===a));
  const startAt=piece==='shadow'&&onHatch(layout.stage,a.p)?q.activeAt:q.activeAt+rank*(piece?1.65:1.05)/Math.max(1,departures.length-1);
  const carrying=[s.craftWorld,s.neighborhoodWorld].some(w=>w.props.some(p=>p.location==='hand'&&p.owner===a.id&&['tray','steamer'].includes(p.type)));
  let speed=Math.min(1.35,Math.max(1,cost/6.5))+(isChild(a.id)?.1:0);
  speed=Math.min(1.45,speed*(sheet.energy==='hush'?.75:sheet.energy==='festive'?1.1:1));
  if(piece==='bloom')speed=Math.min(1.45,speed*1.09);
  if(carrying||a.id==='resident.elder')speed=e.kind==='quiet'?.68:1;
  const look=h.look||focus;
  const front=piece==='shadow'&&layout.front.includes(h.node);
  const arcSeat=piece==='shadow'&&(layout.nodes.includes(h.node)||h.clearance&&(()=>{
   const [x,y]=theatreOffset(layout.stage,h.p);return Math.abs(x)<=3.5&&y>=2.20&&y<=2.35;
  })());
  return {id:a.id,...(arcSeat?{row:front||h.clearance?'front':'back'}:{}),look:{x:look[0],y:look[1]},...(h.canopy?{canopy:true}:{}),role:h.clearance&&!arcSeat?'clearance':'chorus',slot:{x:h.p[0],y:h.p[1]},node:h.node,pathLength:cost,startAt,speed,
   facing:Math.atan2(look[1]-h.p[1],look[0]-h.p[0])+Math.PI/2};
 });
 const signature=[e.kind,variant,...cast.slice(0,6).map(c=>c.id).sort()].join('/');
 const beats=[{t:0,type:'curtain'},...cast.flatMap(c=>[{t:c.startAt-q.activeAt,type:'move',id:c.id},{t:c.startAt-q.activeAt+c.pathLength/c.speed,type:'arrive',id:c.id}]),{t:6.5,type:'peak'},{t:8,type:'release'}].sort((a,b)=>a.t-b.t);
 for(const id of Object.keys(s.residents))if(!taken.has(id))cast.push({id,role:sheet.leads.includes(id)||s.actors.find(a=>a.id===id)?.interactionLock?'lead':'onlooker',slot:null,startAt:q.activeAt,speed:0,facing:null});
 s.cueSheet={id:e.id,kind:e.kind,signature,startedAt:q.activeAt,scene:sheet,cast,beats,pool:pool.length};
 if(piece){s.setPiece=makePiece(s,nav,piece,sheet,cast,layout);const p=s.setPiece;
  if(q.theatreFallback&&!p.slots.length&&['sky','bloom'].includes(piece)){
   q.theatreFallback='wave';q.waveAt=s.time;q.mood='greeting';delete s.setPiece;s.planRevision++;return;
  }
  if(piece==='shadow'){
   const depths=cast.filter(c=>c.row).map(c=>theatreOffset(p.theatre,[c.slot.x,c.slot.y])[1]);
   if(depths.length)p.theatre.audienceDepth=Math.max(...depths);
  }
  if(piece==='bloom'){
   const used=new Set(),holders=new Set(p.slots.map(h=>h.id));
   for(const c of cast.filter(c=>c.slot&&!holders.has(c.id))){
    const near=p.slots.filter(h=>!used.has(h.id)).map(h=>({h,n:e.slots[h.id]})).filter(x=>x.n!=null).sort((a,b)=>gap(nav.nodes[c.node],nav.nodes[a.n])-gap(nav.nodes[c.node],nav.nodes[b.n]));

    for(const {h,n} of near){
     const actor=pool.find(x=>x.a.id===c.id),neighbor=layout.nodes.filter(k=>{const d=gap(nav.nodes[k],nav.nodes[n]);return d>=spacing&&d<=.75&&gap(nav.nodes[k],nav.nodes[c.node])<=.82&&actor.cost[k]<=c.pathLength+.25&&valid(actor.cost[k])&&cast.every(b=>b===c||!b.slot||gap(nav.nodes[b.node],nav.nodes[k])>=headGap(nav,b.id,c.id,spacing));}).sort((a,b)=>gap(nav.nodes[a],nav.nodes[c.node])-gap(nav.nodes[b],nav.nodes[c.node])||actor.cost[a]-actor.cost[b])[0];
     if(neighbor==null)continue;
     e.slots[c.id]=c.node=neighbor;c.slot={x:nav.nodes[neighbor][0],y:nav.nodes[neighbor][1]};c.pathLength=actor.cost[neighbor];c.look={x:nav.nodes[n][0],y:nav.nodes[n][1]};c.facing=Math.atan2(c.look.y-c.slot.y,c.look.x-c.slot.x)+Math.PI/2;h.partner=c.id;used.add(h.id);break;
    }
   }
  }
  const stages=p.slots.map(h=>({t:h.at,id:h.id,type:piece==='sky'?'release_lantern':'open_canopy'}));
  if(piece==='bon')stages.push({t:.45,type:'hatch'},{t:3,type:'dance'});
  if(piece==='sea'){
   const variant=p.sea.variant;
   stages.push({t:SEA_OPEN.pan[0],type:'glide'},{t:SEA_OPEN.wing[0],type:'open_wing'},{t:SEA_OPEN.screen[0],type:'raise_screen'},{t:SEA_OPEN.unfold[0],type:'unfold_screen'});
   if(variant&&variant!=='gull')stages.push({t:SEA_OPEN.strips[0],type:'raise_'+variant});
   else stages.push({t:SEA_OPEN.strips[0],type:'tide'},{t:SEA_OPEN.lamp[0],type:'lighthouse'},{t:SEA_OPEN.fish[0],type:p.sea.whale?'whale':'fish'});
  }
  for(const beat of beats)if(beat.type==='arrive'){const c=cast.find(entry=>entry.id===beat.id);beat.t=c.startAt-q.activeAt+c.pathLength/c.speed;}
  beats.push(...stages,{t:p.end-p.start,type:'retire'});beats.sort((a,b)=>a.t-b.t);
  s.cueSheet.setPiece=structuredClone(p);}
 s.planRevision++;
}
