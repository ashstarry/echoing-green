// Steering uses last tick's measured ground velocities, never an actor's gaze.
// People's shoulders turn before their feet stop. The usual body, lamp, rail
// and guest checks keep the final say on every proposed step.
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>(x=clamp(x),x*x*(3-2*x));
export function measureWalk(a,dt){
 const prev=a.lastGround;
 const dx=prev?a.p[0]-prev[0]:0,dy=prev?a.p[1]-prev[1]:0;
 const valid=dt>0&&dx*dx+dy*dy<(dt*2.1)**2;
 const k=1-Math.exp(-dt*14);
 a.groundX=valid?(a.groundX||0)*(1-k)+dx*k/dt:0;
 a.groundY=valid?(a.groundY||0)*(1-k)+dy*k/dt:0;
 a.lastGround=[a.p[0],a.p[1]];
}
export const priority=a=>a.interactionLock?5:a.id==='resident.elder'?4:
 a.id.includes('child')?3:a.guestReturnNode!=null?2:1;

// Only the closest impending encounter directs the gesture. Extrapolate
// for less than a second, and prefer the side with the wider opening.
export function readStreet(s,a,list,theta,pace,left,dt){
 const u=Math.cos(theta),v=Math.sin(theta);
 let danger=0,other=null,passing=0,mode='',factor=1,look=0;
 const old=a.socialPass;
 const desired=Math.max(.30,pace);
 if(left>.1)for(const b of list){
  if(b===a||Math.abs(b.p[2]-a.p[2])>.72)continue;
  const dx=b.p[0]-a.p[0],dy=b.p[1]-a.p[1];
  const ahead=dx*u+dy*v,side=u*dy-v*dx;
  if(ahead<.025||ahead>1.78||Math.abs(side)>1.40)continue;
  const vx=b.groundX||0,vy=b.groundY||0;
  const along=u*vx+v*vy,cross=u*vy-v*vx;
  const closing=desired-along;
  if(closing<.08)continue;
  const at=clamp((ahead*closing-side*cross)/(closing*closing+cross*cross+.001));
  const gap=Math.hypot(ahead-closing*at,side+cross*at);
  const radius=.23*(a.scale+b.scale)+.015;
  const urgency=ease((radius+.37-gap)/.36)*ease((1.75-ahead)/.94);
  if(urgency<.03||urgency<=danger)continue;
  danger=urgency;other=b;
  const same=old?.peer===b.id&&old.until>=s.time;
  const priorityPass=priority(b)>priority(a)||priority(b)===priority(a)&&b.id<a.id;
  const queued=along>.18&&Math.abs(cross)<.38&&Math.abs(side)<.42;
  const crossing=Math.abs(cross)>.26&&Math.abs(cross)>Math.abs(along)*.62;
  mode=queued?'follow':crossing&&priorityPass?'defer':along<-.12?'pass':'edge';
  passing=same&&old.side?old.side:Math.abs(side)>.115?-Math.sign(side):1;
  look=Math.atan2(side,ahead);
  const gapNow=Math.hypot(dx,dy)-radius;
  const front=ease((.51-gapNow)/.49);
  const brake=queued?.68:mode==='defer'?.80:mode==='pass'?.38:.58;
  factor=1-brake*urgency*front;
 }
 if(!other){if(old&&old.until<s.time)delete a.socialPass;return 1;}
 const same=old?.peer===other.id&&old.until>=s.time;
 const p=same?old:{peer:other.id,since:s.time,side:passing,weight:0};
 p.mode=mode;p.side=passing;p.until=s.time+.42;p.look=look;
 p.weight+=(danger-p.weight)*(1-Math.exp(-dt*10));
 a.socialPass=p;
 // Free-roaming schedules have authored rendezvous times. They still
 // exchange looks and turn their shoulders, without missing the rendezvous.
 return s.inputSession?.ripple&&s.inputSession.phase==='running'&&
  !s.inputSession.scoped&&(!s.setPiece||['bloom','sea'].includes(s.setPiece.kind))&&
  s.sceneEvent?.kind!=='music'?factor:1;
}

// Compare projected separation along each candidate, while allowing a
// pedestrian to turn past a neighbour or file in behind them in a queue.
export function crossingCost(a,b,dx,dy,vx,vy,gap){
 const x=vx-(b.groundX||0),y=vy-(b.groundY||0);
 const towards=dx*x+dy*y;
 if(towards<=0)return 0;
 const t=Math.min(.56,towards/(x*x+y*y+.001));
 const margin=gap+.145-Math.hypot(dx-t*x,dy-t*y);
 return Math.max(0,margin)*.36;
}

export function passingPose(s,a){
 const p=a?.socialPass;
 if(!p||s.time>=p.until||s.time<p.since||a.interactionLock||a.heldPose)return null;
 const w=p.weight*ease((p.until-s.time)/.42)*ease((s.time-p.since)/.22);
 if(w<.001)return null;
 const side=p.side||1;
 return {weight:w,turn:w*Math.max(-.5,Math.min(.5,p.look||-side*.22)),
  shoulder:side*w*(p.mode==='follow'?.075:.32),nod:w*Math.sin(Math.PI*clamp((s.time-p.since)/.73))*.18};
}
