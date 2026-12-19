import {Vector3} from 'three';
import {ARRIVAL,LEAVING} from '../roof-flight.mjs';
import {smallWish} from '../small-wish.mjs';

const ease=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
// A quick catch on the shoulders, then a lower, steady pool to read the action.
// Follow simulation time, including pause and restore. Never queue a cue.
export function castEnvelope(age){
 return ease(age/.47)*(1-.32*ease((age-1.54)/1.45))*(1-ease((age-4.45)/1.82));
}
export function createCastLight({entities,uniforms}){
 const targets=[uniforms.leadA.value,uniforms.leadB.value];
 const v=new Vector3();
 let cast=[],id=null,at=0;
 function place(who,s){
  const o=entities.get(who);if(!o||s.passengers?.[who]?.phase==='riding'||s.diners?.[who]?.phase==='inside')return false;
  for(let n=o;n;n=n.parent)if(!n.visible)return false;
  o.getWorldPosition(v);
  return Number.isFinite(v.x+v.y+v.z);
 }
 function frame(s){
  const q=s.inputSession;
  for(const p of targets)p.w=0;
  if(!q||q.phase!=='running'||q.source==='resume'||q.staging?.guard?.lightsUnchanged)return;
  if(q.id!==id){id=q.id;cast=[];at=q.activeAt;}
  const landing=q.moment==='eaves';
  const age=s.time-q.activeAt-(landing?ARRIVAL:0);
  const together=q.moment==='drizzle'&&s.craftWorld?.pair;
  if(age<0||age>8.5&&!together)return;
  if(!cast.length){
   const local=smallWish(s);
   if(age>3||!local)return;
   cast=local.ids.filter(w=>!w.startsWith('craft.')&&place(w,s)).slice(0,2);
   if(!cast.length)return;
   at=q.activeAt+(landing?ARRIVAL:0);
  }
  for(const [i,who] of cast.entries()){
   // Keep a low wash over both shoulders until the shared umbrella
   // is folded. Its first opening can come after the introductory cue.
   const late=together?.rainEnd;
   const wash=together?.ids?.includes(who)?.39*ease((age-2)/1.55)*
    (late==null?1:1-ease((s.time-late)/1.68)):0;
   const k=Math.max(wash,castEnvelope(s.time-at-i*.14)*(landing?ease((LEAVING+q.activeAt-s.time)/1.02):1));
   if(k<=.001||!place(who,s))continue;
   targets[i].set(v.x,v.y,v.z,k);
  }
 }
 return {frame,state:()=>({active:targets.some(p=>p.w>0),cast:cast.filter((_,i)=>targets[i].w>0),levels:targets.map(p=>p.w)})};
}
