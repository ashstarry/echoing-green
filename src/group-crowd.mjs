import {readStreet,crossingCost} from './street-manners.mjs';
import {foxBlocksStep} from './fox-behavior.mjs';
import {headGap} from './head-scale.mjs';
import {nearby} from './nav-nearby.mjs';
import {ringStep} from './bon-ring.mjs';
import {screenGap,theatreStep} from './paper-theatre.mjs';
import {prepareStep} from './living-motion.mjs';
import {wishSpeed} from './ensemble.mjs';
import {partnerPosition} from './plaza-conversation.mjs';
import {foxMeetingActive} from './fox-rendezvous.mjs';
import {makeRoom} from './event-travel.mjs';
import {groupPlaces} from './group-layout.mjs';
import {pathTo,navigationGraph} from './navigation.mjs';
import {moverBlocks} from './motion.mjs';
import {MUSIC_FOCUS} from './music-circle.mjs';
import {FIREWORK_FOCUS} from './event-design.mjs';
import {LANTERN_STATIONS,carriedLampAt,carriedLampDistance,holdsStationLamp,lampBlocks,lampCrowding,lampIntrusion,lampOnHook,lampPoseIntrusion,lampTender} from './lantern-scene.mjs';
const D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const patience=id=>.45+[...id].reduce((n,c)=>n+c.charCodeAt(0),0)%5*.07;
function nodeAt(nav,p){const x=Math.round((p[0]-nav.origin[0])/nav.step),y=Math.round((p[1]-nav.origin[1])/nav.step);return nav.grid[x+','+y];}
function targetOf(s,a){const g=s.eventGuests?.[a.id],e=s.sceneEvent;return (a.courtesyDestination!==undefined&&s.time<a.courtesyExpires?a.courtesyDestination:undefined)??a.interactionDestination??a.musicErrandNode??a.localRainTarget??a.guestReturnNode??a.guestStageNode??(['gather','active','closing'].includes(e?.phase)?e.slots?.[a.id]:undefined)??(g?.active&&g.phase==='hold'?g.goal:undefined);}
// Two headings. a.steerYaw is the walking heading the crowd steers with: it turns
// exactly as before, so who reaches which place and when is unchanged. a.yaw is the
// way the body faces. It ignores tiny corrections, turns at a bounded rate, and does
// not swing back the other way for TURN_DWELL seconds after it started turning one way
// (half that while walking, and not at all for a real change of direction). A short
// step aside keeps facing along the route. That is what stops the left-right-left
// wriggle of a person who is stuck: they face where they were going and wait.
const TURN_DWELL=1.2,TURN_DEAD=.07,SLOW=.22,STEP_ASIDE=.5;
const yawTo=(a,target)=>Math.atan2(target[1]-a.p[1],target[0]-a.p[0])+Math.PI/2;
// Someone holding a station lamp out at their side sweeps it round when they turn on the spot. For a big turn they
// turn whichever way keeps the lamp over open ground (walkable cells, clear of stalls and posts), even if that is the
// long way round; the choice is kept until the turn is done.
let lampNav=null;
// How bad a lamp position is while turning: touching a stall, post or the fixed scene (blocks the turn) counts much more
// than hanging out over the planting beside the walkway (only discouraged, and not at all round the hooks).
function lampBadness(q,a,yaw){let bad=(a?lampPoseIntrusion(a,a.p,yaw):lampIntrusion(q))>0?10:0;if(LANTERN_STATIONS.some(c=>D(a.p,c.stand)<1))return bad;for(const [dx,dy] of [[0,0],[.12,0],[-.12,0],[0,.12],[0,-.12]])if(nodeAt(lampNav,[q[0]+dx,q[1]+dy])===undefined)return bad+3;return bad;}
function lampTurnSign(a,error){
 const short=Math.sign(error)||1,cost=sign=>{const span=sign===short?Math.abs(error):2*Math.PI-Math.abs(error);let bad=0;for(let t=0;t<=span;t+=.08)bad+=lampBadness(carriedLampAt(a,a.p,a.yaw+sign*t),a,a.yaw+sign*t);return bad+span;};
 return cost(short)<=cost(-short)?short:-short;
}
function steer(s,a,want,dt,rate=3.2){
 let error=angle(a.yaw,want);const lamp=lampNav&&holdsStationLamp(s,a.id);
 if(!lamp||Number.isFinite(error)&&Math.abs(error)<TURN_DEAD)delete a.lampTurn;
 if(lamp&&Number.isFinite(error)&&Math.abs(error)>=TURN_DEAD){
  if(!a.lampTurn&&Math.abs(error)>.5)a.lampTurn={want,sign:lampTurnSign(a,error)};
  if(a.lampTurn&&Math.abs(angle(a.lampTurn.want,want))<.35){
   if(Math.sign(error)!==a.lampTurn.sign)error+=a.lampTurn.sign*2*Math.PI;
   a.turnVelocity=0;if(a.turnSign!==a.lampTurn.sign){a.turnSign=a.lampTurn.sign;a.turnSignAt=s.time;}
   const next=a.yaw+clamp(error*(1-Math.exp(-dt*7)),-dt*rate,dt*rate);lampTurnTo(s,a,next,dt);return;
  }
  if(a.lampTurn)delete a.lampTurn;
 }
 const sign=Math.sign(error);a.turnVelocity=0;
 if(!Number.isFinite(error)||Math.abs(error)<TURN_DEAD)return;
 const last=a.turnSign||0,slow=(a.actualSpeed||0)<SLOW;
 if(last&&sign!==last&&(slow||Math.abs(error)<.9)&&s.time-(a.turnSignAt??-Infinity)<(slow?TURN_DWELL:TURN_DWELL/2))return;
 if(sign!==last){a.turnSign=sign;a.turnSignAt=s.time;}
 const next=a.yaw+clamp(error*(1-Math.exp(-dt*7)),-dt*rate,dt*rate);
 // Never turn a held lamp into somebody or into a stall or post.
 if(lamp){lampTurnTo(s,a,next,dt);return;}
 a.yaw=next;
}
function walkHeading(a,want,dt){const error=angle(a.steerYaw,want);if(Number.isFinite(error))a.steerYaw+=clamp(error*(1-Math.exp(-dt*7)),-dt*3.2,dt*3.2);}
// A lamp tender turning on its stand to face the post goes the way round that brings the lamp still on the hook past
// its back, never across its front, where the hand is already coming up to reach for the stick.
function standTurnLook(s,a,look){
 const i=look?LANTERN_STATIONS.findIndex(c=>D(a.p,c.stand)<.4&&Math.abs(c.hook[2]-a.p[2])<1):-1;
 if(i<0||!lampOnHook(s,i)||lampTender(s,i)!==a.id){delete a.standTurn;return look;}
 const error=angle(a.yaw,yawTo(a,look));if(!Number.isFinite(error)||Math.abs(error)<.5){delete a.standTurn;return look;}
 if(!a.standTurn){const toward=angle(a.yaw,yawTo(a,LANTERN_STATIONS[i].anchor));a.standTurn=Math.sign(toward)===Math.sign(error)&&Math.abs(toward)<Math.abs(error)?-Math.sign(error):Math.sign(error);}
 const left=Math.sign(error)===a.standTurn?Math.abs(error):2*Math.PI-Math.abs(error),y=a.yaw+a.standTurn*Math.min(1.2,left);
 return [a.p[0]+Math.sin(y),a.p[1]-Math.cos(y),look[2]];
}
function turn(s,a,target,dt,rate){if(!target)return;target=standTurnLook(s,a,target);const want=yawTo(a,target);walkHeading(a,want,dt);steer(s,a,want,dt,rate);}
// CP72: sampled as finely as the walking test (lineClear) so a short cut never clips the corner of a blocked cell.
function clearSegment(nav,from,to,blocked){const a=nav.nodes[from],b=nav.nodes[to],n=Math.ceil(D(a,b)/(.22*nav.step)),graph=navigationGraph(nav);let prior=from;for(let j=1;j<=n;j++){const p=[a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n],id=nodeAt(nav,p);if(id===undefined||blocked.has(id)||id!==prior&&!graph.edges[prior].includes(id))return false;prior=id;}return true;}
function smoothRoute(nav,path,blocked){if(path.length<3)return path;const route=[path[0]];let i=0;while(i<path.length-1){let j=Math.min(path.length-1,i+14);while(j>i+1&&!clearSegment(nav,path[i],path[j],blocked))j--;route.push(path[j]);i=j;}return route;}
// Someone who could not find a step for a while (c.lampStuck seconds, at most 4) keeps only the hard lamp limits: a carrier
// may pass people (and they it) at touching distance, never closer, and never deeper into the fixed scene.
const lampHeldUp=a=>(a.crowd?.lampStuck||0)>1.2;
// Turn a lamp carrier to `next` unless the lamp would sweep into someone or into a stall or post; a turn that is held up
// counts toward the carrier being held up, like a step that is.
function lampTurnTo(s,a,next,dt){const c=a.crowd;if(lampBlocks(s,a,a.p,a.p,a.yaw,next,lampNav,lampHeldUp(a))){if(c)c.lampStuck=Math.min(4,(c.lampStuck||0)+dt/2);return;}a.yaw=next;if(c?.lampStuck)c.lampStuck=Math.max(0,c.lampStuck-dt*.5);}
export function advanceGroupCrowd(s,nav,dt){
 lampNav=nav;
 for(const a of s.actors)if(a.courtesyDestination!==undefined&&(a.foxGreetingFor?!foxMeetingActive(s,a):((['festival','market','supper','reunion','quiet'].includes(s.sceneEvent?.kind)&&['gather','active'].includes(s.sceneEvent.phase))||s.time>=a.courtesyExpires||a.courtesyArrivedAt!==null&&s.time-a.courtesyArrivedAt>.65))){delete a.courtesyDestination;delete a.foxGreetingFor;delete a.foxGreetingUntil;delete a.courtesyExpires;delete a.courtesyArrivedAt;a.detouring=false;a.reservation=null;a.path=[];a.target=null;a.taskRevision=-1;a.wait=.3;}
 const crowd=s.actors.filter(a=>a.mobile&&a.groupDrivenTick!==s.tick&&targetOf(s,a)!==undefined),graph=navigationGraph(nav);
 // CP72: a bicycle that has stopped to let people pass is passed by them (they keep clear of the bicycle itself). The
// walker used to wait for the bicycle's wider berth while the bicycle waited for the walker, and both stood for good.
const moverClear=p=>Object.entries(s.movers).every(([id,m])=>{const clip=nav.activities.clips[id];if(!['ride','creature_walk'].includes(clip.motion))return true;const yielding=clip.motion==='ride'&&m.blocked&&(m.speed||0)<.05&&(m.wait||0)>1;return !moverBlocks(p,m,clip,yielding?0:.24);});
 // Plan against actual bodies and static terrain. A nearby free point is never substituted for a queue position.
 for(const a of crowd){if(a.steerTick!==s.tick-1||!Number.isFinite(a.steerYaw))a.steerYaw=a.yaw;a.steerTick=s.tick;const goal=targetOf(s,a),target=nav.nodes[goal],g=s.eventGuests?.[a.id],e=s.sceneEvent;const home=a.guestReturnNode!==undefined;if(e?.kind==='music'&&a.crowd)a.crowd.waitFor=[];a.groupDrivenTick=s.tick;a.segment=0;a.reservation=goal;a.responseDestination=goal;a.localActionUntil=0;a.manualActivity=null;a.wait=0;a.task=foxMeetingActive(s,a)?'inspect':a.musicErrandNode!==undefined?'browse':a.interactionLock?(a.interactionTask||'inspect'):a.localRainTarget!==undefined?'shelter':home?'stroll':e?.kind==='music'?'listen':e?.kind==='quiet'?'rest':e?.kind==='festival'?'fireworks':['reunion','lantern'].includes(e?.kind)?'chat':'browse';a.lookTarget=foxMeetingActive(s,a)?[s.movers['animal.garden_fox'].p[0],s.movers['animal.garden_fox'].p[1],s.movers['animal.garden_fox'].p[2]+.45]:a.musicErrandNode!==undefined?[a.p[0],a.p[1]+1,1.4]:a.interactionLock?a.interactionLook:home?target:e?.kind==='music'?[-2.47,-1.58278,1.25]:e?.kind==='quiet'?(a.p[0]>1.8?[7.7,-1.040846673,0.7]:[-0.3,-0.5,1.4]):e?.kind==='festival'?FIREWORK_FOCUS:e?.kind==='reunion'?(partnerPosition(s,a.id)||[-0.27,-0.54,1.3]):e?.queue?.[a.id]?nav.activities.spaces.residents[e.queue[a.id].vendor].position:[-0.27,-0.54,1.3];s.residents[a.id].activity=a.task;s.residents[a.id].lookTarget=a.lookTarget;
  const cue=e?.directed&&s.cueSheet?.id===e.id&&['gather','active'].includes(e.phase)&&!home&&!a.interactionLock?s.cueSheet.cast.find(c=>c.id===a.id&&c.node===goal):null;
  if(cue&&s.setPiece&&s.time<cue.startAt){
   a.actualSpeed=0;a.speed=0;a.crowdV=[0,0];a.mode='idle';a.gaitWeight=0;continue;
  }
  if(cue&&['rain','snow'].includes(e.kind)){a.task=e.kind==='rain'?'shelter':'snow';s.residents[a.id].activity=a.task;}
  if(cue&&!e.queue?.[a.id]&&(['shadow','sea'].includes(s.setPiece?.kind)||!partnerPosition(s,a.id))){const f=cue.look||s.cueSheet.scene.focus;a.lookTarget=[f.x,f.y,target[2]+a.scale];s.residents[a.id].lookTarget=a.lookTarget;}
  if(e?.queue?.[a.id])a.workstation=e.queue[a.id].vendor;
  if(a.interactionLock&&a.interactionTask!=='stroll'&&a.interactionStand?.length===3&&a.interactionStand.every(Number.isFinite)&&D(a.p,a.interactionStand)<.4){a.path=[];a.target=null;a.mode='idle';a.actualSpeed=0;a.speed=0;a.crowdV=[0,0];a.gaitWeight+=(0-a.gaitWeight)*Math.min(1,dt*10);turn(s,a,a.lookTarget,dt);continue;}
  // A child already beside the guitarist need not circle the entire tree
  // against the incoming fox to reach a more distant audience mark.
  if(!foxMeetingActive(s,a)&&e?.kind==='music'&&e.slots?.[a.id]!==undefined&&
    (e.musicStanding?.[a.id]||D(a.p,target)<.28||D(a.p,MUSIC_FOCUS)<1.35&&nodeAt(nav,a.p)!==undefined)){e.musicStanding??={};e.musicStanding[a.id]??=a.p.slice();const n=nodeAt(nav,e.musicStanding[a.id])??goal;e.slots[a.id]=n;a.node=n;a.reservation=n;a.path=[];a.target=null;a.mode='idle';a.actualSpeed=0;a.speed=0;a.crowdV=[0,0];a.gaitWeight+=(0-a.gaitWeight)*Math.min(1,dt*10);turn(s,a,a.lookTarget,dt);continue;}

  if(D(a.p,target)<.035){if(a.courtesyDestination!==undefined&&a.courtesyArrivedAt===null)a.courtesyArrivedAt=s.time;if(a.crowdArrivedGoal!==goal){s.stats.completed++;a.crowdArrivedGoal=goal;}a.crowdV=[0,0];a.p[0]=target[0];a.p[1]=target[1];a.p[2]+=clamp(target[2]-.02*a.scale+.006-a.p[2],-dt*.5,dt*.5);a.node=goal;a.path=[];a.target=null;a.mode='idle';a.actualSpeed=0;a.speed=0;a.gaitWeight+=(0-a.gaitWeight)*Math.min(1,dt*10);turn(s,a,a.lookTarget,dt);continue;}
  a.crowd??={goal:null,route:[],at:0,blocked:0,replan:0};const c=a.crowd;
  if(c.motionRevision!==2){Object.assign(c,{motionRevision:2,route:[],yieldUntil:0,passUntil:0,passSide:0,direction:null,watchAt:s.time,watchP:a.p.slice(),watchDistance:a.walked});}
  if(c.intentKey!==(e?.id||'')+':'+home){c.intentKey=(e?.id||'')+':'+home;c.relocations=0;c.bestRemaining=D(a.p,target);c.goalProgressAt=s.time;c.direction=null;c.passUntil=0;c.watchAt=s.time;c.watchP=a.p.slice();c.watchDistance=a.walked;c.waitFor=[];}
  if(c.goal!==goal){c.bestRemaining=D(a.p,target);c.goalProgressAt=s.time;c.waitFor=[];c.direction=null;c.passUntil=0;c.watchAt=s.time;c.watchP=a.p.slice();c.watchDistance=a.walked;}
  if(D(a.p,target)<(c.bestRemaining??Infinity)-.08){c.bestRemaining=D(a.p,target);c.goalProgressAt=s.time;}
  // Tiny sideways steps can reset the ordinary blocked timer for a lamp
  // carrier without getting any closer. Count real progress along the route.
  if(a.interactionLock&&s.time-c.goalProgressAt>1.5&&holdsStationLamp(s,a.id)){
   c.lampStuck=Math.max(c.lampStuck||0,1.4);
   if(s.time>=(c.lampRoomAt||0)){
    c.passUntil=0;c.route=[];c.lampRoomAt=s.time+1.36;
    const hand=carriedLampAt(a,a.p);makeRoom(s,nav,a,[hand[0],hand[1],a.p[2]]);
   }
  }
  const settle=(face=true)=>{a.actualSpeed=0;a.speed=0;a.crowdV=[0,0];a.mode='yield';a.path=[goal];a.gaitWeight+=(0-a.gaitWeight)*Math.min(1,dt*10);a.turnVelocity=0;if(face&&Number.isFinite(c.aheadYaw))steer(s,a,c.aheadYaw,dt,1.6);};
  if(!cue&&e?.kind!=='music'&&!a.interactionLock&&a.courtesyDestination===undefined&&!home&&e&&['gather','active'].includes(e.phase)&&s.time-(c.goalProgressAt||0)>2.5&&(c.relocations||0)<1&&s.time>=(c.relocationCheckAt||0)){
   c.relocationCheckAt=s.time+1.2;
   e.placePool??=groupPlaces(nav,e.kind,s).map(({node,lane,index})=>({node,index,...(lane===undefined?{}:{lane})}));
   const start=nodeAt(nav,a.p)??a.node,blocked=new Set(nav.nodes.flatMap((p,i)=>!moverClear(p)||s.actors.some(b=>b!==a&&Math.abs(b.p[2]-p[2])<1&&D(b.p,p)<.48)?[i]:[]));blocked.delete(start);
   const available=e.placePool.filter(p=>p.node!==goal&&!blocked.has(p.node)&&Object.entries(e.slots).every(([id,n])=>id===a.id||D(nav.nodes[p.node],nav.nodes[n])>headGap(nav,a.id,id,.60))).sort((x,y)=>D(a.p,nav.nodes[x.node])-D(a.p,nav.nodes[y.node]));
   for(const place of available){const path=pathTo(nav,start,place.node,blocked);if(!path.length)continue;e.slots[a.id]=place.node;if(place.lane!==undefined)e.queue[a.id]={lane:place.lane,index:place.index,vendor:['resident.vendor_bread','resident.vendor_flower','resident.vendor_lamp'][place.lane]};c.relocations++;c.goalProgressAt=s.time;c.bestRemaining=D(a.p,nav.nodes[place.node]);c.yieldUntil=s.time+.25;c.direction=null;c.passUntil=0;c.route=[];a.reservation=place.node;a.responseDestination=place.node;settle();break;}
   if(e.slots[a.id]!==goal)continue;
  }
  if(c.waitFor?.length){
   const unchanged=c.waitGoal===goal&&c.waitFor.every(w=>{const b=s.actors.find(b=>b.id===w.id);return b&&D(b.p,w.p)<.10;});
   // The neighbour may have a permanent post (gardener, vendor). If there is
   // a real errand, route around that occupied space instead of waiting for
   // somebody who has no reason to leave. Respect seated spectators and queue slots.
   // CP72: anyone else goes round too once the person in the way has not moved for a while (they used to wait for
    // good behind a neighbour who was simply standing at their own place).
    const waited=s.time-(c.waitBegan??s.time);
    // Only when the map has a real way past them (in a one-person-wide passage he keeps waiting calmly instead).
    const wayRound=list=>{if(c.wayRoundAt!==undefined&&s.time-c.wayRoundAt<1)return c.wayRound;const from=nodeAt(nav,a.p),avoid=new Set();
     for(const w of list)nearby(nav,w.p,.5,n=>avoid.add(n));avoid.delete(from);avoid.delete(goal);
     const r=from===undefined?[]:pathTo(nav,from,goal,avoid);let len=0;for(let i=1;i<r.length;i++)len+=D(nav.nodes[r[i-1]],nav.nodes[r[i]]);
     c.wayRoundAt=s.time;c.wayRound=r.length>1&&len<Math.max(1.2,2.5*D(a.p,target));return c.wayRound;};
    const reroute=unchanged&&((a.interactionLock||home||a.courtesyDestination!==undefined)&&waited>1.35||waited>2.6&&wayRound(c.waitFor))&&D(a.p,target)>.42;
   if(reroute)c.detourUntil=s.time+3.5;
   if(unchanged&&!reroute){if((home||a.interactionLock)&&s.time>=(c.courtesyAt||0)){const obstruction=c.waitFor.map(w=>s.actors.find(b=>b.id===w.id)).filter(Boolean).sort((x,y)=>D(x.p,a.p)-D(y.p,a.p))[0];makeRoom(s,nav,a,obstruction?.p||target);c.courtesyAt=s.time+1;}settle(false);turn(s,a,a.lookTarget,dt);continue;}c.waitFor=[];c.route=[];c.direction=null;c.passUntil=0;c.watchAt=s.time;c.watchP=a.p.slice();c.watchDistance=a.walked;c.goalProgressAt=s.time;c.bestRemaining=D(a.p,target);}
  if(e?.kind!=='music'&&s.time-(c.goalProgressAt||0)>2){const partner=s.craftWorld?.jobs.find(j=>j.actor===a.id&&j.status==='running')?.context.partner;const blockers=s.actors.filter(b=>b!==a&&b.id!==partner&&Math.abs(b.p[2]-a.p[2])<1&&D(b.p,a.p)<(a.interactionLock||e?.kind==='music'?.23*(a.scale+b.scale)+.07:.86)&&(!b.mobile||!b.path.length||a.id>b.id));if(blockers.length){c.waitFor=blockers.map(b=>({id:b.id,p:b.p.slice()}));c.waitGoal=goal;c.waitBegan=s.time;settle();continue;}}
  if(s.time<c.yieldUntil){settle();continue;}
  if(s.time-c.watchAt>=.85){const progress=D(c.watchP,a.p),travel=a.walked-c.watchDistance;c.watchAt=s.time;c.watchP=a.p.slice();c.watchDistance=a.walked;if(progress<.08&&travel>.10){c.yieldUntil=s.time+patience(a.id);c.route=[];c.replan=c.yieldUntil;c.passUntil=0;c.direction=null;settle();continue;}}

  if(c.goal!==goal||!c.route.length||(c.blocked>.45||s.time-(c.progressAt||0)>1.2)&&s.time>=c.replan){
   const start=nodeAt(nav,a.p)??a.node,blocked=new Set(),lampHolder=holdsStationLamp(s,a.id);for(const other of s.actors)if(other!==a){
    // Someone holding a lamp out at the side gives people who are standing still a wide berth, so the lamp passes them.
    const r=lampHolder&&(other.actualSpeed||0)<.1?.85:
      c.detourUntil>s.time?Math.max(.50,.23*(a.scale+other.scale)+.11):.48;
    nearby(nav,other.p,r,(n,p)=>{if(Math.abs(other.p[2]-p[2])<1&&D(other.p,p)<r)blocked.add(n);});
    // And everybody else keeps out from under a carried lamp.
    if(!lampHolder&&holdsStationLamp(s,other.id)){const L=carriedLampAt(other,other.p);nearby(nav,L,.6,(n,p)=>{if(Math.abs(other.p[2]-p[2])<1&&carriedLampDistance(other,p)<.45)blocked.add(n);});}
   }
   // And from under a lamp hanging on its hook.
   if(!lampHolder)for(const [i,c] of LANTERN_STATIONS.entries())if(lampOnHook(s,i)&&lampTender(s,i)!==a.id)nearby(nav,c.anchor,.4,(n,p)=>{if(Math.abs(c.hook[2]-p[2])<1&&D(c.anchor,p)<.4)blocked.add(n);});
   for(const [id,m] of Object.entries(s.movers)){
    const clip=nav.activities.clips[id];if(!['ride','creature_walk'].includes(clip.motion))continue;
    nearby(nav,m.p,clip.motion==='ride'?1.5:.27+(clip.dynamic_clearance||clip.radius||.5),(n,p)=>{if(moverBlocks(p,m,clip,.24))blocked.add(n);});
   }
   blocked.delete(start);blocked.delete(goal);
   const theatre=s.setPiece?.theatre,hard=new Set();
   if(theatre){const min=screenGap(theatre,a.p)<1.5?0:1.5;nav.nodes.forEach((p,i)=>{if(screenGap(theatre,p)<min-.001)hard.add(i);});hard.delete(start);for(const n of hard)blocked.add(n);}
   let route=pathTo(nav,start,goal,blocked);if(!route.length)route=pathTo(nav,start,goal,hard,blocked);c.goal=goal;c.route=smoothRoute(nav,route,blocked);c.at=route.length>1?1:0;c.replan=s.time+.8;c.blocked=0;c.progressAt=s.time;c.progressDistance=D(a.p,target);
  }
  if(!c.route.length){a.mode='yield';a.path=[];a.actualSpeed=0;continue;}
  while(c.at<c.route.length-1&&D(a.p,nav.nodes[c.route[c.at]])<.18)c.at++;
  if(prepareStep(s,a,goal,nav.nodes[c.route[c.at]],dt,cue?.startAt)){a.path=c.route.slice(c.at);continue;}
  const next=nav.nodes[c.route[c.at]],yaw=Math.atan2(next[1]-a.p[1],next[0]-a.p[0]),aheadYaw=D(a.p,next)>.05?yaw+Math.PI/2:c.aheadYaw,cruise=Math.min(s.setPiece?.slots.some(h=>h.partner===a.id)&&D(a.p,target)<.7?.46:Infinity,cue?.speed??wishSpeed(s,a.id,a.courtesyDestination!==undefined?.78:e?.kind==='quiet'?.68:e?.kind==='music'?.83:a.interactionLock&&s.inputSession?.phase==='running'?1.12:1.0),Math.max(.08,D(a.p,target)*2.4)),people=s.actors.filter(b=>b!==a&&Math.abs(b.p[2]-a.p[2])<1.0&&D(b.p,a.p)<1.78);
  // Scripted pairs, passenger transfers, props and the music circle
  // already have synchronized feet or lane reservations.
  const careful=!!e?.directed&&!!a.lastGround&&!a.interactionLock&&
    !holdsStationLamp(s,a.id)&&(!s.setPiece||s.setPiece.kind==='bloom')&&e.kind!=='music'&&!home;
  const baseSpeed=cruise*(careful?readStreet(s,a,people,yaw,cruise,D(a.p,target),dt):1);
  const pass=careful&&a.socialPass?.until>s.time?a.socialPass:null;
  // A fox can have moved into the walker's wider berth since the last
  // step. Keep a hard body gap even when both positions are in that berth.
  const fox=s.movers['animal.garden_fox'];
  let best=null;
  for(const offset of [0,.30,-.30,.60,-.60,.95,-.95,1.3,-1.3,Math.PI/2,-Math.PI/2])for(const factor of [1,.55]){
   if(c.passUntil>s.time&&Math.abs(offset)>.2&&Math.sign(offset)!==c.passSide)continue;
   const theta=yaw+offset,alignment=Math.max(.08,Math.cos(theta+Math.PI/2-a.steerYaw)),velocity=[Math.cos(theta)*baseSpeed*factor*alignment,Math.sin(theta)*baseSpeed*factor*alignment],p=[a.p[0]+velocity[0]*dt,a.p[1]+velocity[1]*dt,a.p[2]],probeTime=Math.min(.22,D(a.p,next)/baseSpeed),probe=[a.p[0]+velocity[0]*probeTime,a.p[1]+velocity[1]*probeTime,a.p[2]],n=nodeAt(nav,p),nn=nodeAt(nav,probe);if(!ringStep(s.setPiece,a.id,a.p,p)||!theatreStep(s.setPiece?.theatre,a.p,p)||n===undefined||nn===undefined||graph.components[n]!==graph.components[a.node]||Math.abs(nav.nodes[n][2]-a.p[2])>.17||(!moverClear(p)&&moverClear(a.p)))continue;
   if(foxBlocksStep(fox,a.p,p,.415))continue;
   let collision=false,near=0;for(const b of people){const gap=headGap(nav,a.id,b.id,.23*(a.scale+b.scale)+.015),now=D(a.p,b.p),after=D(p,b.p),future=D(probe,[b.p[0]+(b.crowdV?.[0]||0)*.12,b.p[1]+(b.crowdV?.[1]||0)*.12]);if(after<gap&&after<now-.00001){collision=true;break;}near+=Math.max(0,.56-future)*.6;
    if(careful&&now<1.46)near+=crossingCost(a,b,b.p[0]-a.p[0],b.p[1]-a.p[1],velocity[0],velocity[1],gap);}
   // A lamp carrier's step is checked as made still facing the same way; the turn that follows is checked on its own
   // in steer (and waits if the lamp would touch something), so the two together never bring the lamp into anything.
   if(collision||lampBlocks(s,a,a.p,p,a.yaw,a.yaw,nav,lampHeldUp(a)))continue;near+=lampCrowding(s,a,probe)*.6;const continuity=c.direction===null?0:Math.abs(angle(c.direction,theta))*.035;const bias=pass&&pass.mode!=='follow'?pass.side*pass.weight*.38:0;const backstep=careful&&c.direction!=null&&Math.cos(angle(c.direction,theta))<-.1?.14:0;
   const score=D(probe,next)+backstep+Math.abs(offset-bias)*.04+(1-factor)*.04+near+continuity;if(!best||score<best.score)best={p,n,velocity,score,theta,offset};
  }
  a.path=c.route.slice(c.at);a.target=goal;if(Number.isFinite(aheadYaw))c.aheadYaw=aheadYaw;
  // (Anyone held up for a while keeps only the hard lamp limits too: a carried lamp may then pass at touching distance.)
  if(!best){c.blocked+=dt;c.lampStuck=Math.min(4,(c.lampStuck||0)+dt);if(holdsStationLamp(s,a.id)){
   // No step works facing this way: turn on the spot (steer keeps the lamp clear) to the nearest facing from which the
   // step on towards the next point is clear, then step.
   const toward=[next[0]-a.p[0],next[1]-a.p[1]],len=Math.hypot(...toward)||1,hop=Math.min(len,.06),probe=[a.p[0]+toward[0]/len*hop,a.p[1]+toward[1]/len*hop,a.p[2]];let turnTo=null;
   for(let k=1;k<=21&&turnTo===null;k++)for(const sign of [1,-1]){const y=a.yaw+sign*k*.15;if(!lampBlocks(s,a,a.p,probe,y,y,nav,lampHeldUp(a))&&!lampBlocks(s,a,a.p,a.p,a.yaw,y,nav,lampHeldUp(a))){turnTo=y;break;}}
   if(turnTo!==null){walkHeading(a,turnTo,dt);steer(s,a,turnTo,dt);c.lampTurn=turnTo;}}else c.lampTurn=null;if((home||a.interactionLock)&&c.blocked>.65&&s.time>=(c.courtesyAt||0)){makeRoom(s,nav,a,next);if(holdsStationLamp(s,a.id)){const L=carriedLampAt(a,a.p);makeRoom(s,nav,a,[L[0],L[1],a.p[2]]);}c.courtesyAt=s.time+1;}a.crowdV=[0,0];a.actualSpeed=0;a.speed=0;a.mode='yield';a.gaitWeight+=(0-a.gaitWeight)*Math.min(1,dt*8);if(Number.isFinite(c.aheadYaw)&&!Number.isFinite(c.lampTurn))steer(s,a,c.aheadYaw,dt,1.6);continue;}
  if(Math.abs(best.offset)>.2&&people.some(b=>D(b.p,a.p)<.9)&&s.time>=c.passUntil){c.passSide=Math.sign(best.offset);c.passUntil=s.time+.9;}c.direction=best.theta;
  if(c.lampStuck)c.lampStuck=Math.max(0,c.lampStuck-dt*.5);
  const moved=D(best.p,a.p),oldZ=a.p[2];a.p=best.p;a.p[2]=oldZ+clamp(nav.nodes[best.n][2]-.02*a.scale+.006-oldZ,-dt*.5,dt*.5);a.node=best.n;a.walked+=moved;a.actualSpeed=moved/dt;a.speed=a.actualSpeed;a.mode='walk';a.crowdV=best.velocity;a.gaitWeight+=(Math.min(1,a.actualSpeed/.55)-a.gaitWeight)*Math.min(1,dt*8);{const ahead=[a.p[0]+best.velocity[0],a.p[1]+best.velocity[1]];walkHeading(a,yawTo(a,ahead),dt);if(a.actualSpeed>=STEP_ASIDE||!Number.isFinite(c.aheadYaw))steer(s,a,yawTo(a,ahead),dt);else if(Number.isFinite(c.aheadYaw))steer(s,a,c.aheadYaw,dt,2.2);}c.blocked=0;if(D(a.p,target)<(c.progressDistance??Infinity)-.06){c.progressDistance=D(a.p,target);c.progressAt=s.time;}s.stats.moves++;
 }
}
