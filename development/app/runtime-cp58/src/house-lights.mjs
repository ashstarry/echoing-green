const targets={sky:.50,shadow:.45,bon:.65,bloom:.75};
function ease(x){const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);}
export function houseFactor(state){
 const p=state.setPiece;
 if(state.paused||!p||!(p.kind in targets))return 1;
 return 1-(1-targets[p.kind])*ease((state.time-p.start)/1.2)*ease((p.end-state.time)/1.8);
}

// Presentation state is deliberately reconstructed when the renderer is recreated.
export function createHouseLights(){
 let id,started,value=1;
 return {value:()=>value,frame(s){
  if(s.paused||!s.setPiece){id=null;return value=1;}
  const p=s.setPiece;
  if(id!==p.id){id=p.id;started=s.time;}
  value=1-(1-houseFactor(s))*ease((s.time-started)/1.2);
  return value;
 }};
}
