import {headGap} from './head-scale.mjs';
import {moverBlocks} from './motion.mjs';
import {recentParticipationPenalty} from './wish-memory.mjs';
import {LANTERN_STATIONS,lanternLook,carriedLampAt,lampBlocks} from './lantern-scene.mjs';
import {makeRoom} from './event-travel.mjs';
import {createInteraction,advanceInteraction,interactionStep} from './interaction-sequence.mjs';
import {navigationGraph,pathTo} from './navigation.mjs';
export const NEIGHBORHOOD_KINDS=new Set(['homecoming','prepare','reopen','spring','lantern']);
export const HOME={door:[-5.947,-1.749291549,0.77],yaw:25*Math.PI/180,host:[-5.76,-2.506291549,0.628],guest:[-4.96,-2.506291549,0.628]};
const ADULTS=['resident.customer_one','resident.customer_two','resident.customer_three','resident.market_browser','resident.strolling_parent','resident.courier'];
const D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function ensureNeighborhood(s){return s.neighborhoodWorld??={eventId:null,jobs:[],props:[],history:[],next:1,door:0,window:0,bloom:0,phase:'idle',pending:null,accent:0};}
function nearest(nav,p,used=[]){const graph=navigationGraph(nav),main=graph.components[nav.actors[0].entry.at(-1)];return nav.nodes.map((q,i)=>({i,d:D(q,p)})).filter(x=>graph.components[x.i]===main&&!nav.noStopping.has(x.i)&&used.every(n=>D(nav.nodes[n],nav.nodes[x.i])>.65)).sort((a,b)=>a.d-b.d)[0]?.i;}
function release(s,j,e){const a=s.actors.find(a=>a.id===j.actor);if(!a||a.interactionLock!==j.id)return;delete a.interactionLock;delete a.lampLift;delete a.interactionDestination;delete a.interactionLook;delete a.interactionTask;delete a.interactionStand;if(e?.id===j.context.eventId)delete e.slots[a.id];a.path=[];a.target=null;a.reservation=null;a.taskRevision=-1;a.wait=.5;const r=s.residentActions[a.id];if(r)r.nextAt=s.time+1.4;}
function lock(s,j,e,key){const a=s.actors.find(a=>a.id===j.actor),n=j.context[key+'Node'];if(!a||n===undefined)return;a.interactionLock=j.id;a.interactionLook=(key==='supply'?j.context.supplyLook:j.context.look).slice();a.interactionTask=['approach','carry'].includes(interactionStep(j)?.action)?'stroll':'inspect';if(a.interactionTask==='stroll')delete a.interactionStand;if(j.context.returningLantern)a.interactionDestination=n;else e.slots[a.id]=n;a.reservation=n;a.localActionUntil=0;a.manualActivity=null;}
// Choose a place to air the folding bench when the rain lets up. A
// busy concert or a line of customers can close the western approach.
function openBench(s,nav,workers){
 const choices=[[-2.88,-.54],[2.72,-.56],[3.52,-1.82],[3.36,.53],[2.4,-2.56]];
 let best=choices[0],cost=Infinity;
 for(const where of choices){
  const goal=nearest(nav,where),p=nav.nodes[goal];
  if(!p||D(p,where)>.38)continue;
  const at=[p[0],p[1]+.58];
  const occupied=s.actors.some(a=>D(at,a.p)<.48&&Math.abs(p[2]-a.p[2])<.9);
  const near=s.actors.filter(a=>D(p,a.p)<1.33&&Math.abs(a.p[2]-p[2])<.9);
  for(const a of workers){
   if(!ADULTS.includes(a.id))continue;
   const d=D(a.p,p)+recentParticipationPenalty(s,a.id);
   if(d>=cost)continue;
   const path=pathTo(nav,a.node,goal);
   const value=(path.length?path.length*nav.step:d<.45?d:Infinity)+
    (occupied?5:0)+near.filter(b=>a!==b).length*.88+
    (near.some(b=>a!==b&&D(b.p,p)<.72)?4:0);
   if(value<cost){cost=value;best=where;}
  }
 }
 return best;
}
function start(s,nav,e,requestGesture){
 const w=ensureNeighborhood(s);w.eventId=e.id;w.jobs=[];w.phase='working';w.kind=e.kind;w.completedAt=null;w.porchWelcome=false;w.doorTarget=0;w.windowTarget=0;w.bloomTarget=0;w.accent++;w.started=s.time;w.before={cycling:s.cycling,animals:s.animals};e.slotsAssigned=true;e.slots={};e.neighborhoodStarted=true;e.openRideLane=true;
 // Replacing a display is finite and soft; the same physical IDs are not duplicated.
 for(const p of w.props)p.retireAt=s.time;
 const used=new Set(),nodes=[],candidates=s.actors.filter(a=>nav.grid[`${Math.round((a.p[0]-nav.origin[0])/nav.step)},${Math.round((a.p[1]-nav.origin[1])/nav.step)}`]!==undefined&&a.mobile&&!a.eventOnly&&!a.manual&&!e.protectedIds?.includes(a.id)&&!s.residentActions[a.id]?.requested);
 const pick=(p,child=false,home=false,visitor=false)=>{const goal=nearest(nav,p);const scores=new Map();const cost=a=>{if(!home){
    if(child)return D(a.p,p);
    if(!scores.has(a.id)){
     const route=pathTo(nav,a.node,goal);
     scores.set(a.id,route.length?route.length*nav.step+.16*D(a.p,p):Infinity);
    }
    return scores.get(a.id);
   }
   if(scores.has(a.id))return scores.get(a.id);const blocked=new Set(nav.nodes.flatMap((p,n)=>s.actors.some(b=>b!==a&&Math.abs(b.p[2]-p[2])<1&&D(b.p,p)<.56)?[n]:[]));blocked.delete(a.node);blocked.delete(goal);const clear=pathTo(nav,a.node,goal,blocked);
   // A queue crossing the front door is temporary. Prefer a clear way
   // but leave a real route for a host who needs neighbours to yield.
   const path=clear.length?clear:pathTo(nav,a.node,goal,new Set(),blocked),value=path.length?(clear.length?0:1.85)+path.reduce((n,id,i)=>n+(i?D(nav.nodes[path[i-1]],nav.nodes[id]):0),0):Infinity;scores.set(a.id,value);return value;};const options=candidates.filter(a=>!used.has(a.id)&&(child?['resident.child_runner','resident.garden_child'].includes(a.id):ADULTS.includes(a.id)||home&&a.id==='resident.postman')).filter(a=>Number.isFinite(cost(a))).sort((a,b)=>cost(a)+recentParticipationPenalty(s,a.id)-cost(b)-recentParticipationPenalty(s,b.id));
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
  if(!host){w.doorTarget=1;w.porchWelcome=true;}
  w.windowTarget=1;requestGesture('resident.porch_resident','greet');requestGesture('resident.elder','greet');
 }else if(e.kind==='prepare'){
  job('carry_place','tray',[-2.8,2.358281338],openBench(s,nav,candidates));job('carry_place','stool',[1.4,4.158281338],[1.92,2.404341507]);
  const pairs=[[[3.52,-1.827658493],[2.88,-1.827658493]],[[3.52,-0.355658493],[2.88,-0.355658493]],[[3.52,-1.091658493],[2.88,-1.091658493]]];const score=pair=>pair.reduce((n,p)=>n+s.actors.filter(a=>D(a.p,p)<.7).reduce((v,a)=>v+(!a.mobile||a.id==='resident.kite_child'?8:.4),0)+Object.entries(s.movers||{}).filter(([id,m])=>['ride','creature_walk'].includes(nav.activities?.clips[id]?.motion)&&moverBlocks(p,m,nav.activities.clips[id],.30)).length*12,0);pairs.sort((a,b)=>score(a)-score(b));const [giveAt,receiveAt]=pairs[0];
  const child=job('carry_give','lantern',[3.52,-1.091658493],giveAt,{child:true}),receiver=job('receive_prop',null,receiveAt,receiveAt);
  if(child&&receiver){child.context.partner=receiver.actor;receiver.context.partner=child.actor;receiver.prop=child.prop;receiver.context.anchor=nav.nodes[child.context.destinationNode].slice(0,3).map((x,k)=>(x+nav.nodes[receiver.context.destinationNode][k])/2);}else if(child)child.recipe='carry_place';
  for(const id of['resident.vendor_bread','resident.vendor_flower','resident.vendor_lamp'])requestGesture(id,'offer_food');
 }else if(e.kind==='reopen'){
  const seat=openBench(s,nav,candidates);
  job('wipe_place','bench',seat,seat);job('carry_place','crate',[-2.8,2.358281338],[-0.7,2.458281338]);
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
  if(j.context.returningLantern&&a&&interactionStep(j)?.action==='carry'){
   const lane=j.context.returnLane;
   const gap=D(a.p,j.context.supplyAnchor);
   if(!lane||gap<lane.gap-.11)j.context.returnLane={gap,at:s.time};
   if(j.context.lampLift||s.time-j.context.returnLane.at>1.75&&gap>.68)
    a.lampLift=j.context.lampLift=Math.min(.90,(j.context.lampLift||0)+dt*1.55);
  }
  // If the last flower rack stays blocked while two neighbours are
  // already planting, leave the pot on its shelf and thank them across
  // the square. A person still making progress keeps the original job.
  if(live&&e.kind==='spring'&&j.recipe==='plant_flower'&&j.step===0&&p?.location==='supply'){
   const near=j.context.nearAisle;
   if(!near||D(a.p,near.p)>.32)j.context.nearAisle={at:s.time,p:a.p.slice()};
   else if(s.time-near.at>3.1&&w.jobs.some(b=>b!==j&&b.history.includes('place'))){
    const neighbour=w.jobs.find(b=>b!==j&&b.history.includes('place'));
    const at=s.actors.find(b=>b.id===neighbour.actor);
    j.recipe='garden_wave';j.step=0;j.entered=false;j.clock=0;
    j.context.look=at?.p.slice()||p.supply.slice();j.context.station='destination';
    j.context.destinationNode=a.node;j.context.calledFromLane=true;
    a.path=[];a.target=null;a.mode='idle';a.speed=a.actualSpeed=0;
    a.interactionStand=a.p.slice();a.crowdV=[0,0];
   }
  }
  // A blocked returner calls across the lane. Someone in the house
  // opens from inside and answers. The visitor keeps both feet where
  // they stopped; there is never a reach from several stones away.
  if(live&&e.kind==='homecoming'&&['home_return','home_arrive'].includes(j.recipe)&&interactionStep(j)?.action==='approach'){
   const a0=j.context.lastApproach;
   if(!a0||D(a.p,a0.p)>.31)j.context.lastApproach={at:s.time,p:a.p.slice()};
   else if(s.time-a0.at>2.85&&s.time-w.started>5.6){
    j.recipe='home_call';j.step=0;j.entered=false;j.clock=0;
    j.context.look=HOME.door.slice();j.context.station='destination';
    j.context.destinationNode=a.node;j.context.calledFromLane=true;
    a.path=[];a.target=null;a.mode='idle';a.speed=a.actualSpeed=0;
    a.interactionStand=a.p.slice();a.crowdV=[0,0];w.doorTarget=1;
    requestGesture('resident.porch_resident','greet');requestGesture('resident.elder','greet');
   }
  }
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
    // Return to the peg from the free side of the counter. The hook and
    // the paper do not move to the pedestrian. A person waiting on the
    // centre stone must not pin the carrier there indefinitely.
    let onStone=false;
    if(j.recipe==='return_lantern'&&target==='supply'&&inRange<1.18&&
       Math.abs(a.p[2]-nav.nodes[goal][2])<.07){
     const anchor=j.context.supplyAnchor,reach=D(a.p,anchor),stall=j.context.byPost;
     if(!stall||D(a.p,stall.p)>.19)j.context.byPost={p:a.p.slice(),at:s.time};
     const wait=s.time-j.context.byPost.at;
     const front=(a.p[1]-anchor[1])<.09;
     // Allow a short final shuffle along the counter if the carrier
     // is waiting almost in reach, without stretching out the stick.
     const waitingInLane=s.time-(a.crowd?.goalProgressAt??s.time)>2.35;
     const adjacent=front&&reach<(waitingInLane?1.43:1.05)&&(wait>1.22||j.context.sideReturn);
     onStone=adjacent||inRange<=.342&&s.time-(a.crowd?.goalProgressAt??s.time)>.56&&reach<.87;
     if(onStone){
      if(adjacent)j.context.sideReturn=true;
      const shortReach=adjacent&&reach<=1.05;
      const face=shortReach?anchor:nav.nodes[goal],gap=D(a.p,face);
      const remaining=gap-(shortReach?.566:.071);
      if(remaining>.018){
       const dir=Math.atan2(face[1]-a.p[1],face[0]-a.p[0]),stride=Math.min(remaining,dt*.42);
       // Where the road narrows to one cell, follow its straight edge.
       for(const bias of [0,.49,-.49,1,-1,1.41,-1.41,-dir,Math.PI-dir,Math.PI/2-dir]){
        const next=[a.p[0]+stride*Math.cos(dir+bias),a.p[1]+stride*Math.sin(dir+bias),a.p[2]];
        if(D(next,face)>=gap-.0001||adjacent&&D(next,nav.nodes[goal])>1.16)continue;
        const cell=nav.grid[`${Math.round((next[0]-nav.origin[0])/nav.step)},${Math.round((next[1]-nav.origin[1])/nav.step)}`];
        if(cell==null||Math.abs(nav.nodes[cell][2]-next[2])>.08)continue;
        if(lampBlocks(s,a,a.p,next,a.yaw,a.yaw,nav,true)||s.actors.some(b=>b!==a&&
          Math.abs(b.p[2]-a.p[2])<1&&D(b.p,next)<Math.max(.551,headGap(nav,a.id,b.id,.23*(a.scale+b.scale)+.015))&&D(b.p,next)<D(b.p,a.p)))continue;
        a.walked+=D(a.p,next);a.p=next;a.node=cell;
        break;
       }
      }
      if(adjacent){
       a.interactionLook=j.context.supplyLook=lanternLook({stand:a.p,anchor});
      }
      a.path=[];a.target=null;a.mode='idle';a.speed=a.actualSpeed=0;
      a.interactionTask='inspect';a.interactionStand=a.p.slice();a.crowdV=[0,0];
      if(adjacent&&(reach>1.05||reach>.72&&wait<1.84)){
       if(s.time>=(j.context.sideAt||0)){
        const hand=carriedLampAt(a,a.p);
        makeRoom(s,nav,a,[hand[0],hand[1],a.p[2]]);
        // A post or a bystander may be on the short side of this turn.
        // Try the clear shoulder, through the ordinary angular controller.
        const look=a.interactionLook;
        const want=Math.atan2(look[1]-a.p[1],look[0]-a.p[0])+Math.PI/2;
        const side=Math.sign(Math.sin(want-a.yaw))||1;
        const blocked=sign=>lampBlocks(s,a,a.p,a.p,a.yaw,a.yaw+sign*.12,nav,true);
        if(blocked(side)&&!blocked(-side))a.lampTurn={want,sign:-side};
        j.context.sideAt=s.time+1.25;
       }
       return false;
      }
     }
    }
    // The bench can be reached from either end. An errand does not
    // require standing on the exact same stone as a seated neighbour.
    const atHeight=Math.abs(a.p[2]-nav.nodes[goal][2])<.086;
    const flexible=['wipe_place','wipe_surface','carry_place'].includes(j.recipe);
    // A route may alternate between two stones when an aisle crowds up.
    // Measure progress relative to the worker, independent of replanning.
    if(flexible){
     const last=j.context.approach;
     const dest=p?.location==='hand'?j.context.anchor:nav.nodes[goal];
     const remaining=D(a.p,dest);
     if(!last||last.step!==j.step||!Number.isFinite(last.gap)||remaining<last.gap-.13)
      j.context.approach={gap:remaining,step:j.step,at:s.time};
    }
    const held=flexible&&s.time-j.context.approach.at>1.65;
    const waiting=flexible&&(held||a.crowd?.goal===goal&&s.time-(a.crowd.goalProgressAt??s.time)>1.18);
    // The pastry tray and crate sit at the outer edge of their counter.
    // A worker at the neighbouring tile can turn and lift them from there.
    const portable=target==='supply'&&p?.location==='supply'&&['tray','crate'].includes(p.type);
    const counterReach=held&&a.p[1]>1.71&&a.p[1]<3.72?2.03:1.15;
    if(portable&&atHeight&&waiting&&inRange<counterReach){
     const delta=[a.p[0]-p.supply[0],a.p[1]-p.supply[1]-.38],gap=Math.hypot(...delta);
     // Slide the order along the counter to the free side of the stand.
     // A carried item or a lamp can never take this path.
     if(gap>.71&&!j.context.passed){
      j.context.passed=true;requestGesture('resident.vendor_bread','offer_food');
     }
     const slide=Math.min(Math.max(0,gap-.64),dt*.59)/Math.max(gap,.01);
     p.supply[0]+=delta[0]*slide;p.supply[1]+=delta[1]*slide;
    }
    const reachTray=portable&&waiting&&D(a.p,[p.supply[0],p.supply[1]+.38])<.71;
    if(reachTray)j.context.supplyLook=[p.supply[0],p.supply[1]+.38,p.supply[2]+.42];
    const besideTable=held&&target==='destination'&&j.recipe==='carry_place'&&
       p?.location==='hand'&&['tray','crate'].includes(p.type)&&D(a.p,j.context.anchor)<.79;
    if(besideTable)j.context.look=j.context.anchor.slice();
    if(waiting&&atHeight&&(inRange<.34||reachTray||besideTable)){
     const actual=nearest(nav,a.p);
     j.context[target+'Node']=actual;a.node=actual;a.path=[];a.mode='idle';a.target=null;
     a.actualSpeed=a.speed=0;a.crowdV=[0,0];a.interactionStand=a.p.slice();
     a.interactionTask='inspect';e.slots[a.id]=actual;a.reservation=actual;
     return true;
    }
    if(waiting&&inRange>=.34&&s.time>=(j.context.trySideAt||0)&&!reachTray&&
      (target==='destination'||portable&&inRange>=counterReach)){
     const key=target+'Stone';
     j.context.trySideAt=s.time+2.4;
     const home=j.context[key]??=goal;
     const shoulder=nav.nodes[home],spot=target==='destination'?j.context.anchor:[p.supply[0],p.supply[1]+.38,p.supply[2]+.42];
     const free=nav.nodes.map((cell,i)=>({cell,i})).filter(({cell,i})=>
      i!==goal&&!nav.noStopping.has(i)&&D(cell,shoulder)<=.55&&D(spot,cell)<.88&&Math.abs(cell[2]-shoulder[2])<.08&&
      !s.actors.some(b=>b!==a&&D(b.p,cell)<.6&&Math.abs(b.p[2]-cell[2])<1));
     const other=free.sort((x,y)=>D(x.cell,a.p)-D(y.cell,a.p)).find(({i})=>pathTo(nav,a.node,i).length);
     if(other){
      j.context[target+'Node']=other.i;e.slots[a.id]=other.i;
      if(target==='supply')j.context.supplyLook=spot.slice();else j.context.look=spot.slice();
     }
    }
    // Approach a rack from the aisle as well as from the front. Test
    // reach to the pot itself, not just to the stone below its shelf.
    let nearbyPot=false;
    if(j.recipe==='plant_flower'&&target==='supply'&&p?.location==='supply'&&inRange<.84&&
       a.crowd?.goal===goal&&Math.abs(a.p[2]-nav.nodes[goal][2])<.085&&
       D(a.p,[p.supply[0],p.supply[1]+.38])<.889){
      j.context.byRack??=s.time;
      nearbyPot=s.time-j.context.byRack>.92;
      if(nearbyPot)j.context.supplyLook=[p.supply[0],p.supply[1]+.38,p.supply[2]+.36];
    }else delete j.context.byRack;
    // A pot can move within its bed. A crate or a stool can be put
    // down at the free end of a stall. Never move a hook or a doorway.
    const heldUp=a.crowd?.goal===goal&&s.time-(a.crowd.goalProgressAt??s.time)>2.15;
    const movable=held&&s.time-j.context.approach.at>3.2&&
     j.recipe==='carry_place'&&['crate','stool','tray'].includes(p?.type)&&inRange<2.9;
    if(target==='destination'&&p?.location==='hand'&&
       (movable||j.recipe==='plant_flower'&&inRange<(heldUp?2.05:.80)&&a.crowd?.goal===goal)){
      j.context.atBed??=s.time;
      if(s.time-j.context.atBed>2.1){
        const anchor=j.context.anchor;
        let best=null,error=heldUp||movable?Math.max(.92,D(anchor,a.p)+.25):.84+.5*nav.step;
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
    if(nearbyPot||((withinReach||['carry_give','receive_prop'].includes(j.recipe))&&inRange<.20)){const actual=nearest(nav,a.p);j.context[target+'Node']=actual;a.node=actual;a.path=[];a.mode='idle';a.actualSpeed=0;a.speed=0;a.interactionStand=a.p.slice();e.slots[a.id]=actual;a.reservation=actual;return true;}const there=onStone||a.node===goal&&!a.path.length&&a.mode==='idle'&&inRange<.08;
    // A lamp is reached for only once its carrier has turned to the stand, so the hand never sweeps across the body or
    // past the post toward a lamp still behind it. Anyone standing where the lamp turns is asked to step aside; if
    // allow time to turn before the arm starts placing the stick.
    if(!there||!['carry_lantern','return_lantern'].includes(j.recipe)||target!=='supply'||!a.interactionLook){if(!there)delete j.context.faceSince;return there;}
    const L=a.interactionLook,error=Math.abs(Math.atan2(Math.sin(a.yaw-Math.atan2(L[1]-a.p[1],L[0]-a.p[0])-Math.PI/2),Math.cos(a.yaw-Math.atan2(L[1]-a.p[1],L[0]-a.p[0])-Math.PI/2)));
    j.context.faceSince??=s.time;if(error>.12&&s.time-j.context.faceSince<(onStone?3.15:12)){if(s.time-j.context.faceSince>1.5&&s.time>=(j.context.roomAt||0)){for(const q of [carriedLampAt(a,a.p),a.p])makeRoom(s,nav,a,[q[0],q[1],a.p[2]]);j.context.roomAt=s.time+1;}return false;}delete j.context.faceSince;delete j.context.roomAt;return true;},
   commit(step){if(step.action==='open'){if(p?.mode==='lantern')p.lit=true;else w.doorTarget=1;};if(step.action==='take'&&p&&p.type!=='bench'){p.location='hand';p.owner=j.actor;}if(step.action==='offer'&&j.recipe==='carry_give'&&p){p.owner=j.context.partner;p.location='hand';}if(step.action==='place'&&p){p.location='placed';p.anchor=(p.mode==='lantern'?j.context.supplyAnchor:j.context.anchor).slice();p.placedAt=s.time;}if(step.action==='unfold'&&p){p.unfold=1;p.location='placed';p.anchor=j.context.anchor.slice();p.placedAt=s.time;}if(step.action==='stow'&&p?.type==='cloth'){p.location='stored';p.retireAt=s.time;}if(step.action==='receive'&&j.recipe==='home_arrive'&&p){p.location='stored';p.retireAt=s.time;}},
   finish(){j.completedAt=s.time;if(!j.recipe.startsWith('home'))release(s,j,e);}
  });
 }
 if(live&&e.neighborhoodStarted){
  if(e.kind==='reopen'&&!w.reopenReleased&&w.jobs.some(j=>j.history.includes('wipe')||j.history.includes('place'))){w.reopenReleased=true;s.cycling=w.before?.cycling||'ride';s.animals=w.before?.animals||'wander';emit('椅子擦干，点心重新摆好，自行车和小动物又回到街上。');}
  if(!w.jobs.length&&s.time-w.started>4&&!w.completedAt){
   w.completedAt=s.time;w.phase='enjoy';e.phase='active';e.phaseAt=s.time;e.until=s.time+2.6;
  }
  if(w.jobs.length&&w.jobs.every(j=>j.status!=='running')&&!w.completedAt){w.completedAt=s.time;for(const job of w.jobs)release(s,job,e);w.phase='enjoy';w.accent++;w.history.push({kind:e.kind,at:s.time,completed:w.jobs.filter(j=>j.status==='done').length});w.history=w.history.slice(-12);if(e.phase==='gather'){e.phase='active';e.phaseAt=s.time;}// Leave time to see the objects in place, but never add a long wait to a finished errand.
   if(!e.wish||e.kind!=='lantern'){
    const finalBeat=e.wish&&['spring','reopen','homecoming'].includes(e.kind)?2.2:6;
    e.until=Math.min(e.until,s.time+finalBeat);
   }
   emit({lantern:'街坊把纸灯送到街边，照过一段路，再轻轻放回灯架。',homecoming:'晚归的街坊打开家门，暖窗亮着，邻居从窗边打招呼。',prepare:'点心、小凳和纸灯都准备好了，大家可以一起过一个开心的晚上。',reopen:'雨后的街巷重新开张，日常又热闹起来。',spring:'折纸花在街角展开，新的春风从这里传开。'}[e.kind]);if(e.kind==='prepare')e.neighborhoodNext={kind:'reunion',id:e.id+'-celebrate',protectedIds:[],automatic:true,explicitDay:true};}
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
