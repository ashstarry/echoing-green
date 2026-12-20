import {streetDistance} from './errand-distance.mjs';
import {wishSpeed} from './ensemble.mjs';
import {recentParticipationPenalty} from './wish-memory.mjs';
import {rainingAt} from './local-cloud.mjs';
import {makeRoom} from './event-travel.mjs';
import {createInteraction,advanceInteraction,interactionStep,INTERACTION_RECIPES} from './interaction-sequence.mjs';
import {navigationGraph,pathTo} from './navigation.mjs';
import {CRAFT_KINDS,CRAFT_PLACES,CRAFT_NAMES} from './craft-design.mjs';
const D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const adults=['resident.customer_one','resident.customer_two','resident.customer_three','resident.market_browser','resident.strolling_parent','resident.courier','resident.postman'];
export function ensureCraft(s){return s.craftWorld??={next:1,jobs:[],props:[],tokens:[],leaves:[],eventId:null,phase:'idle',history:[],steamer:0,steamerTarget:0,pair:null,delivery:null,pending:null};}
export function craftProp(s,id){return ensureCraft(s).props.find(p=>p.id===id);}
function nearest(nav,p,used=[]){const g=navigationGraph(nav),main=g.components[nav.actors[0].entry.at(-1)];return nav.nodes.map((q,i)=>({i,p:q,d:D(p,q)})).filter(x=>g.components[x.i]===main&&!nav.noStopping.has(x.i)&&used.every(n=>D(x.p,nav.nodes[n])>.68)).sort((a,b)=>a.d-b.d)[0]?.i;}
function release(s,j,e){const a=s.actors.find(a=>a.id===j.actor);delete s.residents[j.actor]?.craftLock;if(!a||a.interactionLock!==j.id)return;delete a.interactionLock;delete a.interactionLook;delete a.interactionStand;delete a.interactionTask;delete a.interactionDestination;if(e?.id===j.context.eventId)delete e.slots[a.id];a.reservation=null;a.path=[];a.target=null;a.taskRevision=-1;a.wait=.5;if(s.residentActions[j.actor])s.residentActions[j.actor].nextAt=s.time+1.5;}
function lock(s,j,e,key){const a=s.actors.find(a=>a.id===j.actor);s.residents[j.actor].craftLock=j.id;if(!a||j.context.fixed)return;const node=j.context[key+'Node'];if(node===undefined)return;a.interactionLock=j.id;a.interactionTask=['approach','carry','pair_walk'].includes(interactionStep(j)?.action)?'stroll':'inspect';if(a.interactionTask==='stroll')delete a.interactionStand;a.interactionLook=(key==='supply'?j.context.supplyLook:j.context.look).slice();a.interactionDestination=node;a.reservation=node;a.manualActivity=null;a.localActionUntil=0;e.slots[a.id]=node;}
export function addCraftProp(s,type,owner,anchor,extra={}){const w=ensureCraft(s);const p={id:'craft-'+w.next++,type,owner,author:owner,location:'supply',anchor:anchor.slice(),source:anchor.slice(),open:0,created:s.time,...extra};w.props.push(p);return p;}
function pairRoute(s,nav,alternate=false){
 // Two parallel lanes on existing umbrella-clear paving. Both feet paths are checked.
 const graph=navigationGraph(nav),choices=[];for(let i=0;i<nav.nodes.length;i++){const p=nav.nodes[i];const district=alternate?Math.abs(p[0])<=4.3&&p[1]>=-3.165&&p[1]<=1.6:p[0]>=1.7&&p[0]<=3.8&&p[1]>=-3.165&&p[1]<=-.865;
 if(!district||nav.noStopping.has(i))continue;const j=nav.grid[`${p[3]+4},${p[4]}`];if(j===undefined||alternate&&nav.noStopping.has(j)||!nav.activities.spaces.nodes[i]?.umbrellaClear||!nav.activities.spaces.nodes[j]?.umbrellaClear)continue;const pairs=[[i,j]];let a=i,b=j;for(let k=0;k<10;k++){const q=nav.nodes[a],r=nav.nodes[b],aa=nav.grid[`${q[3]},${q[4]+1}`],bb=nav.grid[`${r[3]},${r[4]+1}`];if(aa===undefined||bb===undefined||alternate&&(nav.noStopping.has(aa)||nav.noStopping.has(bb))||!graph.edges[a].includes(aa)||!graph.edges[b].includes(bb)||!nav.activities.spaces.nodes[aa]?.umbrellaClear||!nav.activities.spaces.nodes[bb]?.umbrellaClear)break;pairs.push([aa,bb]);a=aa;b=bb;}if(pairs.length>=6)choices.push(pairs);}
 // Reserve a corridor with room for both walkers past the initial meeting place.
 const occupants=s.actors.filter(a=>!a.mobile||a.eventOnly||a.interactionLock||a.id==='resident.kite_child');
 const clearance=path=>path.every(pair=>pair.every(i=>occupants.every(a=>Math.abs(nav.nodes[i][2]-a.p[2])>=1||D(nav.nodes[i],a.p)>.7)));
 const choose=paths=>paths.sort((a,b)=>b.length-a.length||D(nav.nodes[a[0][0]],[2.4,-2.24566])-D(nav.nodes[b[0][0]],[2.4,-2.24566]))[0];
 const full=choose(choices.filter(clearance));
 if(full)return full;
 // A kite, a guest returning to the bridge or a fixed post may occupy the
 // last stones of every long route. Try a shorter continuous section of the
 // same twin paths before looking for another street. No centre-line overlap.
 const short=[];
 for(const path of choices){
  let lane=[];
  for(const pair of path){
   if(clearance([pair]))lane.push(pair);
   else{if(lane.length>=6)short.push(lane);lane=[];}
  }
  if(lane.length>=6)short.push(lane);
 }
 return choose(short)||(alternate?null:pairRoute(s,nav,true));
}
function startCraft(s,nav,e,emit){const w=ensureCraft(s);w.eventId=e.id;w.kind=e.kind;w.jobs=[];w.phase='working';w.pair=null;w.steamerTarget=0;w.started=s.time;e.slots={};e.slotsAssigned=true;e.openRideLane=true;e.craftStarted=true;
 for(const p of w.props)if(!['display','hung','vehicle','boarding','unloading'].includes(p.location)&&p.id!==w.delivery?.prop)p.retireAt??=s.time;
 const used=new Set(),spots=[],candidates=s.actors.filter(a=>nav.grid[`${Math.round((a.p[0]-nav.origin[0])/nav.step)},${Math.round((a.p[1]-nav.origin[1])/nav.step)}`]!==undefined&&a.mobile&&!a.eventOnly&&!a.manual&&!e.protectedIds?.includes(a.id)&&!s.residentActions[a.id]?.requested);
 // The fixed view looks through the near side of the lantern tree.
 // Prefer walkers whose upper bodies are already visible and who can
 // approach their own lane without crossing the other companion.
 const walk=['leaf_sweep','tea_service'].includes(e.kind)?streetDistance(s,nav):null;
 const stops=new Map();
 function castingDistance(a,where){
  if(walk&&!stops.has(where))stops.set(where,nearest(nav,where));
  let cost=(walk?walk(a,stops.get(where)):D(a.p,where))+recentParticipationPenalty(s,a.id);
  if(e.kind==='company_walk'||e.kind==='umbrella_walk'){
   const [x,y,z]=a.p,u=.97815*x+.20791*y,v=-.1418*x+.6671*y+.73135*(z+.69);
   const crown=Math.hypot((u+.37)/2.24,(v-1.79)/1.19);
   if(y>-.35)cost+=Math.min(3,Math.max(0,1.26-crown)*7);
   if(x<-1.8&&where[0]>1.55)cost+=1.4;
   for(const id of used){
    const other=s.actors.find(a=>a.id===id);
    if(other&&Math.abs(other.p[0]-x)<.57&&D(a.p,other.p)<1.3)cost+=.85;
   }
  }
  return cost;
 }
 const pick=(where,id)=>{const a=id?s.actors.find(a=>a.id===id):candidates.filter(a=>adults.includes(a.id)&&!used.has(a.id)).sort((a,b)=>castingDistance(a,where)-castingDistance(b,where))[0];if(a)used.add(a.id);return a;};
 function job(recipe,where,target,{actor=null,fixed=false,prop=null,type=null,anchor=null,context={}}={}){const a=fixed?null:pick(where,actor);const id=fixed?actor:a?.id;if(!id||!s.residents[id])return null;const supplyNode=nearest(nav,where,spots),destinationNode=nearest(nav,target,spots);if(supplyNode===undefined||destinationNode===undefined)return null;if(!fixed)spots.push(destinationNode,supplyNode);const p=nav.nodes[destinationNode],dest=anchor||[p[0],p[1]+.58,p[2]+.02];if(!prop&&type)prop=addCraftProp(s,type,id,dest,{source:[nav.nodes[supplyNode][0],nav.nodes[supplyNode][1]+.38,nav.nodes[supplyNode][2]+.08]});const j=createInteraction({id:e.id+':'+id+':'+w.jobs.length,recipe,actor:id,prop:prop?.id||null,context:{eventId:e.id,pace:s.inputSession?.phase==='running'?1.18:1,fixed,supplyNode,destinationNode,supplyLook:[nav.nodes[supplyNode][0],nav.nodes[supplyNode][1]+1,1.3],look:dest.slice(),anchor:dest.slice(),...context}});w.jobs.push(j);if(a){a.path=[];a.wait=.15;a.reservation=null;a.taskRevision=-1;delete a.courtesyDestination;delete a.courtesyExpires;delete a.courtesyArrivedAt;}const r=s.residentActions[id];if(r){r.action=null;r.queued=null;r.cancelRemaining=0;}const first=INTERACTION_RECIPES[recipe][0];lock(s,j,e,first.target||'destination');return j;}
 if(e.kind==='tea_service'){
  const c=CRAFT_PLACES.tea,p=addCraftProp(s,e.snack?'snack_plate':'tea_cup',c.vendor,c.cup,{source:c.cup.slice()});
  const host=job(e.snack?'snack_host':'tea_host',c.guest,c.guest,{actor:c.vendor,fixed:true,prop:p,anchor:c.cup}),guest=job(e.snack?'snack_guest':'tea_guest',c.guest,c.guest,{prop:p,anchor:c.cup});if(host&&guest){host.context.partner=guest.actor;guest.context.partner=host.actor;host.context.look=nav.nodes[guest.context.destinationNode].slice(0,3);guest.context.look=c.cup.slice();p.owner=host.actor;}w.steamerTarget=1;
  // VF6: tea in the rain. Two or three neighbours step in under the restaurant's overhang beside the pair (the paving
  // strip along the counters, which the upper floor and awnings cover: measured from the page at 3.06-3.24 above it;
  // it is not umbrella-clear, so nobody opens an umbrella there), spaced apart, off the pair's own places.
  if(s.weather==='rain'||(s.eventWeather?.rain||0)>.3){
   const busy=new Set([...w.jobs.map(j=>j.actor),c.vendor]),hold=[],near=n=>{const q=nav.nodes[n];return q[1]>=c.guest[1]-.3&&q[1]<=c.guest[1]+.2&&q[0]>=c.guest[0]-1.35&&q[0]<=c.guest[0]+1.9&&D(q,c.guest)>=.78&&Math.abs(q[2]-nav.nodes[w.jobs[1]?.context.destinationNode??0][2])<.2&&!spots.includes(n);};
   const cover=nav.nodes.map((_,n)=>n).filter(near);
   for(const a of candidates.filter(a=>!busy.has(a.id)&&!used.has(a.id)&&!/child|runner|kid/.test(a.id)).sort((a,b)=>D(a.p,c.guest)-D(b.p,c.guest))){
    if(hold.length>=3)break;if(D(a.p,c.guest)>9.5)break;
    const n=cover.filter(n=>hold.every(m=>D(nav.nodes[m],nav.nodes[n])>=.72)&&D(nav.nodes[n],nav.nodes[w.jobs[1]?.context.destinationNode??n])>=.8).sort((x,y)=>D(nav.nodes[x],a.p)-D(nav.nodes[y],a.p))[0];
    if(n==null)continue;hold.push(n);(e.shelter??=[]).push(a.id);e.slots[a.id]=n;a.path=[];a.wait=.2;a.reservation=null;a.taskRevision=-1;
   }
  }
 }else if(e.kind==='company_walk'){
  const route=pairRoute(s,nav);if(route){const first=route[0],last=route.at(-1),p0=nav.nodes[first[0]],p1=nav.nodes[first[1]];
   const a=job('company_companion',p0,nav.nodes[last[0]],{context:{routeSide:0}}),b=job('company_companion',p1,nav.nodes[last[1]],{context:{routeSide:1}});
   if(a&&b){a.context.supplyNode=first[0];a.context.destinationNode=last[0];b.context.supplyNode=first[1];b.context.destinationNode=last[1];a.context.partner=b.actor;b.context.partner=a.actor;a.context.look=p1.slice(0,3);b.context.look=p0.slice(0,3);w.pair={ids:[a.actor,b.actor],route,at:1,done:false,kind:'company'};lock(s,a,e,'supply');lock(s,b,e,'supply');}
  }else emit('水边暂时没有合适的并肩位置，街坊先各自歇一会儿。');
 }else if(e.kind==='umbrella_walk'){
  const route=pairRoute(s,nav);if(route){const p0=nav.nodes[route[0][0]],p1=nav.nodes[route[0][1]],end0=nav.nodes[route.at(-1)[0]],end1=nav.nodes[route.at(-1)[1]];
   const giver=job('umbrella_lender',p0,end0,{type:'umbrella',context:{routeSide:0}}),receiver=job('umbrella_borrower',p1,end1,{prop:craftProp(s,giver?.prop),context:{routeSide:1}});
   if(giver&&receiver){
    if(s.inputSession?.phase==='running')giver.context.pace=receiver.context.pace=1.69;
    giver.context.supplyNode=route[0][0];giver.context.destinationNode=route.at(-1)[0];receiver.context.supplyNode=route[0][1];receiver.context.destinationNode=route.at(-1)[1];giver.context.partner=receiver.actor;receiver.context.partner=giver.actor;giver.context.look=p1.slice(0,3);receiver.context.look=p0.slice(0,3);w.pair={ids:[giver.actor,receiver.actor],route,at:1,done:false,
     // The small shower belongs to the lane, not to either caller.
     lane:p0.slice(0,3).map((v,i)=>(v+p1[i]+end0[i]+end1[i])/4)};lock(s,giver,e,'supply');lock(s,receiver,e,'supply');}
  }else emit('这时街上没有合适的并排行走空间，先把伞留在手边。');
 }else if(e.kind==='leaf_sweep'){
  w.leaves=[];const leafPlaces=CRAFT_PLACES.leaves.slice().sort((a,b)=>{const score=c=>Math.min(...candidates.filter(p=>adults.includes(p.id)).map(p=>castingDistance(p,c.work)))+s.actors.filter(p=>D(p.p,c.work)<1.1).length*.8;return score(a)-score(b);}).slice(0,1);for(const [i,c]of leafPlaces.entries()){const j=job('sweep_leaves',c.work,c.work,{type:'broom',anchor:c.center,context:{patch:i,gatherStart:w.leaves[i]?.gather||0}});if(j&&(!w.leaves[i]||w.leaves[i].collected))w.leaves[i]={id:e.id+'-leaves-'+i,center:c.center.slice(),started:s.time,amount:1,gather:0,collected:false};}
 }else if(['memory_keep','memory_read','memory_putaway'].includes(e.kind)){
  const c=CRAFT_PLACES.memory,remember=e.kind==='memory_keep';let p,j;
  if(remember){const slot=w.tokens.length<6?Array.from({length:6},(_,i)=>i).find(i=>!w.tokens.some(t=>t.slot===i)):w.tokens.slice().sort((a,b)=>a.created-b.created)[0].slot,old=w.tokens.find(t=>t.slot===slot),source=s.lastWish||{},message=String(/刚才|刚刚|之前|just now|that moment/i.test(e.sourceText||'')?source.text||e.sourceText:e.sourceText||source.text||'记住这一阵晚风').slice(0,160),design=source.kind==='journey'?'ticket':source.kind==='leaves'?'leaf':source.kind==='spring'?'flower':'note',anchor=c.spots[slot].anchor.slice();
   j=job('keep_memory',c.spots[slot].stand,c.spots[slot].stand,{type:'keepsake',anchor,context:{slot,oldProp:old?.prop,occupied:!!old}});p=craftProp(s,j?.prop);if(p){p.design=design;p.message=message;p.slot=slot;}
  }else{const token=w.tokens.find(t=>t.prop===e.selectedMemory)||w.tokens.at(-1);p=craftProp(s,token?.prop);if(p)j=job(e.kind==='memory_read'?'read_memory':'putaway_memory',c.spots[p.slot].stand,c.spots[p.slot].stand,{prop:p,anchor:p.anchor,context:{slot:p.slot}});else emit('纪念角暂时还是空的，先留下一件小物吧。');}
 }else if(['laundry_hang','laundry_collect'].includes(e.kind)){
  const c=CRAFT_PLACES.laundry,existing=w.props.filter(p=>p.type==='cloth'&&p.location==='hung').sort((a,b)=>a.slot-b.slot);const collect=e.kind==='laundry_collect';
  if(!collect&&existing.length){const p=existing[0];job('straighten_laundry',c.stands[p.slot],c.stands[p.slot],{prop:p,anchor:p.anchor});}
  else if(!collect||existing.length){const j=job(collect?'collect_laundry_batch':'laundry_batch',c.supply,c.stands[0],{prop:existing[0]||null,type:collect?null:'cloth',anchor:c.anchors[0]});if(j){const props=collect?existing:[craftProp(s,j.prop),addCraftProp(s,'cloth',j.actor,c.anchors[1],{source:c.source.slice(),slot:1,color:1})];props.forEach((p,i)=>{p.slot=collect?p.slot:i;p.color=p.slot;p.anchor=c.anchors[p.slot].slice();p.source=c.source.slice();});j.context.props=props.map(p=>p.id);j.context.nodes=props.map(p=>nearest(nav,c.stands[p.slot]));}}
 }else if(e.kind==='parcel_handoff'){
  const p=craftProp(s,w.delivery?.prop),c=CRAFT_PLACES.parcel;if(p){const giver=job('give_parcel',c.giver,c.giver,{actor:'resident.station_traveler',prop:p}),receiver=job('receive_parcel',[1.46,-.89],c.receiver,
   // Put the gift on the adjacent tree bench. Crossing the whole square
   // to the food counter can leave the receiver stuck behind a crowd.
   {prop:p,anchor:[.935,-.90,1.075],context:{supplyLook:[.935,-.90,1.075]}});if(giver&&receiver){giver.context.partner=receiver.actor;receiver.context.partner=giver.actor;giver.context.look=nav.nodes[receiver.context.destinationNode].slice(0,3);receiver.context.look=nav.nodes[giver.context.destinationNode].slice(0,3);w.delivery.phase='handoff';}}
 }
}
function advancePair(s,nav,w,dt){const pair=w.pair;if(!pair||pair.done)return;const jobs=pair.ids.map(id=>w.jobs.find(j=>j.actor===id)),actors=pair.ids.map(id=>s.actors.find(a=>a.id===id));if(jobs.some(j=>interactionStep(j)?.action!=='pair_walk')||actors.some(a=>!a))return;const dest=pair.route[pair.at];if(!dest){pair.done=true;return;}
 const target=dest.map((n,i)=>[nav.nodes[n][0],nav.nodes[n][1],nav.nodes[n][2]-.02*actors[i].scale+.006]),dist=Math.max(...actors.map((a,i)=>D(a.p,target[i])));let alignment=1;for(let i=0;i<actors.length;i++){const a=actors[i],yaw=Math.atan2(target[i][1]-a.p[1],target[i][0]-a.p[0])+Math.PI/2,error=Math.atan2(Math.sin(yaw-a.yaw),Math.cos(yaw-a.yaw));a.yaw+=Math.max(-dt*2.2,Math.min(dt*2.2,error));alignment=Math.min(alignment,Math.max(0,Math.cos(error)));}const cruise=Math.min(...actors.map(a=>wishSpeed(s,a.id,.48))),speed=Math.min(cruise,pair.at===pair.route.length-1?dist*2.4:cruise),amount=Math.min(1,speed*dt*alignment/Math.max(.0001,dist)),candidate=actors.map((a,i)=>a.p.map((v,k)=>v+(target[i][k]-v)*amount));
 const blocker=s.actors.find(a=>!pair.ids.includes(a.id)&&candidate.some((p,i)=>
  Math.abs(a.p[2]-p[2])<1&&D(a.p,p)<.57&&D(a.p,p)<D(a.p,actors[i].p)-1e-6));
 const blocked=!!blocker;
 for(const a of actors){a.groupDrivenTick=s.tick;a.path=[dest[pair.ids.indexOf(a.id)]];a.task='stroll';a.interactionTask='stroll';a.mode=blocked?'yield':'walk';a.actualSpeed=0;a.speed=0;if(blocked)a.gaitWeight+=(0-a.gaitWeight)*Math.min(1,dt*9);}
 if(blocked){
  pair.blocked=(pair.blocked||0)+dt;
  if(pair.blocked>.55&&s.time>=(pair.courtesyAt||0)){
   // Ask the neighbour directly in the way. Do not send someone else
   // into the second lane while the first companion is making room.
   const corridor=pair.route.slice(pair.at).flat().map(n=>nav.nodes[n]);
   makeRoom(s,nav,{id:'umbrella_pair',p:actors[0].p,passage:corridor,blockingId:blocker.id},blocker.p);
   pair.courtesyAt=s.time+1;
  }
  // End the stroll face to face on the last piece of free paving. Never
  // slide through a child or keep a greeting pending behind a stopped group.
  if(pair.blocked>(pair.at>=5?1.65:4.25)){
   pair.done=true;pair.gracefulStop=true;
   actors.forEach((a,i)=>{
    const here=pair.route.slice(0,pair.at+1).map(r=>r[i]).reduce((u,v)=>D(a.p,nav.nodes[v])<D(a.p,nav.nodes[u])?v:u);
    a.node=here;a.path=[];a.mode='idle';a.target=null;
    jobs[i].context.destinationNode=here;
    jobs[i].context.look=actors[1-i].p.slice();
    a.interactionStand=a.p.slice();
   });
  }
  return;
 }
 pair.blocked=0;
 for(let i=0;i<actors.length;i++){const a=actors[i],p=candidate[i],travel=D(a.p,p),yaw=Math.atan2(target[i][1]-a.p[1],target[i][0]-a.p[0])+Math.PI/2;a.yaw+=Math.max(-dt*2.2,Math.min(dt*2.2,Math.atan2(Math.sin(yaw-a.yaw),Math.cos(yaw-a.yaw))));a.p=p;a.walked+=travel;a.actualSpeed=travel/dt;a.speed=a.actualSpeed;a.gaitWeight+=(Math.min(1,travel/dt/.42)-a.gaitWeight)*Math.min(1,dt*7);a.node=dest[i];s.residents[a.id].activity='stroll';}
 if(dist<.03||amount===1){pair.at++;if(pair.at>=pair.route.length){pair.done=true;for(let i=0;i<actors.length;i++){const a=actors[i];a.node=dest[i];a.path=[];a.mode='idle';a.actualSpeed=0;}}}
}
export function advanceCraft(s,nav,dt,request,emit){const w=ensureCraft(s);if(w.delivery?.phase==='waiting_handoff'&&!w.delivery.cancel&&(!s.sceneEvent||s.sceneEvent.phase==='release'))request({craft:'parcel'});if(w.background?.craftComplete&&s.time>w.background.until||w.background?.phase==='closing'&&w.jobs.every(j=>j.status!=='running'))w.background=null;const wetCloth=w.props.some(p=>p.type==='cloth'&&p.location==='hung'&&rainingAt(s,p.anchor));if(wetCloth&&!w.background&&w.jobs.every(j=>j.status!=='running')&&(!s.sceneEvent||['rain','snow'].includes(s.sceneEvent.kind)||s.sceneEvent.phase==='release'))w.background={id:'laundry-rain-'+s.tick,kind:'laundry_collect',phase:'active',started:s.time,until:s.time+110,slots:{},protectedIds:[]};let e=w.background||s.sceneEvent;if(w.background&&s.time>w.background.until&&!w.background.craftComplete){w.background.phase='closing';}if(e&&CRAFT_KINDS.has(e.kind)&&['gather','active'].includes(e.phase)&&!e.craftStarted)startCraft(s,nav,e,emit);const live=e?.id===w.eventId&&['gather','active'].includes(e.phase);w.steamer+=(Number(live&&w.steamerTarget)-w.steamer)*Math.min(1,dt*2);
 for(const j of w.jobs){if(j.status!=='running'){if(!live)release(s,j,e);continue;}const current=interactionStep(j);if(current?.propIndex!==undefined&&j.context.props?.[current.propIndex]){j.prop=j.context.props[current.propIndex];j.context.destinationNode=j.context.nodes[current.propIndex];j.context.anchor=craftProp(s,j.prop).anchor.slice();j.context.look=j.context.anchor.slice();}const p=craftProp(s,j.prop),a=s.actors.find(a=>a.id===j.actor),active=live&&!e.protectedIds?.includes(j.actor);
  if(!active){j.cancelClock=(j.cancelClock||0)+dt;j.cancelledPose='pack';if(j.cancelClock>=(e?.next?.wish ? .40 : 2.5)){for(const prop of w.props)if(prop.owner===j.actor&&['hand','supply'].includes(prop.location)&&prop.id!==w.delivery?.prop){prop.location='stored';prop.retireAt=s.time;}j.status='cancelled';release(s,j,e);}continue;}
  advanceInteraction(j,dt,{
   poseRate:s.inputSession?.phase==='running'&&s.inputSession.leadSettledAt==null&&s.inputSession.sceneId===e?.id?1.3:1,
   condition(key){const other=w.jobs.find(x=>x.actor===j.context.partner),b=s.actors.find(a=>a.id===j.context.partner);if(key==='has_second')return (j.context.props?.length||0)>1;if(key==='preceding')return !j.context.afterActor||w.jobs.find(x=>x.actor===j.context.afterActor)?.status==='done';if(key==='occupied')return j.context.occupied;if(key==='leaves_spread')return (j.context.gatherStart||0)<.95;if(key==='recipient')return !!other&&(other.context.fixed||b?.node===other.context.supplyNode&&!b.path.length||b?.node===other.context.destinationNode&&!b.path.length);if(key==='lender')return !!other&&interactionStep(other)?.action==='receive';if(key==='received'||key==='returned')return p?.owner===j.actor&&p.location==='hand';return true;},
   enter(step){if(j.recipe==='company_companion'&&step.action==='welcome'){const other=s.actors.find(a=>a.id===j.context.partner);if(other){j.context.look=other.p.slice();j.context.supplyLook=other.p.slice();}}if(step.target)j.context.station=step.target;if(step.action==='open')w.steamerTarget=1;if(step.action==='pair_walk'&&a){e.slots[a.id]=a.node;a.path=[];a.mode='idle';return;}lock(s,j,e,step.target||j.context.station||'destination');},
   move(target){if(interactionStep(j)?.action!=='pair_walk')lock(s,j,e,target);},
   arrived(target){
    if(interactionStep(j)?.action==='pair_walk')return !!w.pair?.done;
    if(j.context.fixed)return true;
    if(!a)return false;
    const goal=j.context[target+'Node'],spot=nav.nodes[goal];
    if(!spot)return false;
    const gap=D(a.p,spot);
    // Neighbours may meet a fraction of a paving stone to one side.
    // Keep their actual feet there instead of fighting over the exact centre.
    const sideBySide=w.pair&&target==='supply';
    if(j.recipe==='sweep_leaves'&&target==='destination'&&Math.abs(spot[2]-a.p[2])<.08&&
      gap<.53&&D(a.p,w.leaves[j.context.patch].center)<.97&&s.time-(a.crowd?.goalProgressAt??s.time)>1.12){
     const stone=nearest(nav,a.p);
     if(stone!==undefined){
      j.context.destinationNode=stone;e.slots[a.id]=stone;a.reservation=stone;
      a.interactionStand=a.p.slice();a.node=stone;a.path=[];a.mode='idle';a.target=null;
      a.speed=a.actualSpeed=0;a.crowdV=[0,0];a.interactionTask='inspect';return true;
     }
    }
    const guest=['tea_guest','snack_guest'].includes(j.recipe);
    if((sideBySide||guest)&&a.crowd?.goal===goal&&Math.abs(spot[2]-a.p[2])<.08){
     const pause=s.time-(a.crowd.goalProgressAt??s.time);
     const counterGap=guest?D(a.p,CRAFT_PLACES.tea.cup):Infinity;
     const byCounter=guest&&pause>.82&&
      (gap<.529&&counterGap<1.09||gap<.80&&counterGap<.84);
     const near=byCounter||gap<(sideBySide?.24:.18)&&(a.mode==='yield'||pause>.46);
     const friend=sideBySide&&pause>1.15&&s.actors.find(b=>b.id===j.context.partner);
     const callDistance=j.recipe==='company_companion'?1.54:1.02;
     const stalledStroll=j.recipe==='company_companion'&&pause>2.45;
     const together=friend&&gap<(stalledStroll?1.26:.86)&&D(a.p,friend.p)<callDistance&&D(a.p,friend.p)>(j.recipe==='company_companion'?.47:.53)&&
      Math.abs(a.p[2]-friend.p[2])<.08&&D(a.p,nav.nodes[w.pair.route[1][j.context.routeSide]])<(stalledStroll?1.45:1.10);
     if(near||together){
      const stone=gap>.14?nearest(nav,a.p):goal;
      if(stone===undefined)return false;
      j.context[target+'Node']=stone;e.slots[a.id]=stone;a.reservation=stone;
      a.interactionStand=a.p.slice();a.node=stone;a.path=[];a.mode='idle';a.target=null;
      a.speed=a.actualSpeed=0;a.crowdV=[0,0];a.interactionTask='inspect';return true;
     }
    }
    return a.node===goal&&!a.path.length&&a.mode==='idle'&&gap<.10;
   },
   commit(step){
    if(step.action==='take'&&p){p.owner=j.actor;p.location='hand';}
    if(step.action==='offer'&&p&&j.context.partner){p.owner=j.context.partner;p.location='hand';p.transferAt=s.time;}
    if(step.action==='unfold'&&p)p.open=1;if(step.action==='close'){if(p?.type==='umbrella')p.open=0;else w.steamerTarget=0;}
    if(step.action==='hang'&&p){p.location='hung';p.open=1;p.anchor=j.context.anchor.slice();}
    if(step.action==='collect'){
     if(j.recipe==='sweep_leaves'){const patch=w.leaves[j.context.patch];patch.collected=true;patch.amount=0;p.location='placed';p.anchor=j.context.anchor.slice();const basket=addCraftProp(s,'leaf_basket',j.actor,j.context.anchor,{location:'hand'});j.context.basket=basket.id;}
     else{const old=j.context.oldProp?craftProp(s,j.context.oldProp):p;if(old){old.owner=j.actor;old.location='hand';old.side=j.context.oldProp?'right':'left';}}
    }
    if(step.action==='fold'&&p)p.open=0;
    if(step.action==='stow'){const old=j.context.basket?craftProp(s,j.context.basket):j.context.oldProp?craftProp(s,j.context.oldProp):p;if(j.context.basket&&p){p.location='stored';p.retireAt=s.time;}if(old){old.location='stored';old.retireAt=s.time;w.tokens=w.tokens.filter(t=>t.prop!==old.id);}}
    if(step.action==='place'&&p){p.location=p.type==='keepsake'?'display':'placed';p.owner=j.actor;p.anchor=j.context.anchor.slice();p.placedAt=s.time;if(p.type==='keepsake'&&!w.tokens.some(t=>t.prop===p.id)){w.tokens=w.tokens.filter(t=>t.slot!==p.slot);w.tokens.push({prop:p.id,slot:p.slot,message:p.message,design:p.design,created:s.time});}}
   },finish(){j.completedAt=s.time;if(j.recipe.startsWith('umbrella_')||j.recipe==='company_companion')return;release(s,j,e);}
  });
  if(j.recipe==='sweep_leaves'&&interactionStep(j)?.action==='sweep'){w.leaves[j.context.patch].gather=(j.context.gatherStart||0)+(1-(j.context.gatherStart||0))*j.clock/6;}
 }
 if(live)advancePair(s,nav,w,dt);
 // If a scene is retired after the hand-off, resolve the same parcel
 // instead of making a later train wait forever for the old receiver.
 if(!live&&w.delivery?.phase==='handoff'&&w.jobs.every(j=>j.status!=='running')){
  const gift=craftProp(s,w.delivery.prop);
  if(gift?.location==='placed')w.delivery.phase='delivered';
  else w.delivery.cancel=true;
 }
 if(live&&e.kind==='umbrella_walk'&&w.pair?.done)w.pair.rainEnd??=s.time;
 if(live&&e.craftStarted&&w.jobs.every(j=>j.status!=='running')){if(!e.craftComplete){e.craftComplete=true;w.phase='done';w.history.push({kind:e.kind,at:s.time,completed:w.jobs.filter(j=>j.status==='done').length});w.history=w.history.slice(-16);for(const j of w.jobs)release(s,j,e);if(e.kind==='parcel_handoff'&&w.delivery)w.delivery.phase=w.delivery.cancel?'cancelled':'delivered';emit(e.kind==='company_walk'?'两位街坊聊过这一段晚风，互相道别，回到各自的日常。':CRAFT_NAMES[e.kind]+'完成，街坊收好手里的东西。');}if(e.phase==='gather'){e.phase='active';e.phaseAt=s.time;}e.until=Math.min(e.until,s.time+3);}
 for(const p of w.props)if(!live&&!['display','hung','vehicle','boarding','unloading'].includes(p.location)&&p.id!==w.delivery?.prop)p.retireAt??=s.time+8;w.props=w.props.filter(p=>!p.retireAt||s.time-p.retireAt<3);if(!live&&w.jobs.every(j=>j.status!=='running'))w.phase='idle';
}
export function validateCraft(s,nav){const w=ensureCraft(s);if(!Array.isArray(w.props)||w.props.length>40||!Array.isArray(w.jobs)||w.jobs.length>8||!Array.isArray(w.tokens)||w.tokens.length>6||!Array.isArray(w.leaves)||w.leaves.length>3||!Number.isFinite(w.steamer)||w.steamer<0||w.steamer>1)throw Error('Invalid craft state');for(const j of w.jobs)if(!INTERACTION_RECIPES[j.recipe]||!s.residents[j.actor]||!nav.nodes[j.context.supplyNode]||!nav.nodes[j.context.destinationNode]||!Number.isFinite(j.clock))throw Error('Invalid craft job');for(const p of w.props)if(!s.residents[p.owner]||!p.anchor?.every(Number.isFinite)||!Number.isFinite(p.created))throw Error('Invalid craft prop');if(new Set(w.tokens.map(t=>t.slot)).size!==w.tokens.length)throw Error('Duplicate keepsake slot');}
