import {choosePiece,makePiece,advancePiece,stageLayout} from './set-pieces.mjs';
import {requestSceneEvent} from './scene-events.mjs';
import {navigationGraph} from './navigation.mjs';
import {stableUnit} from './cadence.mjs';
import {protectedNow} from './ensemble.mjs';
import {sceneSheet,townKinds} from './scene-sheet.mjs';
import {groupPlaces} from './group-layout.mjs';
import {LANTERN_STATIONS} from './lantern-scene.mjs';
import {moverBlocks} from './motion.mjs';

const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const vendors=['resident.vendor_bread','resident.vendor_flower','resident.vendor_lamp'];
const isChild=id=>id.includes('child')&&!id.endsWith('parent');
const spacing=.62, minPath=1.3, maxPath=7;
function costs(nav,actor,entry) {
 const graph=navigationGraph(nav), cost=new Float64Array(nav.nodes.length).fill(Infinity);
 const start=entry?.portal??actor.node;
 let last=actor.p,total=0;
 for(const frame of entry?.frames||[]) {const p=frame.root;total+=Math.hypot(...p.slice(0,3).map((x,i)=>x-last[i]));last=p;}
 cost[start]=total+gap(last,nav.nodes[start]);
 // Label correcting shortest paths on the bounded, weighted navigation graph.
 const queue=[start];
 for(let i=0;i<queue.length;i++){
  const n=queue[i];
  for(const k of graph.edges[n]){
   const d=cost[n]+gap(nav.nodes[n],nav.nodes[k]);
   if(d<=maxPath&&d<cost[k]-1e-9){cost[k]=d;queue.push(k);}
  }
 }
 return cost;
}
function formation(nav,s,e,focus,v,free) {
 const {kind}=e, market=['market','supper'].includes(kind);
 const catalog=Object.values(nav.activities.objectCatalog||{});
 const lights=catalog.filter(x=>x.kind==='light'&&x.position).map(x=>x.position);
 const queue=market?groupPlaces(nav,kind,s).filter(x=>x.index<2):[];
 const hints=queue.map(p=>({...p,queue:true}));
 const ring=(center,r,n,rotation)=>Array.from({length:n},(_,i)=>{
  const a=rotation+i*2*Math.PI/n;return [center[0]+r*Math.cos(a),center[1]+r*Math.sin(a)];
 });
 const plaza=nav.activities.objectCatalog?.['tree.lantern_tree']?.position||focus;
 let points=[];
 const nearest=(p,nodes)=>nodes.reduce((a,b)=>gap(nav.nodes[a],p)<=gap(nav.nodes[b],p)?a:b,nodes[0]);
 function add(p,metadata={}){
  const n=nearest(p,free);
  if(n!==undefined&&gap(nav.nodes[n],p)<2)hints.push({...metadata,node:n,p:nav.nodes[n]});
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
 return hints.filter(h=>free.includes(h.node));
}
export function selectSceneVariant(s,nav){
 let e=s.sceneEvent;const q=s.inputSession;
 if(q?.activeAt!=null&&q.phase!=='listening'&&!q.sceneSheet){
  const text=q.sourceText||s.intentRuntime.jobs.find(j=>q.requestIds.includes(j.requestId))?.sourceText||'';
  q.sceneSheet=sceneSheet({items:q.items,preserveOthers:q.scoped},{actors:s.actors,activities:nav.activities},text);
  const rotation=s.wishMemory.setPieceRotation??={};
  const key=q.sceneSheet.kind,turn=rotation[key]||0;
  q.pieceKind=choosePiece(q.sceneSheet,{fallback:q.fallback,text,rotation:turn,weather:q.weatherAtAcceptance||s.weather,mood:q.moodHint});
  if(!q.sceneSheet.guard.othersUnchanged)rotation[key]=turn+1;
  if(q.pieceKind==='shadow'){delete q.scenery;q.mood='shadow';q.shadowFocus=nav.activities.objectCatalog['curtain.restaurant_upper_noren']?.position;}
  if(q.pieceKind&&!townKinds.has(q.expectedSceneKind)){
   q.expectedSceneKind='reunion';
   requestSceneEvent(s,{occasion:'reunion'},()=>{});e=s.sceneEvent;q.sceneId=e.next?.id||e.id;
  }
 }
}
export function directScene(s,nav){
 advancePiece(s,nav);if(s.retiringPiece&&s.time>=s.retiringPiece.end)delete s.retiringPiece;
 const e=s.sceneEvent,q=s.inputSession;
 if(!e?.wish||!q||!townKinds.has(e.kind)||!['active','gather'].includes(e.phase)||e.directed||q.expectedSceneKind!==e.kind)return;
 const sheet=q.sceneSheet;
 if(sheet.guard.othersUnchanged){e.slotsAssigned=true;return;}
 const memory=s.wishMemory.formations??={};
 const variant=memory[e.kind]??0;memory[e.kind]=(variant+1)%3;
 const focus=[sheet.focus.x,sheet.focus.y], reserved=new Set(Object.values(e.slots));
 const free=nav.nodes.flatMap((p,n)=>!nav.noStopping.has(n)&&!reserved.has(n)&&
  [...reserved].every(k=>gap(p,nav.nodes[k])>=spacing)&&s.actors.every(a=>gap(p,a.p)>.51)&&
  Object.entries(s.movers).every(([id,m])=>!['ride','creature_walk'].includes(nav.activities.clips[id].motion)||!moverBlocks(p,m,nav.activities.clips[id],nav.radius))&&
  Object.values(nav.activities.eventTrips||{}).every(c=>c.entry.every(q=>Math.abs(q[2]-p[2])>1||gap(p,q)>.64))?[n]:[]);
 const piece=q.pieceKind,tree=nav.activities.objectCatalog?.['tree.lantern_tree']?.position||focus;
 const screen=nav.activities.objectCatalog?.['curtain.restaurant_upper_noren']?.position||focus;
 const layout=piece?stageLayout(piece,nav,free,tree,screen,nav.stageCameraSide||[0,-1]):null;
 const hints=layout&&piece!=='bloom'?layout.nodes.map(node=>({node,p:nav.nodes[node],look:layout.look||tree})):formation(nav,s,e,focus,variant,free);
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
  pool.push({a,cost:costs(nav,a,entry)});
 }
 const used=[],taken=new Map(),valid=d=>d>=(piece==='sky'?.48:minPath)&&d<=maxPath;
 function select(options){
  options.sort((a,b)=>a.cost-b.cost||a.actor.a.id.localeCompare(b.actor.a.id)||a.h.node-b.h.node);
  for(const o of options)if(!taken.has(o.actor.a.id)&&used.every(h=>gap(h.p,o.h.p)>=(piece==='sky'?.9:spacing))){
   used.push(o.h);taken.set(o.actor.a.id,o);
  }
 }
 if(piece==='bon'&&layout.drum!=null){
  const drum=nav.nodes[layout.drum];
  const stools=free.filter(n=>{const d=gap(nav.nodes[n],drum);return d>=.48&&d<=.62;});
  const adults=pool.filter(({a})=>a.mobile&&!isChild(a.id)).sort((a,b)=>gap(a.a.p,drum)-gap(b.a.p,drum));
  for(const actor of adults){
   const node=stools.filter(n=>Number.isFinite(actor.cost[n])&&actor.cost[n]<=maxPath).sort((a,b)=>actor.cost[a]-actor.cost[b])[0];
   if(node==null)continue;
   const h={p:nav.nodes[node],node,look:drum,drummer:true};used.push(h);taken.set(actor.a.id,{actor,h,cost:actor.cost[node]});layout.drummer=actor.a.id;break;
  }
 }
 const options=[];
 for(const actor of pool)for(const h of hints)if(!(h.adults&&isChild(actor.a.id))&&valid(actor.cost[h.node])&&(piece!=='bon'||actor.a.mobile&&actor.cost[h.node]<=3.6))options.push({actor,h,cost:actor.cost[h.node]});
 select(options.filter(o=>o.h.queue));select(options.filter(o=>!o.h.queue));
 const local=[];
 for(const actor of pool.filter(x=>!taken.has(x.a.id)))for(const n of free){
  const p=nav.nodes[n],a=actor.a,cost=actor.cost[n];
  if(valid(cost)&&cost<=2.5&&(p[0]-a.p[0])*(focus[0]-a.p[0])+(p[1]-a.p[1])*(focus[1]-a.p[1])>=0)local.push({actor,h:{p,node:n,local:true},cost});
 }
 if(!['sky','bon','shadow'].includes(piece))select(local);
 const assignments=[...taken.values()];
 let changed=true;
 while(changed){changed=false;for(const [i,x] of assignments.entries())for(const y of assignments.slice(i+1)){
  if(x.h.drummer||y.h.drummer||x.h.local||y.h.local||x.h.adults&&isChild(y.actor.a.id)||y.h.adults&&isChild(x.actor.a.id))continue;
  const dx=x.actor.cost[y.h.node],dy=y.actor.cost[x.h.node];
  const side=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
  const A=x.actor.a.p,B=y.actor.a.p,P=x.h.p,Q=y.h.p;
  const crossed=side(A,P,B)*side(A,P,Q)<0&&side(B,Q,A)*side(B,Q,P)<0;
  if(valid(dx)&&valid(dy)&&(dx+dy<x.cost+y.cost-1e-8||crossed&&Math.abs(dx+dy-x.cost-y.cost)<1e-8&&gap(A,Q)+gap(B,P)<gap(A,P)+gap(B,Q)-1e-8)){[x.h,y.h]=[y.h,x.h];x.cost=dx;y.cost=dy;changed=true;}
 }}
 assignments.sort((x,y)=>gap(x.actor.a.p,focus)-gap(y.actor.a.p,focus));
 e.queue??={};e.directed=true;e.openRideLane=true;e.slotsAssigned=true;
 const cast=assignments.map(({actor:{a},h,cost},i)=>{
  e.slots[a.id]=h.node;
  if(h.queue)e.queue[a.id]={lane:h.lane,index:h.index,vendor:vendors[h.lane]};
  const startAt=q.activeAt+.65*i/Math.max(1,assignments.length-1)+.15*stableUnit(a.id,q.id);
  const carrying=[s.craftWorld,s.neighborhoodWorld].some(w=>w.props.some(p=>p.location==='hand'&&p.owner===a.id&&['tray','steamer'].includes(p.type)));
  let speed=Math.min(1.35,Math.max(1,cost/6.5))+(isChild(a.id)?.1:0);
  speed=Math.min(1.45,speed*(sheet.energy==='hush'?.75:sheet.energy==='festive'?1.1:1));
  if(carrying||a.id==='resident.elder')speed=e.kind==='quiet'?.68:1;
  const look=h.look||focus;
  return {id:a.id,look:{x:look[0],y:look[1]},role:'chorus',slot:{x:h.p[0],y:h.p[1]},node:h.node,pathLength:cost,startAt,speed,
   facing:Math.atan2(look[1]-h.p[1],look[0]-h.p[0])+Math.PI/2};
 });
 const signature=[e.kind,variant,...cast.slice(0,6).map(c=>c.id).sort()].join('/');
 const beats=[{t:0,type:'curtain'},...cast.flatMap(c=>[{t:c.startAt-q.activeAt,type:'move',id:c.id},{t:c.startAt-q.activeAt+c.pathLength/c.speed,type:'arrive',id:c.id}]),{t:6.5,type:'peak'},{t:8,type:'release'}].sort((a,b)=>a.t-b.t);
 for(const id of Object.keys(s.residents))if(!taken.has(id))cast.push({id,role:sheet.leads.includes(id)||s.actors.find(a=>a.id===id)?.interactionLock?'lead':'onlooker',slot:null,startAt:q.activeAt,speed:0,facing:null});
 s.cueSheet={id:e.id,kind:e.kind,signature,startedAt:q.activeAt,scene:sheet,cast,beats,pool:pool.length};
 if(piece){s.setPiece=makePiece(s,nav,piece,sheet,cast,layout);const p=s.setPiece;
  if(piece==='bloom'){
   const used=new Set(),holders=new Set(p.slots.map(h=>h.id));
   for(const c of cast.filter(c=>c.slot&&!holders.has(c.id))){
    const near=p.slots.filter(h=>!used.has(h.id)).map(h=>({h,n:e.slots[h.id]})).filter(x=>x.n!=null).sort((a,b)=>gap(nav.nodes[c.node],nav.nodes[a.n])-gap(nav.nodes[c.node],nav.nodes[b.n]));

    for(const {h,n} of near){
     const actor=pool.find(x=>x.a.id===c.id),neighbor=layout.nodes.filter(k=>{const d=gap(nav.nodes[k],nav.nodes[n]);return d>=spacing&&d<=.75&&gap(nav.nodes[k],nav.nodes[c.node])<=.82&&actor.cost[k]<=c.pathLength+.25&&valid(actor.cost[k])&&cast.every(b=>b===c||!b.slot||gap(nav.nodes[b.node],nav.nodes[k])>=spacing);}).sort((a,b)=>gap(nav.nodes[a],nav.nodes[c.node])-gap(nav.nodes[b],nav.nodes[c.node])||actor.cost[a]-actor.cost[b])[0];
     if(neighbor==null)continue;
     e.slots[c.id]=c.node=neighbor;c.slot={x:nav.nodes[neighbor][0],y:nav.nodes[neighbor][1]};c.pathLength=actor.cost[neighbor];c.look={x:nav.nodes[n][0],y:nav.nodes[n][1]};c.facing=Math.atan2(c.look.y-c.slot.y,c.look.x-c.slot.x)+Math.PI/2;h.partner=c.id;used.add(h.id);break;
    }
   }
  }
  const stages=p.slots.map(h=>({t:h.at,id:h.id,type:piece==='sky'?'release_lantern':'open_canopy'}));
  if(piece==='bon')stages.push({t:1,type:'hatch'},{t:2,type:'dance'});
  if(piece==='shadow')stages.push({t:1,type:'unroll'},...p.cells.map((cell,i)=>({t:1.6+i*.62,type:'puppet',cell})));
  for(const beat of beats)if(beat.type==='arrive'){const c=cast.find(entry=>entry.id===beat.id);beat.t=c.startAt-q.activeAt+c.pathLength/c.speed;}
  beats.push(...stages,{t:p.end-p.start,type:'retire'});beats.sort((a,b)=>a.t-b.t);
  s.cueSheet.setPiece=structuredClone(p);}
 s.planRevision++;
}
