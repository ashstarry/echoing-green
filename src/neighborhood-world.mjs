import {moverBlocks} from './motion.mjs';
import {recentParticipationPenalty} from './wish-memory.mjs';
import {LANTERN_STATIONS,lanternLook,carriedLampAt} from './lantern-scene.mjs';
import {makeRoom} from './event-travel.mjs';
import {createInteraction,advanceInteraction,interactionStep} from './interaction-sequence.mjs';
import {navigationGraph,pathTo} from './navigation.mjs';
export const NEIGHBORHOOD_KINDS=new Set(['homecoming','prepare','reopen','spring','lantern']);
export const HOME={door:[-5.947,-1.749291549,0.77],yaw:25*Math.PI/180,host:[-5.76,-2.506291549,0.628],guest:[-4.96,-2.506291549,0.628]};
const ADULTS=['resident.customer_one','resident.customer_two','resident.customer_three','resident.market_browser','resident.strolling_parent','resident.courier'];
const D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function ensureNeighborhood(s){return s.neighborhoodWorld??={eventId:null,jobs:[],props:[],history:[],next:1,door:0,window:0,bloom:0,phase:'idle',pending:null,accent:0};}
function nearest(nav,p,used=[]){const graph=navigationGraph(nav),main=graph.components[nav.actors[0].entry.at(-1)];return nav.nodes.map((q,i)=>({i,d:D(q,p)})).filter(x=>graph.components[x.i]===main&&!nav.noStopping.has(x.i)&&used.every(n=>D(nav.nodes[n],nav.nodes[x.i])>.65)).sort((a,b)=>a.d-b.d)[0]?.i;}
function release(s,j,e){const a=s.actors.find(a=>a.id===j.actor);if(!a||a.interactionLock!==j.id)return;delete a.interactionLock;delete a.interactionDestination;delete a.interactionLook;delete a.interactionTask;delete a.interactionStand;if(e?.id===j.context.eventId)delete e.slots[a.id];a.path=[];a.target=null;a.reservation=null;a.taskRevision=-1;a.wait=.5;const r=s.residentActions[a.id];if(r)r.nextAt=s.time+1.4;}
function lock(s,j,e,key){const a=s.actors.find(a=>a.id===j.actor),n=j.context[key+'Node'];if(!a||n===undefined)return;a.interactionLock=j.id;a.interactionLook=(key==='supply'?j.context.supplyLook:j.context.look).slice();a.interactionTask=['approach','carry'].includes(interactionStep(j)?.action)?'stroll':'inspect';if(a.interactionTask==='stroll')delete a.interactionStand;if(j.context.returningLantern)a.interactionDestination=n;else e.slots[a.id]=n;a.reservation=n;a.localActionUntil=0;a.manualActivity=null;}
function start(s,nav,e,requestGesture){
 const w=ensureNeighborhood(s);w.eventId=e.id;w.jobs=[];w.phase='working';w.kind=e.kind;w.completedAt=null;w.doorTarget=0;w.windowTarget=0;w.bloomTarget=0;w.accent++;w.started=s.time;w.before={cycling:s.cycling,animals:s.animals};e.slotsAssigned=true;e.slots={};e.neighborhoodStarted=true;e.openRideLane=true;
 // Replacing a display is finite and soft; the same physical IDs are not duplicated.
 for(const p of w.props)p.retireAt=s.time;
 const used=new Set(),nodes=[],candidates=s.actors.filter(a=>nav.grid[`${Math.round((a.p[0]-nav.origin[0])/nav.step)},${Math.round((a.p[1]-nav.origin[1])/nav.step)}`]!==undefined&&a.mobile&&!a.eventOnly&&!a.manual&&!e.protectedIds?.includes(a.id)&&!s.residentActions[a.id]?.requested);
 const pick=(p,child=false,home=false,visitor=false)=>{const goal=home?nearest(nav,p):null;const scores=new Map();const cost=a=>{if(!home)return D(a.p,p);if(scores.has(a.id))return scores.get(a.id);const blocked=new Set(nav.nodes.flatMap((p,n)=>s.actors.some(b=>b!==a&&Math.abs(b.p[2]-p[2])<1&&D(b.p,p)<.56)?[n]:[]));blocked.delete(a.node);blocked.delete(goal);const clear=pathTo(nav,a.node,goal,blocked);
   // The guest may need a neighbour to yield along the route. Navigation
   // enforces that at walking time, rather than discarding the writer now.
   const path=visitor&&!clear.length?pathTo(nav,a.node,goal):clear,value=path.length?path.reduce((n,id,i)=>n+(i?D(nav.nodes[path[i-1]],nav.nodes[id]):0),0):Infinity;scores.set(a.id,value);return value;};const options=candidates.filter(a=>!used.has(a.id)&&(child?['resident.child_runner','resident.garden_child'].includes(a.id):ADULTS.includes(a.id)||home&&a.id==='resident.postman')).filter(a=>Number.isFinite(cost(a))).sort((a,b)=>cost(a)+recentParticipationPenalty(s,a.id)-cost(b)-recentParticipationPenalty(s,b.id));
  // Keep the writer in the scene if the journey to the door is feasible.
  const letter=home&&s.inputSession?.staging?.link;
  const same=visitor&&letter?.from==='paper_note'&&options.find(a=>a.id===letter.actor);
  const a=same||options[0];if(a)used.add(a.id);return a;};
 function job(recipe,type,supply,destination,opts={}){
  const a=pick(supply,opts.child,recipe.startsWith('home'),recipe==='home_arrive');if(!a)return null;const supplyNode=nearest(nav,supply,nodes),destinationNode=nearest(nav,destination,nodes);if(supplyNode===undefined||destinationNode===undefined)return null;nodes.push(destinationNode);
  const pos=nav.nodes[destinationNode],look=opts.look||[pos[0],pos[1]+1,pos[2]+.7],anchor=opts.anchor||[pos[0]+(look[0]-pos[0])*.58,pos[1]+(look[1]-pos[1])*.58,pos[2]+.02];
  const prop=type?{id:'neighborhood-prop-'+w.next++,type,owner:a.id,location:recipe==='home_arrive'?'hand':['wipe_place','wipe_surface'].includes(recipe)&&type==='bench'?'placed':'supply',anchor,supply:nav.nodes[supplyNode].slice(0,3),created:s.time,unfold:0,mode:e.kind}:null;if(prop)w.props.push(prop);
  const j=createInteraction({id:e.id+':'+a.id,recipe,actor:a.id,prop:prop?.id||null,context:{eventId:e.id,pace:s.inputSession?.phase==='running'?1.18:1,supplyNode,destinationNode,look,supplyLook:[nav.nodes[supplyNode][0],nav.nodes[supplyNode][1]+1,1.2],anchor,...opts}});w.jobs.push(j);
  a.path=[];a.wait=.1;a.reservation=null;a.taskRevision=-1;delete a.courtesyDestination;delete a.courtesyExpires;delete a.courtesyArrivedAt;const r=s.residentActions[a.id];r.action=null;r.queued=null;r.cancelRemaining=0;lock(s,j,e,recipe==='home_host'||['wipe_place','wipe_surface'].includes(recipe)?'destination':'supply');return j;
 }
 if(e.kind==='lantern'){
  for(const [slot,c] of LANTERN_STATIONS.entries()){const j=job('carry_lantern','lantern',c.stand,c.destination,{anchor:c.anchor,slot,supplyAnchor:c.anchor,supplyLook:lanternLook(c)});if(j){const p=w.props.find(p=>p.id===j.prop);p.stockSlot=slot;p.sourceAnchor=c.anchor.slice();p.location='supply';}}
 }else if(e.kind==='homecoming'){
  const linked=s.inputSession?.staging?.link;
  const pair=linked?.to==='homecoming'&&candidates.length>1;
  const host=job('home_return',null,HOME.host,HOME.host,{look:HOME.door});
  const guest=pair&&host&&job('home_arrive',null,HOME.guest,HOME.guest,{look:HOME.door});
  if(guest&&host){
   guest.context.partner=host.actor;
   host.context.partner=guest.actor;
   // Let the host call from the door as soon as it opens. The writer can
   // take a longer route around the tree without freezing the welcome.
   host.context.pace=1.92;guest.context.pace=1.53;
  }
  w.windowTarget=1;requestGesture('resident.porch_resident','greet');requestGesture('resident.elder','greet');
 }else if(e.kind==='prepare'){
  job('carry_place','tray',[-2.8,2.358281338],[-2.88,-0.539658493]);job('carry_place','stool',[1.4,4.158281338],[1.92,2.404341507]);
  const pairs=[[[3.52,-1.827658493],[2.88,-1.827658493]],[[3.52,-0.355658493],[2.88,-0.355658493]],[[3.52,-1.091658493],[2.88,-1.091658493]]];const score=pair=>pair.reduce((n,p)=>n+s.actors.filter(a=>D(a.p,p)<.7).reduce((v,a)=>v+(!a.mobile||a.id==='resident.kite_child'?8:.4),0)+Object.entries(s.movers||{}).filter(([id,m])=>['ride','creature_walk'].includes(nav.activities?.clips[id]?.motion)&&moverBlocks(p,m,nav.activities.clips[id],.30)).length*12,0);pairs.sort((a,b)=>score(a)-score(b));const [giveAt,receiveAt]=pairs[0];
  const child=job('carry_give','lantern',[3.52,-1.091658493],giveAt,{child:true}),receiver=job('receive_prop',null,receiveAt,receiveAt);
  if(child&&receiver){child.context.partner=receiver.actor;receiver.context.partner=child.actor;receiver.prop=child.prop;receiver.context.anchor=nav.nodes[child.context.destinationNode].slice(0,3).map((x,k)=>(x+nav.nodes[receiver.context.destinationNode][k])/2);}else if(child)child.recipe='carry_place';
  for(const id of['resident.vendor_bread','resident.vendor_flower','resident.vendor_lamp'])requestGesture(id,'offer_food');
 }else if(e.kind==='reopen'){
  job('wipe_place','bench',[-2.88,-0.539658493],[-2.88,-0.539658493]);job('carry_place','crate',[-2.8,2.358281338],[-0.7,2.458281338]);
  for(const id of['resident.vendor_bread','resident.vendor_flower','resident.vendor_lamp'])requestGesture(id,'wipe_counter');
  s.cycling='rest';s.animals='rest';w.reopenReleased=false;
 }else if(e.kind==='spring'){
  // Put the portable flower rack at the market end of the garden lane,
  // clear of the two bridge entries and the fox's resting place.
  job('plant_flower','flowerpot',[.48,2.72],[1.44,1.20]);job('plant_flower','flowerpot',[-2.88,-0.539658493],[-4,-0.355658493]);job('plant_flower','flowerpot',[1.92,2.404341507],[1.44,-1.68]);
  requestGesture('resident.gardener','water_plants');requestGesture('resident.assistant_gardener','inspect_leaf');
  for(const id of ['resident.child_runner','resident.child_parent'])requestGesture(id,'shade_eyes');
  const kite=s.actors.find(a=>a.id==='resident.kite_child');if(kite){kite.manualActivity='kite';kite.activityUntil=s.time+52;kite.taskRevision=-1;kite.wait=.2;}w.bloomTarget=1;
 }
 for(const j of w.jobs)if(j.recipe==='receive_prop'){const other=w.jobs.find(x=>x.actor===j.context.partner);j.context.look=nav.nodes[other?.context.destinationNode??j.context.destinationNode].slice(0,3);lock(s,j,e,'destination');}
}
export function advanceNeighborhood(s,nav,dt,request,emit,requestGesture=()=>{}){
 const w=ensureNeighborhood(s);if(!s.sceneEvent&&w.pending){const p=w.pending;w.pending=null;request({neighborhood:p});}const e=s.sceneEvent;
 if(e&&!(e.kind==='lantern'&&s.inputSession?.pieceKind==='sky')&&NEIGHBORHOOD_KINDS.has(e.kind)&&['gather','active'].includes(e.phase)&&!e.neighborhoodStarted)start(s,nav,e,(id,action)=>{if(!e.protectedIds?.includes(id))requestGesture(id,action);});
 const live=e?.id===w.eventId&&['gather','active'].includes(e.phase);
 w.door+=(Number(live&&w.doorTarget)-w.door)*Math.min(1,dt*1.8);w.window+=((live?w.windowTarget||0:.3)-w.window)*Math.min(1,dt*.55);w.bloom+=((live?w.bloomTarget||0:0)-w.bloom)*Math.min(1,dt*.65);
 for(const j of w.jobs){if(j.status!=='running'){if(!live)release(s,j,e);continue;}const a=s.actors.find(a=>a.id===j.actor),p=w.props.find(p=>p.id===j.prop);if(!a)continue;
  if((!live||e.protectedIds?.includes(j.actor))&&p?.mode==='lantern'&&p.location==='hand'&&!j.context.returningLantern){j.context.returningLantern=true;j.recipe='return_lantern';j.step=0;j.clock=0;j.entered=false;j.cancelClock=0;}
  if((!live||e?.protectedIds?.includes(j.actor))&&!j.context.returningLantern){j.cancelClock=(j.cancelClock||0)+dt;j.cancelledPose='pack';if(j.cancelClock>=(e?.next?.wish ? .40 : 2.5)){if(p&&p.owner===j.actor&&p.location==='hand'){p.location='stored';p.retireAt=s.time;}j.status='cancelled';release(s,j,e);if(w.kind==='reopen'&&!w.reopenReleased){if(s.cycling==='rest')s.cycling=w.before?.cycling||'ride';if(s.animals==='rest')s.animals=w.before?.animals||'wander';w.reopenReleased=true;}}continue;}
  advanceInteraction(j,dt,{
   poseRate:s.inputSession?.phase==='running'&&s.inputSession.leadSettledAt==null&&s.inputSession.sceneId===e?.id?1.3:1,
   condition(key){if(key==='door')return w.door>.85;const other=w.jobs.find(x=>x.actor===j.context.partner),b=s.actors.find(a=>a.id===j.context.partner);if(key==='partner'||key==='recipient')return !other||b&&b.node===other.context.destinationNode&&!b.path.length;if(key==='received')return p?.owner===j.actor&&p.location==='hand';return true;},
   enter(step){if(step.target)j.context.station=step.target;if(j.recipe.startsWith('home')&&['welcome','offer','receive','admire'].includes(step.action)){const partner=s.actors.find(a=>a.id===j.context.partner);if(partner)j.context.look=partner.p.slice();}lock(s,j,e,step.target||j.context.station||'destination');},
   move(target){lock(s,j,e,target);},
   arrived(target){const goal=j.context[target+'Node'];
    // A pot or tray can be picked up from an adjacent paving stone. A
    // neighbour at the stand need not prevent the reach, and the prop's
    // actual anchor stays fixed. Never relax a door, stair or lamp socket.
    const withinReach=['plant_flower','carry_place'].includes(j.recipe)&&
      a.mode==='yield'&&a.crowd?.goal===goal&&(a.crowd?.waitFor?.length||a.crowd?.blocked>.25)&&
      Math.abs(a.p[2]-nav.nodes[goal][2])<.085;
    const inRange=D(a.p,nav.nodes[goal]);
    let nearbyPot=false;
    if(j.recipe==='plant_flower'&&target==='supply'&&p?.location==='supply'&&inRange<.42&&
       a.crowd?.goal===goal&&Math.abs(a.p[2]-nav.nodes[goal][2])<.085&&
       D(a.p,[p.supply[0],p.supply[1]+.38])<.79){
      j.context.byRack??=s.time;
      nearbyPot=s.time-j.context.byRack>.92;
    }else delete j.context.byRack;
    // A flowerpot is movable. If the last few stones stay occupied, set it
    // down on a clear stone in the same flower bed, within the carrier's reach.
    if(j.recipe==='plant_flower'&&target==='destination'&&p?.location==='hand'&&inRange<.80&&a.crowd?.goal===goal){
      j.context.atBed??=s.time;
      if(s.time-j.context.atBed>2.1){
        const anchor=j.context.anchor;
        let best=null,error=.84+.5*nav.step;
        const area=navigationGraph(nav).components;
        for(let index=0;index<nav.nodes.length;index++){
          const cell=nav.nodes[index];
          if(nav.noStopping.has(index)||area[index]!==area[goal])continue;
          if(Math.abs(cell[2]-a.p[2])>.08||D(cell,anchor)>=error)continue;
          const gap=D(cell,a.p);
          if(gap<.44||gap>.64||s.actors.some(b=>b!==a&&Math.abs(cell[2]-b.p[2])<1&&D(cell,b.p)<.48))continue;
          if(w.props.some(other=>other!==p&&other.location==='placed'&&D(cell,other.anchor)<.50))continue;
          best=cell;error=D(cell,anchor);
        }
        if(best){
          nearbyPot=true;
          p.anchor=j.context.anchor=[best[0],best[1],best[2]+.02];
          j.context.look=[best[0],best[1],best[2]+.42];
        }
      }
    }else delete j.context.atBed;
    if(nearbyPot||((withinReach||['carry_give','receive_prop'].includes(j.recipe))&&inRange<.20)){const actual=nearest(nav,a.p);j.context[target+'Node']=actual;a.node=actual;a.path=[];a.mode='idle';a.actualSpeed=0;a.speed=0;a.interactionStand=a.p.slice();e.slots[a.id]=actual;a.reservation=actual;return true;}const there=a.node===goal&&!a.path.length&&a.mode==='idle'&&D(a.p,nav.nodes[goal])<.08;
    // A lamp is reached for only once its carrier has turned to the stand, so the hand never sweeps across the body or
    // past the post toward a lamp still behind it. Anyone standing where the lamp turns is asked to step aside; if
    // the carrier still cannot turn, it goes ahead after 12 seconds.
    if(!there||!['carry_lantern','return_lantern'].includes(j.recipe)||target!=='supply'||!a.interactionLook){if(!there)delete j.context.faceSince;return there;}
    const L=a.interactionLook,error=Math.abs(Math.atan2(Math.sin(a.yaw-Math.atan2(L[1]-a.p[1],L[0]-a.p[0])-Math.PI/2),Math.cos(a.yaw-Math.atan2(L[1]-a.p[1],L[0]-a.p[0])-Math.PI/2)));
    j.context.faceSince??=s.time;if(error>.12&&s.time-j.context.faceSince<12){if(s.time-j.context.faceSince>1.5&&s.time>=(j.context.roomAt||0)){for(const q of [carriedLampAt(a,a.p),a.p])makeRoom(s,nav,a,[q[0],q[1],a.p[2]]);j.context.roomAt=s.time+1;}return false;}delete j.context.faceSince;delete j.context.roomAt;return true;},
   commit(step){if(step.action==='open'){if(p?.mode==='lantern')p.lit=true;else w.doorTarget=1;};if(step.action==='take'&&p&&p.type!=='bench'){p.location='hand';p.owner=j.actor;}if(step.action==='offer'&&j.recipe==='carry_give'&&p){p.owner=j.context.partner;p.location='hand';}if(step.action==='place'&&p){p.location='placed';p.anchor=(p.mode==='lantern'?j.context.supplyAnchor:j.context.anchor).slice();p.placedAt=s.time;}if(step.action==='unfold'&&p){p.unfold=1;p.location='placed';p.anchor=j.context.anchor.slice();p.placedAt=s.time;}if(step.action==='stow'&&p?.type==='cloth'){p.location='stored';p.retireAt=s.time;}if(step.action==='receive'&&j.recipe==='home_arrive'&&p){p.location='stored';p.retireAt=s.time;}},
   finish(){j.completedAt=s.time;if(!j.recipe.startsWith('home'))release(s,j,e);}
  });
 }
 if(live&&e.neighborhoodStarted){
  if(e.kind==='reopen'&&!w.reopenReleased&&w.jobs.some(j=>j.history.includes('wipe')||j.history.includes('place'))){w.reopenReleased=true;s.cycling=w.before?.cycling||'ride';s.animals=w.before?.animals||'wander';emit('椅子擦干，点心重新摆好，自行车和小动物又回到街上。');}
  if(w.jobs.length&&w.jobs.every(j=>j.status!=='running')&&!w.completedAt){w.completedAt=s.time;for(const job of w.jobs)release(s,job,e);w.phase='enjoy';w.accent++;w.history.push({kind:e.kind,at:s.time,completed:w.jobs.filter(j=>j.status==='done').length});w.history=w.history.slice(-12);if(e.phase==='gather'){e.phase='active';e.phaseAt=s.time;}if(!e.wish||e.kind!=='lantern')e.until=Math.min(e.until,s.time+6);emit({lantern:'街坊把纸灯送到街边，照过一段路，再轻轻放回灯架。',homecoming:'晚归的街坊打开家门，暖窗亮着，邻居从窗边打招呼。',prepare:'点心、小凳和纸灯都准备好了，大家可以一起过一个开心的晚上。',reopen:'雨后的街巷重新开张，日常又热闹起来。',spring:'折纸花在街角展开，新的春风从这里传开。'}[e.kind]);if(e.kind==='prepare')e.neighborhoodNext={kind:'reunion',id:e.id+'-celebrate',protectedIds:[],automatic:true,explicitDay:true};}
 }
 for(const p of w.props)if(!live&&p.location!=='hand'&&!p.retireAt)p.retireAt=s.time+45;w.props=w.props.filter(p=>!p.retireAt||s.time-p.retireAt<4);if(!live&&w.jobs.every(j=>j.status!=='running'))w.phase='idle';
}
export function validateNeighborhood(s,nav){const w=ensureNeighborhood(s);if(!Array.isArray(w.jobs)||w.jobs.length>10||!Array.isArray(w.props)||w.props.length>20||!Array.isArray(w.history)||w.history.length>12||![w.door,w.window,w.bloom].every(x=>Number.isFinite(x)&&x>=0&&x<=1)||w.pending&&!NEIGHBORHOOD_KINDS.has(w.pending))throw Error('Invalid neighborhood state');for(const j of w.jobs)if(!s.actors.some(a=>a.id===j.actor)||!nav.nodes[j.context.supplyNode]||!nav.nodes[j.context.destinationNode]||!['running','done','cancelled'].includes(j.status)||!Number.isFinite(j.clock))throw Error('Invalid neighborhood job');for(const p of w.props)if(!['tray','stool','lantern','crate','bench','cloth','flowerpot','parcel'].includes(p.type)||!['supply','hand','placed','stored'].includes(p.location)||!p.anchor?.every(Number.isFinite)||!s.residents[p.owner])throw Error('Invalid neighborhood prop');
 // Saves from before the lamps hung on carrying sticks: the carrier turns so the stick is in front of the right
 // shoulder, and the second station's carrier stands beside the lamp rather than in front of it (so the take reads
 // from the whole-town view). Update the stored pick-up spot and look (and a carrier already at the hook).
 for(const p of w.props){const c=p.mode==='lantern'&&LANTERN_STATIONS[p.stockSlot];if(!c)continue;const look=lanternLook(c),n=nav?nearest(nav,c.stand):undefined;for(const j of w.jobs){if(j.prop!==p.id||!['carry_lantern','return_lantern'].includes(j.recipe))continue;if(n!==undefined&&j.context.supplyNode!==n){j.context.supplyNode=n;p.supply=nav.nodes[n].slice(0,3);}const old=j.context.supplyLook;if(Array.isArray(old)&&D(old,look)<.01)continue;j.context.supplyLook=look;const a=s.actors?.find(a=>a.id===j.actor);if(a&&a.interactionLock===j.id&&Array.isArray(a.interactionLook)&&Array.isArray(old)&&D(a.interactionLook,old)<.01)a.interactionLook=look.slice();}}
 // Saves from before the lantern hooks moved: re-home a station lantern (and its carrier's pick-up spot) to its hook.
 for(const p of w.props){const c=p.mode==='lantern'&&LANTERN_STATIONS[p.stockSlot];if(!c||!p.sourceAnchor||D(p.sourceAnchor,c.anchor)<.01)continue;const old=p.sourceAnchor;p.sourceAnchor=c.anchor.slice();if(D(p.anchor,old)<.01)p.anchor=c.anchor.slice();const n=nearest(nav,c.stand);if(n===undefined)continue;p.supply=nav.nodes[n].slice(0,3);for(const j of w.jobs)if(j.prop===p.id){j.context.supplyNode=n;j.context.supplyLook=lanternLook(c);for(const k of ['anchor','supplyAnchor'])if(j.context[k]&&D(j.context[k],old)<.01)j.context[k]=c.anchor.slice();}}
}
