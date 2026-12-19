import {stableUnit} from './cadence.mjs';
import {interactionStep} from './interaction-sequence.mjs';
import {FIREWORK_FOCUS} from './event-design.mjs';

const child=id=>['garden_child','child_runner','kite_child','child_listener'].includes(id.split('.')[1]);
const jobs=s=>[s.paperWorld,s.craftWorld,s.neighborhoodWorld].flatMap(w=>w?.jobs||[]);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function wishSpeed(s,id,ordinary){
 const e=s.sceneEvent;
 if(!e?.wish || !['active','gather'].includes(e.phase) || id==='resident.elder')return ordinary;
 if([s.neighborhoodWorld,s.craftWorld].some(w=>w?.props.some(p=>p.location==='hand'&&p.owner===id&&['tray','steamer'].includes(p.type))))return ordinary;
 return child(id)?1.1:1;
}
export function protectedNow(s,id){
 const guest=s.eventGuests?.[id];
 return ['exit','enter','turn'].includes(s.diners?.[id]?.phase) ||
  ['prepare_board','board','secure','prepare_exit','alight','close_exit'].includes(s.passengers?.[id]?.phase) ||
  (id==='resident.returning_resident'&&!!s.localWalkers?.[id]?.clip) ||
  (guest?.active&&['entry_out','entry_home','sit','prepare'].includes(guest.phase)) ||
  jobs(s).some(j=>j.actor===id&&['offer','receive'].includes(interactionStep(j)?.action));
}
export function startCurtain(s,kind,items,options){
 const q=s.inputSession;
 options??={};
 const targets=new Set(items.map(i=>i.target));
 const greeting=options.greeting||!items.length||options.scenery?.style==='salute';
 q.scoped=!!options.preserveOthers||(!greeting&&targets.size===1&&items[0]?.kind!=='macro');
 q.poseStarts=staggerStarts(s,q,false);
 q.ripple={startedAt:s.time,seed:q.id};
 const scenery={spring:'spring',festivalCloth:'reunion',welcome:'lantern',twilight:'quiet',kitchen:'market',letters:'watch'};
 const small=kind&&/^(paper_|memory_|tea_|company_|parcel_|laundry_|umbrella_|leaf_)/.test(kind);
 q.mood=greeting?'greeting':small?'watch':kind||scenery[options.scenery?.style]||
  (items.some(i=>i.target==='cloud')?'rain':items.some(i=>i.kind==='resident')?'watch':'reunion');
 q.available=Object.keys(s.residents).filter(id=>!protectedNow(s,id));
}
export function rippleFactor(s,screenFraction){
 const q=s.inputSession,r=q?.ripple;
 if(!r||q.staging?.guard.lightsUnchanged||q.staging?.guard.othersUnchanged)return 1;
 const age=s.time-r.startedAt-1.2*clamp(screenFraction,0,1);
 return 1+.60*(q.scoped ? .40 : 1)*clamp(age/.06,0,1)*clamp((.50-age)/.12,0,1);
}
function position(s,id,spaces){
 const g=s.eventGuests?.[id];
 return g?.active?g.p:s.localWalkers?.[id]?.root||s.actors.find(a=>a.id===id)?.p||spaces?.residents?.[id]?.position;
}
// Assign nearby reactions distinct 20 Hz onset ticks within the existing curtain.
export function staggerStarts(s,q,listening,spaces){
 const assigned=[];
 for(const id of Object.keys(s.residents)){
  const p=position(s,id,spaces)||s.residents[id].restPosition;
  const count=listening?7:12,first=Math.floor(stableUnit(id,q.id)*count);
  let tick=first;
  for(let i=0;i<count;i++){
   tick=(first+i)%count;
   if(!assigned.some(b=>b.tick===tick&&(!p||!b.p||Math.hypot(p[0]-b.p[0],p[1]-b.p[1])<=2)))break;
  }
  assigned.push({id,tick,p});
 }
 return Object.fromEntries(assigned.map(b=>[b.id,(listening?.15:.05)+b.tick*.05-(b.tick||!listening?.025*stableUnit(q.id,b.id):0)]));
}
export function ensemblePose(s,id,spaces){
 const q=s.inputSession;
 if(!q)return null;
 const listening=q.phase==='listening',age=s.time-(listening?q.started:q.waveAt??q.activeAt);
 if(listening?age>=4.5:!q.ripple||q.scoped||age>=3.6||!q.available.includes(id))return null;
 const stagger=stableUnit(id,q.id);
 const start=(listening?q.listenStarts:q.poseStarts)?.[id]??(listening?.15+.30*stagger:.60*stagger);
 const mood=listening?'listening':q.mood;
 const duration=listening?4.5-start:mood==='watch'?1.5:1.6+1.4*stableUnit(q.id,id);
 const t=age-start+1e-10;
 if(t<0||t>=duration||protectedNow(s,id))return null;
 const a=s.actors.find(a=>a.id===id),p=position(s,id,spaces);
 if(!p)return null;
 let focus=[p[0]+2,p[1]-10];
 if(mood==='shadow'&&q.shadowFocus)focus=q.shadowFocus;
 else if(mood==='watch'){
  const lead=jobs(s).find(j=>j.context.eventId===q.sceneId)?.actor||q.items.find(i=>i.kind==='resident')?.target;
  focus=q.watchFocus||position(s,lead,spaces);
  if(!focus||id===lead||!q.watchFocus&&Math.hypot(...p.slice(0,3).map((v,i)=>v-focus[i]))>3)return null;
 }else if(mood==='festival')focus=FIREWORK_FOCUS;
 else if(['market','supper'].includes(mood))focus=[-1.5,2.458281338];
 else if(['lantern','homecoming'].includes(mood)){
  const strings=[[-4.2,-3.845203977],[3.6,1.346341507]];
  focus=strings.sort((a,b)=>Math.hypot(a[0]-p[0],a[1]-p[1])-Math.hypot(b[0]-p[0],b[1]-p[1]))[0];
 }else if(!['listening','greeting'].includes(mood))focus=[-0.2347,-0.6956];
 const yaw=s.eventGuests?.[id]?.active?s.eventGuests[id].yaw:s.localWalkers?.[id]?.root?.[3]??a?.yaw??spaces?.residents[id]?.yaw??0;
 const angle=Math.atan2(focus[1]-p[1],focus[0]-p[0])+Math.PI/2-yaw;
 return {mood,t,duration,turn:['quiet','snow','rain'].includes(mood)?0:clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-.61,.61),body:!listening||(!s.diners?.[id]&&!s.passengers?.[id]&&id!=='resident.cyclist'&&!spaces?.residents[id]?.seated&&(!a||a.mode==='idle')),child:child(id)};
}
