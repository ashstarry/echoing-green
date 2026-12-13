import {FIREWORK_FOCUS} from './event-design.mjs';
import {nearby} from './nav-nearby.mjs';
import {pathTo,navigationGraph} from './navigation.mjs';
import {moverBlocks,sampleClip} from './motion.mjs';
import {LANTERN_STATIONS} from './lantern-scene.mjs';
export const GROUP_KINDS=new Set(['festival','market','supper','reunion','music','quiet']);
const D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const queues=[
 [[-2.4,2.558281338],[-3.02,2.058281338],[-3.65,0.805841507],[-4.3,0.334341507],[-4,-0.436158493],[-3.3,-0.676291549]],
 [[-0.9,3.638281338],[-0.34,3.218281338],[0.22,2.798281338],[0.78,2.378281338],[1.34,1.958281338],[1.83,0.644841507],[2.04,-0.160158493],[2.08,-0.965158493],[2.08,-1.770158493]],
 [[0.59,4.758281338],[1.25,4.258281338],[1.91,3.324341507],[2.57,2.749341507],[3.23,2.174341507],[3.46,1.311841507],[3.46,0.449341507],[3.4,-0.413158493],[3.52,-1.735658493]]
];
// Undirected queues are laid out before the cast is assigned. Reserve the
// widest active pair so a later queue advance can reuse any place.
const layoutFields=new WeakMap();
export function groupPlaces(nav,kind,s){
 const graph=navigationGraph(nav),main=graph.components[nav.actors[0].entry.at(-1)],used=[],result=[],market=['market','supper'].includes(kind);
 const quietHints=[[-4.8,-1.026291549],[-4.3,-0.355658493],[-3.9,0.449341507],[2.1,-1.850658493],[2.4,-0.930658493],[2.5,0.219341507],[3.1,-1.275658493],[-1.6,-3.865203977],[-0.8,-3.865203977],[0.1,-3.865203977],[0.9,-3.765203977],[1.4,2.658281338],[0.5,2.958281338]].map((p,index)=>({p,index}));
 const hints=kind==='music'?[{p:[-0.48,-2.16],index:0},{p:[-1.6,-3.345203977],index:1}]:kind==='quiet'?quietHints:market?queues.flatMap((q,lane)=>q.map((p,index)=>({p,lane,index}))):[...Array.from({length:22},(_,i)=>{const a=i*Math.PI*2/22;return{p:[-.27+Math.cos(a)*2.6,-.54+Math.sin(a)*2.6],index:i};}),...Array.from({length:26},(_,i)=>{const a=(i+.5)*Math.PI*2/26;return{p:[-.27+Math.cos(a)*3.40,-.54+Math.sin(a)*3.40],index:22+i};}),...Array.from({length:28},(_,i)=>{const a=(i+.25)*Math.PI*2/28;return{p:[-.27+Math.cos(a)*4.0,-.54+Math.sin(a)*4.0],index:48+i};})];
 // Precompute fixed entry and vehicle exclusions once. Nearness to a hint
 // is the cheapest rejection and used to run after every entry-path scan.
 let fields=layoutFields.get(nav);
 if(!fields){
  const entries=Object.entries(nav.activities.eventTrips||{}).filter(([id])=>['resident.water_companion','resident.water_visitor','resident.quiet_reader','resident.returning_resident'].includes(id)).flatMap(([,c])=>c.entry);
  const bike=Object.values(nav.activities.clips).find(c=>c.motion==='ride');
  const stop=bike&&{...sampleClip(bike,bike.stops.at(-1).clock),footDown:1};
  fields=nav.nodes.map(p=>({
   blocked:entries.some(q=>Math.abs(q[2]-p[2])<=1&&D(q,p)<=.64)||!!bike&&moverBlocks(p,stop,bike,.28),
   ride:!!bike&&bike.samples.some((q,k)=>k%8===0&&D(p,q)<.74)
  }));layoutFields.set(nav,fields);
 }
 const movers=Object.entries(s.movers).filter(([id])=>['ride','creature_walk'].includes(nav.activities.clips[id].motion)).map(([id,m])=>({
  pose:{...m,p:id==='animal.garden_fox'&&s.objectControls?.[id]?.target!==0?[5.15,1.859153327,0.624]:m.p,footDown:1},clip:nav.activities.clips[id]
 }));
 const widest=nav.headRadii?Object.values(nav.headRadii).sort((a,b)=>b-a):[];
 const slotGap=Math.max(.61,(widest[0]??0)+(widest[1]??0)+.035);
 for(const hint of hints){
  let found=null,best=market?.9:1.15;
  nearby(nav,hint.p,best,(i,p)=>{
   const d=D(p,hint.p);
   if(d>best||d===best&&(!found||i>=found.node)||fields[i].blocked||kind!=='music'&&fields[i].ride||graph.components[i]!==main)return;
   if(used.some(q=>D(p,q)<=slotGap)||movers.some(m=>moverBlocks(p,m.pose,m.clip,.28)))return;
   // Nobody is given a place under a station lamp, nor, on a lantern night, where its lamp is taken down and hung up.
   if(LANTERN_STATIONS.some(c=>Math.abs(c.hook[2]-p[2])<1&&(D(p,c.anchor)<.45||kind==='lantern'&&(D(p,c.anchor)<.95||D(p,c.stand)<.8))))return;
   found={...hint,node:i,p};best=d;
  });
  if(found){used.push(found.p);result.push(found);}
  if(!market&&result.length===25)break;
 }
 return result;
}
export function assignGroup(s,nav,e,candidates){
 let places=groupPlaces(nav,e.kind,s);e.placePool=places.map(({node,lane,index})=>({node,index,...(lane===undefined?{}:{lane})}));if(['market','supper'].includes(e.kind))places.sort((a,b)=>a.index-b.index||a.lane-b.lane);places=places.slice(0,candidates.length);const pairs=[];e.queue={};
 const graph=navigationGraph(nav),access=new Map();for(const a of candidates){const distances=new Float64Array(nav.nodes.length).fill(Infinity),queue=[a.node];distances[a.node]=0;for(let j=0;j<queue.length;j++){const n=queue[j];for(const k of graph.edges[n])if(!Number.isFinite(distances[k])){distances[k]=distances[n]+1;queue.push(k);}}access.set(a.id,distances);}
 const costFor=(a,p)=>access.get(a.id)[p.node]*nav.step+(a.id==='resident.kite_child'&&!(p.p[0]>1.9&&p.p[0]<4.1&&p.p[1]>-2.704658493&&p.p[1]<1.205341507)?100:0);
 if(['market','supper'].includes(e.kind)){const remaining=new Set(candidates.map(a=>a.id));for(const p of places){const ranked=candidates.filter(a=>remaining.has(a.id)).map(a=>({a,cost:costFor(a,p)+(s.eventGuests?.[a.id]?.phase==='home'?(nav.activities.eventTrips[a.id]?.outFrames.at(-1).time||0)*.8:0)})).sort((a,b)=>a.cost-b.cost);if(!ranked.length)break;const a=ranked[0].a;remaining.delete(a.id);e.slots[a.id]=p.node;e.queue[a.id]={lane:p.lane,index:p.index,vendor:['resident.vendor_bread','resident.vendor_flower','resident.vendor_lamp'][p.lane]};}return{actors:candidates.length-remaining.size,places:places.length};}
 for(const a of candidates)for(const [i,p]of places.entries())pairs.push({a,i,p,cost:costFor(a,p)});
 const priority=new Map(candidates.filter(a=>s.eventGuests?.[a.id]).sort((a,b)=>(nav.activities.eventTrips[b.id]?.outFrames.at(-1).time||0)-(nav.activities.eventTrips[a.id]?.outFrames.at(-1).time||0)).map((a,i)=>[a.id,i]));const actors=new Set(),used=new Set();pairs.sort((a,b)=>(priority.get(a.a.id)??1000)-(priority.get(b.a.id)??1000)||a.cost-b.cost);
 for(const {a,i,p}of pairs){if(actors.has(a.id)||used.has(i))continue;actors.add(a.id);used.add(i);e.slots[a.id]=p.node;if(p.lane!==undefined)e.queue[a.id]={lane:p.lane,index:p.index,vendor:['resident.vendor_bread','resident.vendor_flower','resident.vendor_lamp'][p.lane]};if(actors.size===candidates.length)break;}
 return{actors:actors.size,places:places.length};
}
export function eventPose(s,a,nav){if(a.interactionLock)return null;const e=s.sceneEvent,n=e?.slots?.[a.id];if(n===undefined||!GROUP_KINDS.has(e.kind)||!['gather','active','closing'].includes(e.phase))return null;const target=e.kind==='music'?[-2.47,-1.58278,1.25]:e.kind==='quiet'?(a.p[0]>1.8?[7.7,-1.040846673,0.7]:[-0.3,-0.5,1.4]):e.kind==='festival'?FIREWORK_FOCUS:e.queue?.[a.id]?nav.activities.spaces.residents[e.queue[a.id].vendor].position:[-0.27,-0.54,1.3];return{node:n,target,standing:!a.path.length&&D(a.p,nav.nodes[n])<.20,task:e.kind==='music'?'listen':e.kind==='quiet'?'rest':e.kind==='festival'?'fireworks':['reunion','lantern'].includes(e.kind)?'chat':'browse'};}
