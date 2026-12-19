import {smallWish,SMALL_HOUSE,releaseCloseUp} from './small-wish.mjs';
const targets={sky:.50,shadow:.35,bon:.58,bloom:.75,sea:.84};
const ease=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
// VF2: a small scene dims its surroundings a step further so the follow-spot pool is where the eye lands.
const activeTargets={tea:.68,paper_note:.68,homecoming:.66,music:.70,reunion:.74,rest:.64,train:.72};
const PRECISE_TARGET=.82;
function nearbyFactor(s){
 const q=s.inputSession,st=q?.staging;
 if(s.paused||!q||!['running','closing'].includes(q.phase)||st&&(st.guard.othersUnchanged||st.guard.lightsUnchanged))return 1;
 // PL5 item 6: a small wish (one to three participants or one object, staged or not) dims the house to about 0.6
 const small=smallWish(s);if(!st&&!small)return 1;
 // VF6: tea in the rain dims its surroundings one step further (the warm counter is the only warm place).
 const wet=st?.show==='tea'?Math.min(1,Math.max(s.eventWeather?.rain??0,s.weather==='rain'?1:0)):0;
 const base=st?(activeTargets[st.show]??(!st.show&&st.precise?.length?PRECISE_TARGET:1)):1;
 const target=(small?Math.min(SMALL_HOUSE,base):base)-.1*wet;
 const fade=q.phase==='closing'?1-ease((s.time-q.closingAt)/1.8):1;
 return 1+(target-1)*ease((s.time-(q.showStartsAt??q.activeAt))/1.2)*Math.min(fade,small?1-releaseCloseUp(s):1);
}
function remaining(p,time){
 if(p.kind==='sky'&&p.slots.length){
  const ends=p.slots.map(h=>p.start+(h.releasedAt??h.at)+h.life).sort((a,b)=>b-a);
  return Math.min(p.end, (ends[2]??ends[0])+1.8)-time;
 }
 return p.end-time;
}
export function houseFactor(s){
 const p=s.setPiece;if(!p||s.paused)return nearbyFactor(s);
 return 1-(1-targets[p.kind])*ease((s.time-p.start)/1.2)*ease(remaining(p,s.time)/1.8);
}
export function createHouseLights(){
 let id,start,from=1,localFrom=1,value=1,local=1,sawCloud=false,thinAt;
 return {value:()=>value,local:()=>local,frame(s,inFrame){
  const p=s.setPiece;
  if(s.paused||!p&&!s.retiringPiece){id=null;local=1;return value=nearbyFactor(s);}
  if(!p){if(s.inputSession?.phase==='done'){id=null;local=1;return value=nearbyFactor(s);}return value;}
  if(id!==p.id){id=p.id;start=s.time;from=value;localFrom=local;sawCloud=false;thinAt=null;}
  if(p.kind==='sky'&&inFrame>=3)sawCloud=true;
  if(p.kind==='sky'&&sawCloud&&inFrame<3)thinAt??=s.time;
  const t=ease((s.time-start)/1.2),out=thinAt!=null?1-ease((s.time-thinAt)/1.8):ease(remaining(p,s.time)/1.8);
  value=1+(from+(targets[p.kind]-from)*t-1)*out;
  local=1+(localFrom+((p.kind==='shadow'?.5:1)-localFrom)*t-1)*out;
  return value;
 }};
}
