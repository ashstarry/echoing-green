const targets={sky:.50,shadow:.35,bon:.58,bloom:.75};
const ease=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
function remaining(p,time){
 if(p.kind==='sky'&&p.slots.length){
  const ends=p.slots.map(h=>p.start+(h.releasedAt??h.at)+h.life).sort((a,b)=>b-a);
  return Math.min(p.end, (ends[2]??ends[0])+1.8)-time;
 }
 return p.end-time;
}
export function houseFactor(s){
 const p=s.setPiece;if(!p||s.paused)return 1;
 return 1-(1-targets[p.kind])*ease((s.time-p.start)/1.2)*ease(remaining(p,s.time)/1.8);
}
export function createHouseLights(){
 let id,start,from=1,localFrom=1,value=1,local=1,sawCloud=false,thinAt;
 return {value:()=>value,local:()=>local,frame(s,inFrame){
  const p=s.setPiece;
  if(s.paused||!p&&!s.retiringPiece){id=null;local=1;return value=1;}
  if(!p){if(s.inputSession?.phase==='done'){id=null;local=1;return value=1;}return value;}
  if(id!==p.id){id=p.id;start=s.time;from=value;localFrom=local;sawCloud=false;thinAt=null;}
  if(p.kind==='sky'&&inFrame>=3)sawCloud=true;
  if(p.kind==='sky'&&sawCloud&&inFrame<3)thinAt??=s.time;
  const t=ease((s.time-start)/1.2),out=thinAt!=null?1-ease((s.time-thinAt)/1.8):ease(remaining(p,s.time)/1.8);
  value=1+(from+(targets[p.kind]-from)*t-1)*out;
  local=1+(localFrom+((p.kind==='shadow'?.5:1)-localFrom)*t-1)*out;
  return value;
 }};
}
