// Street foresight: a free walker reads the next few seconds of the street and
// adjusts early, the way people do. It bends its line around someone standing or
// coming head-on, eases off so a crossing neighbour passes in front, follows a
// slower walker, and brakes with limited deceleration. The hard clearance test in
// the walking loop stays as the last safety net.
import {headGap} from './head-scale.mjs';
import {navigationGraph} from './navigation.mjs';
import {sampleClip} from './motion.mjs';
import {priority} from './street-manners.mjs';

export const DEBUG={fresh:0,unwalk:0,near:0,slow:0,slide:0,steps:0};
const STEPS=14,GAP=.2;                       // 2.8 s of look-ahead
export const PACE={accel:1.2,brake:1.7,ease:1.3,turn:2.6};
const MARGIN=.17,MOVER_MARGIN=.3,REACH=3.5;
const DELTAS=[0,-.22,.22,-.45,.45,-.72,.72,-1.05,1.05];
const FACTORS=[1,.72,.45,.18];
const KITE=[1.9,4.1,-2.704658493,1.205341507];
// A slight bend is cheap, a sharp swerve is not: at walking pace people slow down before they turn that far.
const bend=x=>.9*Math.abs(x)+1.5*Math.max(0,Math.abs(x)-.8)**2;
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const grids=new WeakMap();
function gridOf(nav){
 let g=grids.get(nav);
 if(!g){
  let w=0,h=0;for(const n of nav.nodes){w=Math.max(w,n[3]+1);h=Math.max(h,n[4]+1);}
  const cells=new Int32Array(w*h).fill(-1);
  for(let i=0;i<nav.nodes.length;i++)cells[nav.nodes[i][3]+nav.nodes[i][4]*w]=i;
  g={w,h,cells,components:navigationGraph(nav).components};grids.set(nav,g);
 }
 return g;
}
export function cellAt(nav,x,y){
 const g=gridOf(nav),i=Math.round((x-nav.origin[0])/nav.step),j=Math.round((y-nav.origin[1])/nav.step);
 return i<0||j<0||i>=g.w||j>=g.h?-1:g.cells[i+j*g.w];
}
function walkable(nav,a,comp,x,y){
 const c=cellAt(nav,x,y);
 if(c<0||gridOf(nav).components[c]!==comp)return false;
 return a.id!=='resident.kite_child'||x>KITE[0]&&x<KITE[1]&&y>KITE[2]&&y<KITE[3];
}
// Every sample of the straight line stays on this walker's connected ground.
export function clearWalk(nav,a,from,to,reach=Infinity){
 const comp=gridOf(nav).components[a.node],dx=to[0]-from[0],dy=to[1]-from[1],L=Math.hypot(dx,dy),run=Math.min(L,reach);
 const n=Math.max(1,Math.ceil(run/.06));
 for(let k=1;k<=n;k++){const u=run*k/n/(L||1);if(!walkable(nav,a,comp,from[0]+dx*u,from[1]+dy*u))return false;}
 return true;
}
const gap=(a,b,nav)=>headGap(nav,a.id,b.id,Math.min(nav.radius*2+.035,.27*(a.scale+b.scale)+.02));
const recentlyLed=(s,b)=>b.groupDrivenTick===s.tick||b.groupDrivenTick===s.tick-1;
const pathSpeed=(s,b)=>b.mobile&&b.path?.length&&b.mode==='walk'&&!recentlyLed(s,b)?Math.max(Math.hypot(b.groundX||0,b.groundY||0),(b.speed||0)*.8):0;
// Where a walker will be at each look-ahead step: along its own route when it
// walks freely, along its measured ground velocity when something else leads it.
function forecastWalker(s,nav,b,out){
 let x=b.p[0],y=b.p[1];out[0]=x;out[1]=y;
 const v=pathSpeed(s,b);
 if(v>.06){
  let seg=b.segment,done=false;
  for(let k=1;k<=STEPS;k++){
   let left=done?0:v*GAP;
   while(left>0){
    const q=nav.nodes[b.path[seg]],dx=q[0]-x,dy=q[1]-y,L=Math.hypot(dx,dy);
    if(L<=left){x=q[0];y=q[1];left-=L;if(++seg>=b.path.length){done=true;left=0;}}
    else{x+=dx/L*left;y+=dy/L*left;left=0;}
   }
   out[2*k]=x;out[2*k+1]=y;
  }
  return v;
 }
 const gx=b.groundX||0,gy=b.groundY||0,sp=Math.hypot(gx,gy),led=sp>.08&&!(b.mobile&&b.mode==='yield');
 for(let k=1;k<=STEPS;k++){const t=led?Math.min(k*GAP,1.6):0;out[2*k]=x+gx*t;out[2*k+1]=y+gy*t;}
 return led?sp:0;
}
function gather(s,nav,a,dest,theta,pace){
 const list=[];
 for(const b of s.actors){
  if(b===a||Math.abs(b.p[2]-a.p[2])>=1.4)continue;
  const d0=Math.hypot(b.p[0]-a.p[0],b.p[1]-a.p[1]);if(d0>REACH)continue;
  const x=new Float64Array(2*STEPS+2),speed=forecastWalker(s,nav,b,x),hard=gap(a,b,nav);
  let comfort=hard+MARGIN,weight=1,headOn=false;
  if(speed<.06&&dest)comfort=Math.min(comfort,Math.max(hard+.02,Math.hypot(dest[0]-b.p[0],dest[1]-b.p[1])-.05));
  if(speed>=.12&&pathSpeed(s,b)>0){
   // Two free walkers share the work: head-on both give way, when crossing the
   // later arrival eases off, and the one in front is not disturbed by a follower.
   const bx=x[2]-x[0],by=x[3]-x[1],bl=Math.hypot(bx,by)||1,ux=Math.cos(theta),uy=Math.sin(theta),vx=bx/bl,vy=by/bl,cos=ux*vx+uy*vy;
   const rx=b.p[0]-a.p[0],ry=b.p[1]-a.p[1];
   if(cos<-.5){headOn=true;weight=.8;}
   else if(cos>.5)weight=rx*ux+ry*uy>0?1:.15;
   else{
    const det=ux*vy-uy*vx,mine=(rx*vy-ry*vx)/det,theirs=(rx*uy-ry*ux)/det;
    if(mine>0&&theirs>0){
     const lead=mine/Math.max(.2,pace)-theirs/Math.max(.2,speed);
     const giveWay=Math.abs(lead)>.3?lead>0:priority(a)!==priority(b)?priority(a)<priority(b):a.id>b.id;
     weight=giveWay?1:.3;
    }
   }
  }
  list.push({x,hard,comfort,weight,headOn,d0,moving:speed>=.06,side:headOn&&(b.avoidUntil||0)>s.time?b.avoidSide||0:0});
 }
 for(const [id,w] of Object.entries(s.localWalkers||{})){
  if(s.eventGuests?.[id]?.active||Math.abs(w.root[2]-a.p[2])>=1.4)continue;
  const d0=Math.hypot(w.root[0]-a.p[0],w.root[1]-a.p[1]);if(d0>REACH)continue;
  const x=new Float64Array(2*STEPS+2);for(let k=0;k<=STEPS;k++){x[2*k]=w.root[0];x[2*k+1]=w.root[1];}
  list.push({x,hard:.86,comfort:.86+MARGIN,weight:1,headOn:false,d0,moving:false,side:0});
 }
 for(const [id,m] of Object.entries(s.movers||{})){
  const clip=nav.activities?.clips?.[id];if(!clip||!['creature_walk','ride'].includes(clip.motion))continue;
  const d0=Math.hypot(m.p[0]-a.p[0],m.p[1]-a.p[1]);if(d0>REACH+1)continue;
  const ride=clip.motion==='ride',follows=id!=='animal.garden_fox'&&(m.speed||0)>.05&&Number.isFinite(m.clock);
  const hard=ride?nav.radius+.315:nav.radius+(clip.dynamic_clearance||clip.radius||.5)+.02;
  for(const along of ride?[-.62,0,.62]:[0]){
   const x=new Float64Array(2*STEPS+2);
   for(let k=0;k<=STEPS;k++){
    const q=k&&follows?sampleClip(clip,(m.clock+m.speed*k*GAP)%clip.duration):m;
    x[2*k]=q.p[0]+Math.cos(q.yaw)*along;x[2*k+1]=q.p[1]+Math.sin(q.yaw)*along;
   }
   list.push({x,hard,comfort:hard+MOVER_MARGIN,weight:1,headOn:false,d0:Math.hypot(x[0]-a.p[0],x[1]-a.p[1]),moving:follows,side:0});
  }
 }
 return list;
}
function ahead(nav,a,angle,speed,reach,route,out){
 // Positions of this walker at each look-ahead step, either along its route or straight along one heading.
 let x=a.p[0],y=a.p[1];out[0]=x;out[1]=y;
 if(route){
  let seg=a.segment,done=false,walked=0;
  for(let k=1;k<=STEPS;k++){
   let left=done?0:speed*GAP;
   while(left>0){
    const q=nav.nodes[a.path[seg]],dx=q[0]-x,dy=q[1]-y,L=Math.hypot(dx,dy);
    if(L<=left){x=q[0];y=q[1];left-=L;if(++seg>=a.path.length){done=true;left=0;}}
    else{x+=dx/L*left;y+=dy/L*left;left=0;}
   }
   out[2*k]=x;out[2*k+1]=y;
  }
  return;
 }
 const c=Math.cos(angle),n=Math.sin(angle);
 for(let k=1;k<=STEPS;k++){const run=Math.min(reach,speed*GAP*k);out[2*k]=x+c*run;out[2*k+1]=y+n*run;}
}
const mine=new Float64Array(2*STEPS+2),full=new Float64Array(2*STEPS+2);
function risk(list,timed,spaced){
 let total=0,worst=0;
 for(const o of list){
  const at=o.moving?timed:spaced,base=Math.min(o.comfort,o.d0);let pen=0,hit=false;
  let px=at[0]-o.x[0],py=at[1]-o.x[1];
  for(let k=1;k<=STEPS;k++){
   // Closest approach inside this step, not only at its end, so the answer does not ripple with the sampling.
   const qx=at[2*k]-o.x[2*k],qy=at[2*k+1]-o.x[2*k+1],ex=qx-px,ey=qy-py,ee=ex*ex+ey*ey,u=ee>1e-12?clamp(-(px*ex+py*ey)/ee,0,1):1;
   const dist=Math.hypot(px+ex*u,py+ey*u);px=qx;py=qy;
   if(dist>=base)continue;
   const q=(base-dist)/o.comfort*(k<=5?1:1-.6*(k-5)/(STEPS-5));
   if(q>pen)pen=q;if(k<=5&&dist<o.hard&&dist<o.d0-.01)hit=true;
  }
  total+=5*pen*o.weight+(hit?6:0);if(pen>worst)worst=pen;
 }
 return {total,worst};
}
// Where to aim: the point where the route leaves a small circle around the walker
// (a look-ahead of up to .6). The aim slides round corners instead of jumping from
// waypoint to waypoint, so corners are walked as curves. Waypoints the aim has
// passed are dropped from the route.
export function pursue(nav,a){
 const P=a.path,last=P.length-1,me=a.p,end=nav.nodes[P[last]];
 for(const L of [.6,.45,.3,.2]){
  let seg=-1,x=0,y=0;
  if(Math.hypot(end[0]-me[0],end[1]-me[1])<=L){seg=last;x=end[0];y=end[1];}
  else{
   let ax=me[0],ay=me[1];
   if(a.segment>0){const from=nav.nodes[P[a.segment-1]];ax=from[0];ay=from[1];}
   for(let i=a.segment;i<=Math.min(last,a.segment+3);i++){
    const to=nav.nodes[P[i]],dx=to[0]-ax,dy=to[1]-ay,fx=ax-me[0],fy=ay-me[1],aa=dx*dx+dy*dy;
    if(aa>1e-10){
     const b=2*(fx*dx+fy*dy),disc=b*b-4*aa*(fx*fx+fy*fy-L*L);
     if(disc>=0){const u=(-b+Math.sqrt(disc))/(2*aa);if(u>=0&&u<=1){seg=i;x=ax+dx*u;y=ay+dy*u;break;}}
    }
    ax=to[0];ay=to[1];
   }
  }
  if(seg<0)break;
  if(seg===a.segment||clearWalk(nav,a,me,[x,y])){a.segment=seg;return [x,y];}
 }
 return null;
}
// Decide this tick's travel for a free walker. Returns the step to try; the caller
// keeps every hard test on it.
export function walkStep(s,nav,a,target,d,pace,dt,lead=null){
 const comp=gridOf(nav).components[a.node],last=a.segment===a.path.length-1,next=last?null:nav.nodes[a.path[a.segment+1]];
 const facing=a.yaw-Math.PI/2,aimAt=lead||target;
 const theta=d>1e-6?Math.atan2(aimAt[1]-a.p[1],aimAt[0]-a.p[0]):facing;
 const fresh=a.courseTick!==s.tick-1;a.courseTick=s.tick;
 DEBUG.steps++;if(fresh)DEBUG.fresh++;
 let course=fresh||!Number.isFinite(a.course)?((a.speed||0)>.1?facing:theta):a.course;
 // Ease into corners and into the stop at the end of the route.
 let through=.1;
 if(next){const turn=Math.abs(wrap(Math.atan2(next[1]-target[1],next[0]-target[0])-theta));through=turn<.3?pace:turn<2?pace*Math.max(.5,Math.cos(turn*.62)):.15;}
 const cap=Math.min(pace,Math.sqrt(through*through+2*PACE.ease*d));
 const dest=nav.nodes[a.path.at(-1)];
 let remaining=d;for(let i=a.segment;i<a.path.length-1;i++){const p=nav.nodes[a.path[i]],q=nav.nodes[a.path[i+1]];remaining+=Math.hypot(q[0]-p[0],q[1]-p[1]);}
 const list=gather(s,nav,a,dest,theta,pace),onLine=clearWalk(nav,a,a.p,target,.64);
 a.lostLine=onLine?0:(a.lostLine||0)+dt;
 let delta=0,factor=1,conflict=0,unsolved=0;
 if(list.length||!onLine){
  const rel=wrap(course-theta),committed=(a.avoidUntil||0)>s.time?a.avoidSide||0:0,aim=a.avoidPick||0,locked=committed&&s.time-(a.avoidSince||0)<1;
  let best=Infinity;
  for(const dl of DELTAS){
   const angle=theta+dl,c=Math.cos(angle),n=Math.sin(angle);
   if(dl?![.16,.32,.48,.64].every(r=>r>remaining||walkable(nav,a,comp,a.p[0]+c*r,a.p[1]+n*r)):!onLine&&a.lostLine>.1)continue;
   if(locked&&Math.abs(dl)>.1&&Math.sign(dl)!==committed)continue;
   ahead(nav,a,angle,pace,remaining,!dl,full);
   for(const f of FACTORS){
    if(f<1)ahead(nav,a,angle,pace*f,remaining,!dl,mine);
    const r=risk(list,f<1?mine:full,full);
    if(!dl&&f===1)conflict=r.worst;
    let cost=r.total+bend(dl)+.25*Math.abs(dl-rel)+.3*Math.abs(dl-aim)+1.0*(1-f)+(dl>0?.03:0);
    if(Math.abs(aim)>.1&&dl*aim>0)cost-=.4;      // once bending round someone, keep to it until straight is clearly better
    if(Math.abs(dl)>.1){
     if(committed&&Math.sign(dl)!==committed)cost+=3;
     for(const o of list)if(o.side&&Math.sign(dl)!==o.side)cost+=2.5;
    }
    if(cost<best){best=cost;delta=dl;factor=f;unsolved=r.worst;}
    if(!list.some(o=>o.moving))break;       // slowing down does not open a way past people who stand
   }
  }
  // The listed headings only bracket the answer. Settle on the smallest bend that
  // keeps the comfortable gap, so the line changes smoothly while passing someone.
  if(delta){
   const at=DELTAS.indexOf(delta),score=dl=>{
    const angle=theta+dl,c=Math.cos(angle),n=Math.sin(angle);
    if(![.16,.32,.48,.64].every(r=>r>remaining||walkable(nav,a,comp,a.p[0]+c*r,a.p[1]+n*r)))return Infinity;
    ahead(nav,a,angle,pace,remaining,false,full);if(factor<1)ahead(nav,a,angle,pace*factor,remaining,false,mine);
    return risk(list,factor<1?mine:full,full).total+bend(dl)+.25*Math.abs(dl-rel)+.3*Math.abs(dl-aim);
   };
   let lo=at>2?DELTAS[at-2]:Math.sign(delta)*.02,hi=at+2<DELTAS.length?DELTAS[at+2]:delta,found=score(delta);
   for(let i=0;i<7;i++){
    const m1=lo+(hi-lo)/3,m2=hi-(hi-lo)/3,s1=score(m1),s2=score(m2);
    if(s1<=s2){hi=m2;if(s1<found){found=s1;delta=m1;}}else{lo=m1;if(s2<found){found=s2;delta=m2;}}
   }
  }
  if(Math.abs(delta)>.1){if(Math.sign(delta)!==committed){a.avoidSide=Math.sign(delta);a.avoidSince=s.time;}a.avoidUntil=s.time+1.1;}
  else if(!committed&&a.avoidSide)a.avoidSide=0;
  a.avoidPick=delta;
 }else if(a.avoidPick){a.avoidPick=0;if((a.avoidUntil||0)<=s.time)a.avoidSide=0;}
 // The bend eases in and out; it is never thrown on or off.
 const bent=a.avoidAim||0;a.avoidAim=bent+clamp(delta-bent,-(Math.abs(delta)<Math.abs(bent)?1.0:1.6)*dt,(Math.abs(delta)<Math.abs(bent)?1.0:1.6)*dt);
 const want=theta+a.avoidAim;
 if((a.speed||0)<.1)course=want;else course+=clamp(wrap(want-course)*6*dt,-PACE.turn*dt,PACE.turn*dt);
 course=wrap(course);
 // The body turns before the feet commit, as before; a sharp change of line slows the walk.
 let wish=cap*factor*Math.max(0,Math.cos(wrap(course+Math.PI/2-a.yaw)))*Math.max(.25,Math.cos(wrap(want-course)));
 // Never arrive at somebody faster than a comfortable stop allows.
 let c=Math.cos(course),n=Math.sin(course),held=false;
 // Beside someone already: step around along their clearance instead of toward them.
 for(const o of list){
  const rx=o.x[0]-a.p[0],ry=o.x[1]-a.p[1],now=Math.hypot(rx,ry);if(now>o.hard+.06||now<1e-6)continue;
  const toward=(c*rx+n*ry)/now;if(toward<=0)continue;
  const sx=c-toward*rx/now,sy=n-toward*ry/now,side=Math.hypot(sx,sy);
  if(side<.3){wish=0;held=true;continue;}
  c=sx/side;n=sy/side;wish*=side;DEBUG.slide++;
 }
 course=Math.atan2(n,c);
 for(const o of list){
  const rx=o.x[0]-a.p[0],ry=o.x[1]-a.p[1],wx=(o.x[2]-o.x[0])/GAP,wy=(o.x[3]-o.x[1])/GAP,v=Math.max(wish,.05);
  const ux=c*v-wx,uy=n*v-wy,uu=ux*ux+uy*uy;if(uu<1e-8)continue;
  const t=(rx*ux+ry*uy)/uu;if(t<=0)continue;
  const now=Math.hypot(rx,ry),reach=Math.min(o.hard+.05,Math.max(o.hard+.005,now-.02)),miss=Math.hypot(rx-ux*t,ry-uy*t);if(miss>=reach)continue;
  const u=Math.sqrt(uu),room=Math.max(0,(rx*ux+ry*uy)/u-Math.sqrt(reach*reach-miss*miss)),away=wx*c+wy*n;
  const share=away>=0?1:v/(v-away),limit=Math.sqrt(2*PACE.ease*room*share)+Math.max(0,away);
  if(limit<wish){wish=limit;if(limit<.06)held=true;}
 }
 if(factor<.3&&conflict>0)held=true;
 const speed=clamp(wish,(a.speed||0)-PACE.brake*dt,(a.speed||0)+PACE.accel*dt);
 a.speed=Math.max(0,speed);a.course=course;
 // CP72: only the end of the route is walked straight onto its point; corners stay on the curve (snapping onto each
 // corner point turned the body back and forth).
 let travel=a.speed*dt,direct=d<=travel+1e-5||(last&&d<.32)||(!lead&&d<.2);if(direct&&!last)DEBUG.near++;
 let candidate;
 if(!direct){
  candidate=[a.p[0]+c*travel,a.p[1]+n*travel,a.p[2]+(target[2]-a.p[2])*Math.min(1,travel/(d||1))];
  if(!walkable(nav,a,comp,candidate[0],candidate[1])){direct=true;DEBUG.unwalk++;}
 }
 if(direct){
  travel=Math.min(d,travel);a.course=theta;
  candidate=d<1e-7?[...target]:[a.p[0]+(target[0]-a.p[0])*travel/d,a.p[1]+(target[1]-a.p[1])*travel/d,a.p[2]+(target[2]-a.p[2])*Math.min(1,travel/(d||1))];
  // CP72: the straight step to the waypoint must stay on walkable ground too (after bending round someone the walker
  // is off the line between waypoints, and the straight way back can cut across a planter or a stall corner).
  if(travel>1e-6&&!walkable(nav,a,comp,candidate[0],candidate[1])&&walkable(nav,a,comp,a.p[0],a.p[1])){
   let found=null;
   for(const dl of [.25,-.25,.5,-.5,.8,-.8,1.1,-1.1]){const ang=theta+dl,q=[a.p[0]+Math.cos(ang)*travel,a.p[1]+Math.sin(ang)*travel];if(walkable(nav,a,comp,q[0],q[1])&&Math.hypot(target[0]-q[0],target[1]-q[1])<d){found=[q[0],q[1],candidate[2]];a.course=ang;break;}}
   if(found){candidate=found;direct=false;}
   else{candidate=[...a.p];travel=0;a.speed=0;a.lostLine=Math.max(a.lostLine||0,.7);held=true;}
  }
 }
 return {candidate,travel,direct,held:held&&a.speed<.05,course:a.course,cramped:unsolved>.3};
}
// Ground that walkers nearby are about to cross in the next couple of seconds.
// A new route keeps off it when another way exists.
export function crossedSoon(s,nav,a){
 const cells=new Set(),x=new Float64Array(2*STEPS+2);
 for(const b of s.actors){
  if(b===a||Math.abs(b.p[2]-a.p[2])>=1.4||Math.hypot(b.p[0]-a.p[0],b.p[1]-a.p[1])>4.5)continue;
  if(forecastWalker(s,nav,b,x)<.12)continue;
  const reach=gap(a,b,nav)*.9,span=Math.ceil(reach/nav.step);
  for(let k=2;k<=12;k+=2){
   const i0=Math.round((x[2*k]-nav.origin[0])/nav.step),j0=Math.round((x[2*k+1]-nav.origin[1])/nav.step);
   for(let j=j0-span;j<=j0+span;j++)for(let i=i0-span;i<=i0+span;i++){
    const g=gridOf(nav);if(i<0||j<0||i>=g.w||j>=g.h)continue;
    const cell=g.cells[i+j*g.w];if(cell<0)continue;
    const p=nav.nodes[cell];if(Math.hypot(p[0]-x[2*k],p[1]-x[2*k+1])<reach)cells.add(cell);
   }
  }
 }
 return cells;
}
