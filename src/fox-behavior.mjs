import {foxArea,planRoam} from './fox-roaming.mjs';
import {foxPathPose} from './fox-path.mjs';
import {foxBicycleGap} from './fox-ground-path.mjs';
import {inviteFoxNeighbor,settleFoxMeeting,foxAudience,canGreet} from './fox-rendezvous.mjs';
import {creatureLampGap,heldStationLamps} from './lantern-scene.mjs';
import {musicRoaming} from './music-circle.mjs';
import {screenGap} from './paper-theatre.mjs';
import {SEA_LOOK} from './far-sea.mjs';
import {rainingAt} from './local-cloud.mjs';
import {stableUnit} from './cadence.mjs';
export {foxPose,FOX_PHASE_LABELS} from './fox-moves.mjs';
import {FOX_PHASE_LABELS,chooseMove} from './fox-moves.mjs';
import {tailGap2,tailRoom,approachesTail,curlSide,residentPoint,outdoors,seatedMove} from './fox-tail.mjs';

const ID='animal.garden_fox',PERSON_CLEARANCE=.38;
const GREET_ANGLE=Math.PI/4;
const D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const toward=(p,q)=>Math.atan2(p[1]-q[1],p[0]-q[0]);
const modes=new Set(['explore','sniff','look','rest','play','greet','stretch']);
const audience=s=>s.actors.filter(a=>outdoors(s,a)).map(a=>({id:a.id,p:residentPoint(s,a),actor:a}));
export function ensureFoxBehavior(s,nav=null){
 if(nav?.activities?.foxRoaming&&nav.actors?.[0]?.entry?.length)
  foxArea(musicRoaming(nav,nav.activities.foxRoaming),nav);
 const m=s.movers?.[ID];
 // The original tiny garden clip starts facing the hedge. Set the spawn
 // heading before the first presentation frame, only in a new town.
 if(m&&!s.foxBehavior&&!s.tick)Object.assign(m,{yaw:0,speed:0,strideWeight:0});
 return s.foxBehavior??={phase:'look',clock:0,duration:.4,cycle:0,path:[],at:0,velocity:0,blocked:0,neighbor:null,command:null,
  seenControl:null,completedControl:null,completed:0,suspended:false,reacted:false};
}
function gap(dx,dy,c,n){
 const u=dx*c+dy*n,v=-dx*n+dy*c,t=u-clamp(u,-.70,.72);
 return t*t+v*v;
}
export function separation(p,yaw,q){return Math.sqrt(gap(q[0]-p[0],q[1]-p[1],Math.cos(yaw),Math.sin(yaw)));}
export function foxBlocksStep(fox,from,to,clearance=PERSON_CLEARANCE){
 if(!fox||Math.abs(fox.p[2]-to[2])>=1||D(fox.p,to)>=5.2)return false;
 if(fox.turning&&D(to,fox.turning)<1.215&&D(to,fox.turning)<D(from,fox.turning)-1e-6)return true;
 if(approachesTail(fox,from,to))return true;
 // Give a moving fox's committed turn the same right of way as its
 // present body. A neighbour inside the berth can always walk out.
 for(const q of fox.berth||[]){
  if(Math.abs(q.p[0]-to[0])>1.22||Math.abs(q.p[1]-to[1])>1.22)continue;
  if(approachesTail(q,from,to,true))return true;
  const g=separation(q.p,q.yaw,to);
  if(g<.495&&g<separation(q.p,q.yaw,from)-1e-6)return true;
 }
 const after=separation(fox.p,fox.yaw,to);
 return after<clearance&&after<separation(fox.p,fox.yaw,from)-1e-6;
}
function random(f){return stableUnit(f.salt,f.draw++);}
function pause(f,phase,duration,neighbor=null){
 Object.assign(f,{phase,clock:0,duration,neighbor,route:null,velocity:0,routeDistance:0});
}
function settle(m,f,dt){
 m.speed=0;m.strideWeight*=Math.exp(-dt*10);m.intent=f.phase;f.velocity=0;
}
function holdRest(s,m,f,ps,duration){
 // A scripted guest can bypass the ordinary walker reservation. Release
 // before trying the other side, even if the rest command is still held.
 if(m.tailSide&&!tailRoom(m,ps,m.tailSide,s)){
  delete m.tailSide;
  f.restRetry=s.time+.6;
 }
 if(!m.tailSide&&s.time>=(f.restRetry||0))m.tailSide=curlSide(m,ps,s);
 const pose=m.tailSide?'rest':'look';
 if(f.phase!==pose)pause(f,pose,duration);
}
function start(f,route,goalMode){
 Object.assign(f,{failedPlans:0,route,routeDistance:0,goalMode,phase:'walk',clock:0,blocked:0,neighbor:null});
}
const gathering=s=>['gather','active','closing'].includes(s.sceneEvent?.phase)||!!s.setPiece;
function obstacles(s,m,ps,margin){
 const bike=s.movers['bicycle.street_bicycle'],lamps=heldStationLamps(s),stage=s.setPiece?.theatre;
 const others=ps.filter(a=>Math.abs(a.p[2]-m.p[2])<1&&D(m.p,a.p)<8).map(a=>{
  const limit=Math.min(margin,separation(m.p,m.yaw,a.p)+1e-8);
  return [a.p[0],a.p[1],Math.max(.38,limit-1e-7)**2];
 });
 return (x,y,c,n)=>{
  for(let i=0;i<others.length;i++){
   const a=others[i],dx=a[0]-x,dy=a[1]-y;
   if(Math.abs(dx)<1.4&&Math.abs(dy)<1.4&&
      (gap(dx,dy,c,n)<a[2]||tailGap2(dx,dy,c,n)<0))return false;
  }
  if(bike&&Math.abs(x-bike.p[0])<1.45&&Math.abs(y-bike.p[1])<1.45&&foxBicycleGap([x,y],bike)<.58)return false;
  if(stage&&screenGap(stage,[x,y])<Math.min(1.45,screenGap(stage,m.p)))return false;
  for(const b of lamps)if(Math.abs(b.p[0]-x)<2&&Math.abs(b.p[1]-y)<2&&
   creatureLampGap(ID,{p:[x,y,m.p[2]],yaw:Math.atan2(n,c)},b)<Math.min(.46,creatureLampGap(ID,m,b)))return false;
  return true;
 };
}
function friends(s,m,f,ps){
 return ps.filter(a=>canGreet(f,a.id)&&Math.abs(a.p[2]-m.p[2])<.65&&!a.actor.interactionLock&&
  !a.id.includes('vendor')&&!s.residentActions?.[a.id]?.requested)
  .map(a=>({...a,d:D(m.p,a.p),angle:Math.abs(delta(m.yaw,toward(m.p,a.p)))}))
  .sort((a,b)=>a.d+.75*a.angle-b.d-.75*b.angle);
}
function greet(s,f,a,requestGesture,explicit,side){
 s.movers[ID].tailSide=side;
 pause(f,'greet',explicit?3.6:2.55,a.id);f.greeted=true;f.reacted=false;
 if(s.objectControls?.[ID]?.preserveOthers||s.inputSession?.staging?.guard?.othersUnchanged)return;
 if(explicit)settleFoxMeeting(s,a);
 requestGesture(a.id,'greet');f.reacted=true;
}
function enteringMusic(s,ps){
 return s.musicCircle?.phase==='listen'&&ps.some(a=>
  ['resident.child_runner','resident.garden_child'].includes(a.id)&&
  !s.sceneEvent?.musicStanding?.[a.id]&&a.p[0]<-1.6&&a.p[1]>-.6);
}
function destination(s,m,f,area,ps){
 const music=s.musicCircle;
 if(music?.phase==='approach')return [-3.04,.38];
 if(music?.phase==='listen')return random(f)<.5?[-3.6,.8]:[-2.49,.07];
 if(f.command==='greet'){
  const target=f.meetingPoint||friends(s,m,f,ps).filter(a=>a.d>2.4&&a.d<6)[0]?.p;
  if(target)return target;
 }
 if(s.setPiece?.drum){
  const center=s.setPiece.drum;
  return area.points.reduce((a,b)=>D(a,center)>D(b,center)?a:b);
 }
 const wet=rainingAt(s,m.p),leaf=s.craftWorld?.leaves?.find(p=>!p.collected&&f.lastLeaf!==p.id&&D(p.center,m.p)<3.5);
 if(leaf&&!wet){f.lastLeaf=leaf.id;return leaf.center;}
 // Draw from the entire open component. Reward long trips, fresh ground
 // and a gentle departure. Revisit both lobes of the plaza via its north rim.
 let best=-Infinity,goal=m.p;
 for(let i=0;i<48;i++){
  const p=area.points[Math.floor(random(f)*area.points.length)],d=D(p,m.p);
  const side=Math.abs(delta(m.yaw,toward(m.p,p)));
  let score=Math.min(d,5)-.48*side+random(f)*1.9;
  for(const q of f.recentStops||[])score-=Math.max(0,2.15-D(q,p));
  if(wet&&rainingAt(s,p))score-=2;
  if(gathering(s))for(const a of ps)score-=Math.max(0,1.15-D(a.p,p))*2;
  if(score>best){best=score;goal=p;}
 }
 return goal;
}
function steer(m,goal){
 // Look around the lantern planter instead of aiming through its centre.
 if(goal[0]<-.75&&m.p[0]>1.45&&m.p[1]<1.58)return [1.18,2.18];
 if(goal[0]>1.4&&m.p[0]<-.7&&m.p[1]<1.48)return [-.32,2.22];
 if(goal[1]<1&&goal[0]>1.5&&m.p[0]<1.46)return [1.84,1.59];
 return goal;
}
function outing(s,m,f,area,ps,mode='explore'){
 if(!area.points.length)return null;
 if(!f.target||D(f.target,m.p)<1.45||f.legs>=3||f.failedPlans){
  f.target=destination(s,m,f,area,ps).slice(0,2);f.legs=0;
 }
 let goal=mode==='sea'?SEA_LOOK:steer(m,f.target);
 // The station messenger crosses the garden to hand off the parcel.
 // Leave that approach to the courier and favour the west plaza.
 if(!f.command&&enteringMusic(s,ps)){
  // A child from the west needs the gap beside the tree to reach the
  // performer. Clear that entrance along the north rim until they arrive.
  goal=[-.1,2.4];
 }
 if(!f.command&&s.craftWorld?.delivery&&!['delivered','cancelled'].includes(s.craftWorld.delivery.phase))
  goal=steer(m,[-3.2,.55]);
 const music=s.musicCircle?.phase==='approach'&&mode==='explore';
 const span=mode==='pounce'?2:mode==='sea'?6:mode==='greet'?10:music?15:8+Math.floor(random(f)*4);
 const face=mode==='sea'||mode==='greet'?q=>toward([q.x,q.y],goal):null;
 let selected=null,score=-Infinity;
 for(const margin of (music?[.43,.392]:[.56,.416,.392])){
  const route=planRoam(area,m,goal,obstacles(s,m,ps,margin),{span,face,bias:f.bend||0,turnStart:f.turnStart,faceLimit:mode==='sea'?1.05:Infinity,breadth:margin<.4?48:music?36:18});
  if(!route)continue;
  const end=route.poses.at(-1),reach=D(m.p,end.p),turn=Math.abs(end.yaw-m.yaw);
 const value=reach-.22*turn-.4*D(end.p,goal)+margin;
  if(value>score){score=value;selected=route;}
  if(reach>=1.35||mode!=='explore')break;
 }
 if(!selected)return null;
 // A forward arc can still look like chasing the tail if several of
 // them wind around the same spot. Keep the recent leg starts until
 // the fox has left that patch. Break a tight circuit before starting
 // the next leg, while still at a verified, turnable stop.
 if(mode==='explore'&&!f.route){
  const trail=(f.trail||[]).filter(a=>m.distance-a.d<2.8);
  const winding=trail.some(a=>selected.poses.some(q=>
   q.d+m.distance-a.d<2.8&&Math.abs(q.yaw-a.yaw)>5.15&&D(q.p,a.p)<1.05));
  if(winding){
   f.trail=[];f.target=null;f.bend=0;f.turnStart=null;
   const move=f.lastMove==='shake'?'look':'shake';
   pause(f,move,1.35);f.lastMove=move;f.sinceMove=0;
   return true;
  }
  f.trail=[...trail,{p:m.p.slice(),yaw:m.yaw,d:m.distance}];
 }
 f.legs++;selected.run=mode==='explore'&&(music||random(f)<.26);
 start(f,selected,mode);return selected;
}
function idle(s,m,f,ps,requestGesture){
 f.cycle++;f.recentStops=[...(f.recentStops||[]),m.p.slice()].slice(-6);
 const near=friends(s,m,f,ps).find(a=>a.d<=2.1&&a.angle<GREET_ANGLE);
 const side=curlSide(m,ps,s);
 const [phase,duration]=chooseMove(f,random(f),near,gathering(s),!!side);
 f.lastMove=phase;f.sinceMove=0;f.trail=[];
 if(phase==='greet')greet(s,f,near,requestGesture,false,side);
 else{
  if(seatedMove(phase))m.tailSide=side;
  pause(f,phase,duration,phase==='wag'?near?.id:null);
 }
}
function finishCommand(f){
 f.completedControl=f.seenControl;f.completed++;f.command=null;f.audience=null;
 f.invitedNeighbor=null;f.meetingPoint=null;f.target=null;f.sinceMove=0;
 pause(f,'look',.35);
}
function command(s,m,f,c,nav){
 const key=c?c.action+':'+c.started:null;
 if(key===f.seenControl)return;
 Object.assign(f,{seenControl:key,completedControl:null,command:c?.action||null,reacted:false,greeted:false,acrossLane:false,
  invitedNeighbor:null,meetingPoint:null,audience:c?.action==='greet'?foxAudience(s.inputSession):null,
  greetingTravel:0,greetingOrigin:m.p.slice(),trail:[],target:null,blocked:0,failedPlans:0});
 pause(f,'look',0);
 if(c?.action==='greet')inviteFoxNeighbor(s,nav);
 if(c?.action==='play')pause(f,'bow',1.3);
 if(c?.action==='stretch')pause(f,'stretch',3);
}
function beginVersion(s,m,f){
 f.salt??='fox-'+s.seed;f.draw??=0;f.sinceMove??=0;
 if(f.motionVersion===3)return;
 f.motionVersion=3;f.promenade=true;f.path=[];f.suspended=false;f.wasClearing=false;
 f.target=null;f.route=null;delete m.stageWalk;delete m.eventHome;
 if(f.phase==='walk')pause(f,'look',.3);
 if(f.command==='greet'&&!f.greeted)f.seenControl=null;
}
function advanceStride(s,m,f,area,ps,dt){
 const route=f.route,left=route.length-f.routeDistance;
 const clear=obstacles(s,m,ps,.386);
 const safe=q=>area.contains(q.p)&&clear(q.p[0],q.p[1],Math.cos(q.yaw),Math.sin(q.yaw));
 // Replan before the nose reaches a crossing pedestrian. Retain current
 // velocity when changing course. The actual swept step is checked again.
 const ahead=foxPathPose(route,f.routeDistance+Math.min(.78,left));
 if((!safe(ahead)||!safe(foxPathPose(route,f.routeDistance+.34)))&&f.goalMode!=='pounce'&&s.time>=(f.replanAt||0)){
  f.replanAt=s.time+.35;
  if(outing(s,m,f,area,ps,f.goalMode))return advanceStride(s,m,f,area,ps,dt);
 }
 const top=f.goalMode==='greet'?.81:route.run?1.36:1.03;
 const stopping=f.goalMode==='pounce'||f.goalMode==='sea'||f.sinceMove+left>=4.8&&f.command!=='greet';
 let wanted=Math.min(top,Math.sqrt(3.25*left+(stopping?0:.25)));
 for(let i=0;i<=5;i++){
  const offset=i*.08,pose=foxPathPose(route,f.routeDistance+offset);
  const limit=1.96/Math.max(.01,pose.curvature);
  wanted=Math.min(wanted,Math.sqrt(limit*limit+3.6*offset));
 }
 f.velocity+=clamp(wanted-f.velocity,-dt*2.35,dt*1.95);
 let move=Math.min(left,f.velocity*dt);
 // Divide the last few steps evenly, so a short remainder never produces
 // one near-frozen frame at the join between two travelling arcs.
 if(left<move*4)move=left/Math.max(1,Math.ceil(left/move-1e-8));
 const turn=Math.abs(foxPathPose(route,f.routeDistance+move).yaw-m.yaw);
 if(turn>dt*2.09)move*=dt*2.08/turn;
 if(left-move<.0015)move=left;
 const next=foxPathPose(route,f.routeDistance+move);
 if(!safe(next)||!safe(foxPathPose(route,f.routeDistance+.5*move))){
  f.blocked+=dt;settle(m,f,dt);m.intent='yield';
  if(f.blocked>=.15)pause(f,'look',.55);
  return;
 }
 const travel=D(m.p,next.p);
 if(!f.turnStart||D(f.turnStart.p,m.p)>1.1||Math.abs(m.yaw-f.turnStart.yaw)>5.45)
  f.turnStart={p:m.p.slice(),yaw:m.yaw};
 m.berth=[];
 const j=Math.floor((f.routeDistance+move)/.04);
 m.turning=route.disc;
 for(let i=j+2;i<route.poses.length;i+=4){
  const q=route.poses[i];
  if(q)m.berth.push(q);
 }
 f.bend=(f.bend||0)*Math.exp(-travel/2.2)+next.yaw-m.yaw;
 m.p=next.p;m.yaw=next.yaw;m.distance+=travel;f.sinceMove+=travel;f.routeDistance+=move;f.blocked=0;
 if(f.command==='greet')f.greetingTravel+=travel;
 m.speed=Math.min(1,travel/dt);m.strideWeight+=(Math.min(1,travel/dt/.42)-m.strideWeight)*(1-Math.exp(-dt*10));
 m.intent=route.run?'run':'trot';
 if(move>=left-1e-9)f.route=null;
}
export function advanceFox(s,data,dt,requestGesture=()=>{},{nav=null}={}){
 const m=s.movers?.[ID];if(!m||!data?.nodes?.length)return false;
 const f=ensureFoxBehavior(s),c=s.objectControls?.[ID],ps=audience(s);
 if(nav&&data===nav.activities.foxRoaming)data=musicRoaming(nav,data);
 const area=foxArea(data,nav);
 beginVersion(s,m,f);command(s,m,f,c,nav);f.clock+=dt;
 if(!seatedMove(f.phase))delete m.tailSide;
 else{
  // An older CP74 save may already be sitting without a reserved side.
  m.tailSide??=curlSide(m,ps,s);
  const neighbor=f.phase==='greet'&&ps.find(a=>a.id===f.neighbor);
  const left=f.phase==='greet'&&(!neighbor||Math.abs(delta(m.yaw,toward(m.p,neighbor.p)))>1.05);
  if(!m.tailSide||!tailRoom(m,ps,m.tailSide,s)||left)f.duration=Math.min(f.duration,f.clock+.42);
 }
 const held=['sniff','look','rest'].includes(c?.action)?c.action:!c&&s.animals==='rest'?'rest':null;
 if(held){
  delete m.berth;delete m.turning;
  if(held==='rest')holdRest(s,m,f,ps,30);
  else if(f.phase!==held)pause(f,held,30);
  settle(m,f,dt);return true;
 }
 const sea=!c&&s.setPiece?.kind==='sea'?s.setPiece:null;
 if(sea){
  if(f.seaFor!==sea.id){
   f.seaFor=sea.id;
   if(!outing(s,m,f,area,ps,'sea'))f.goalMode=null;
  }
  if(!f.route){
   delete m.berth;delete m.turning;
   holdRest(s,m,f,ps,1);
   settle(m,f,dt);m.intent='watch';return true;
  }
 }
 if(s.musicCircle?.phase==='approach'&&f.musicFor!==s.musicCircle.eventId&&!f.command){
  f.musicFor=s.musicCircle.eventId;f.target=null;pause(f,'look',0);
 }
 if(!f.command&&enteringMusic(s,ps)){
  // Do not reserve a future turn across a child's entrance. Let the
  // listener walk by during a pair of bounces at the clear end.
  s.musicCircle.sharedLane=true;delete m.berth;delete m.turning;
  if(f.yieldSong!==s.musicCircle.eventId&&m.p[0]>-2.48&&m.p[1]>.56){
   f.yieldSong=s.musicCircle.eventId;pause(f,'play',2.65);
  }
 }
 if(f.command==='greet'&&!f.greeted){
  const elapsed=s.time-c.started,near=friends(s,m,f,ps).filter(a=>a.angle<GREET_ANGLE);
  const reached=f.greetingTravel>=1.7&&D(m.p,f.greetingOrigin)>=1.2;
  const match=reached&&near.find(a=>a.d<1.9);
  // A named child can be on the other side of the crowd. Keep the
  // audience constraint, wave across the lane and never force passage.
  const fallback=elapsed>10.6&&(reached||f.blocked>.6||f.failedPlans>0||elapsed>14);
  const side=(match||fallback&&near.length)&&curlSide(m,ps,s);
  if(side){
   f.acrossLane=!match;greet(s,f,match||near[0],requestGesture,true,side);
  }
 }
 if(f.phase!=='walk'&&f.clock<f.duration){settle(m,f,dt);return true;}
 if(!f.route){
  if(f.command&&['greet','stretch','play'].includes(f.command)&&f.phase===f.command){
   finishCommand(f);settle(m,f,dt);return true;
  }
  if(f.phase==='bow'){
   if(!outing(s,m,f,area,ps,'pounce'))pause(f,'play',1.95);
  }else if(f.phase==='walk'&&f.goalMode==='pounce'){
   pause(f,'play',1.95);
  // Tail-safe detours can take the rest of a short song. Save the next
  // optional gesture for the listening area, as on a greeting approach.
  }else if(f.phase==='walk'&&f.command!=='greet'&&s.musicCircle?.phase!=='approach'&&f.sinceMove>=4.8){
   idle(s,m,f,ps,requestGesture);
  }else if(!outing(s,m,f,area,ps,f.command==='greet'?'greet':'explore')){
   f.failedPlans=(f.failedPlans||0)+1;pause(f,'look',.6);
  }
 }
 if(f.route)advanceStride(s,m,f,area,ps,dt);
 else settle(m,f,dt);
 if(enteringMusic(s,ps)){delete m.berth;delete m.turning;}
 return true;
}
// A CP72/73 save can put the fox on the wrong side of the cycle lane
// or nose-first in the retired one-way spur. Bind these invalid spawns
// before the first frame. Never correct positions during a simulation tick.
function migrateFox(s,nav,f){
 const m=s.movers?.[ID];if(!m||!nav?.activities?.foxRoaming)return;
 const data=musicRoaming(nav,nav.activities.foxRoaming),area=foxArea(data,nav);
 const ps=audience(s),origin=m.p;
 beginVersion(s,m,f);
 const clear=obstacles(s,m,ps,.42);
 delete m.berth;delete m.turning;
 const spots=[origin,...area.points.slice().sort((a,b)=>D(a,origin)-D(b,origin))];
 for(const p of spots){
  if(!area.contains(p))continue;
  const home=p===origin?m.yaw:toward(p,[0,1.7]);
  for(const offset of [0,.79,-.79,1.57,-1.57,2.36,-2.36,Math.PI]){
   const yaw=home+offset;
   if(!clear(p[0],p[1],Math.cos(yaw),Math.sin(yaw)))continue;
   const route=planRoam(area,{p,yaw},[0,2],clear,{span:9,breadth:16});
   if(!route||p!==origin&&D(p,route.poses.at(-1).p)<1.5)continue;
   Object.assign(m,{p:p.slice(),yaw,speed:0,strideWeight:0});
   if(D(p,origin)>.001)f.previousGround=origin.slice();
   return;
  }
 }
}
export function validateFox(s,data,nav){
 if(!s.foxBehavior)return;
 const f=s.foxBehavior;
 if(f.recentStops&&(!Array.isArray(f.recentStops)||f.recentStops.length>6||
  f.recentStops.some(p=>!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite))))throw Error('Invalid fox stops');
 if(!Object.hasOwn(FOX_PHASE_LABELS,f.phase)||![f.clock,f.duration,f.velocity,f.cycle,f.completed].every(Number.isFinite)||
  !Array.isArray(f.path)||f.path.some(i=>!Number.isInteger(i)||!data?.nodes[i])||f.command&&!modes.has(f.command))throw Error('Invalid fox behavior');
 if(f.route&&(!Number.isFinite(f.routeDistance)||!Number.isFinite(f.route.length)||f.route.poses.length>256||f.route.poses.length<2||
  f.route.poses.some(p=>!p.p.every(Number.isFinite)||!Number.isFinite(p.yaw)||!Number.isFinite(p.d))))throw Error('Invalid fox route');
 if(f.motionVersion!==3&&s.tick>0)migrateFox(s,nav,f);
}
