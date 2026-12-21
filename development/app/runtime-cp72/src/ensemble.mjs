import {stableUnit} from './cadence.mjs';
import {interactionStep} from './interaction-sequence.mjs';
import {FIREWORK_FOCUS} from './event-design.mjs';
import {SEA_LOOK} from './far-sea.mjs';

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
  jobs(s).some(j=>j.actor===id&&['offer','receive'].includes(interactionStep(j)?.action)) ||
  // A station lamp's carrier has a hand closed on its stick from the take to the place: no additive arm swing or
  // group gesture may move that arm away from the stick.
  jobs(s).some(j=>j.actor===id&&j.status==='running'&&['carry_lantern','return_lantern'].includes(j.recipe)&&['take','open','carry','welcome','place'].includes(interactionStep(j)?.action));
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
 const assigned=[],seed=listening?'breath':q.id;
 for(const id of Object.keys(s.residents)){
  const p=position(s,id,spaces)||s.residents[id].restPosition;
  const count=listening?7:12,first=Math.floor(stableUnit(id,seed)*count);
  let tick=first;
  for(let i=0;i<count;i++){
   tick=(first+i)%count;
   if(!assigned.some(b=>b.tick===tick&&(!p||!b.p||Math.hypot(p[0]-b.p[0],p[1]-b.p[1])<=2)))break;
  }
  assigned.push({id,tick,p});
 }
 return Object.fromEntries(assigned.map(b=>[b.id,(listening?.15:.05)+b.tick*.05-(b.tick||!listening?.025*stableUnit(seed,b.id):0)]));
}
export function ensemblePose(s,id,spaces){
 const q=s.inputSession;
 if(!q)return null;
 const bow=bowPose(s,q,id,spaces);if(bow!==undefined)return bow;
 const listening=q.phase==='listening',age=s.time-(listening?q.started:q.waveAt??q.activeAt);
 if(listening?age>=4.5:!q.ripple||q.scoped||age>=3.6||!q.available.includes(id))return null;
 const stagger=stableUnit(id,q.phase==='listening'?'breath':q.id);
 const start=(listening?q.listenStarts:q.poseStarts)?.[id]??(listening?.15+.30*stagger:.60*stagger);
 const mood=listening?'listening':q.mood;
 const duration=listening?4.5-start:mood==='watch'?1.5:1.6+1.4*stableUnit(q.id,id);
 const t=age-start+1e-10;
 if(t<0||t>=duration||protectedNow(s,id))return null;
 const a=s.actors.find(a=>a.id===id),p=position(s,id,spaces);
 if(!p)return null;
 let focus=[p[0]+2,p[1]-10];
 if(mood==='shadow'&&q.shadowFocus)focus=q.shadowFocus;
 else if(mood==='sea')focus=SEA_LOOK;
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

// VF2 bow: when a show closes, the residents who took part face the viewer and bow once (children wave).
// Not for stillness or "only this" requests. Returns undefined when the bow does not apply.
export const BOW_DURATION=1.5;
export function bowCast(s,q){
 const ids=new Set();
 for(const p of [s.setPiece,s.retiringPiece])if(p&&String(p.id).startsWith(q.id))for(const h of p.slots||[])if(h?.id)ids.add(h.id);
 const e=s.sceneEvent;if(e&&q.sceneId&&e.id===q.sceneId)for(const id of Object.keys({...e.slots,...e.returnSlots}))ids.add(id);
 if(e&&q.sceneId===e.id){
  for(const g of Object.values(s.eventGuests||{}))if(g.active&&g.eventId===e.id)ids.add(g.id);
  if(s.cueSheet?.id===e.id)for(const c of s.cueSheet.cast)if(c.slot||c.role==='lead')ids.add(c.id);
 }
 for(const i of q.items||[])if(i.kind==='resident')ids.add(i.target);
 for(const w of [s.paperWorld,s.craftWorld,s.neighborhoodWorld])if(w&&q.sceneId&&w.eventId===q.sceneId)for(const j of w.jobs||[])if(j.actor)ids.add(j.actor);
 return ids;
}
// Snapshot the participants before closing releases their stage slots.
export function startBow(s,q){
 const st=q?.staging;
 if(!st||!st.show&&!st.precise?.length||st.show==='stillness'||st.guard?.othersUnchanged||q.bow)return;
 const cast=[...bowCast(s,q)];
 const standing=cast.filter(id=>{
  const a=s.actors.find(a=>a.id===id),g=s.eventGuests?.[id];
  return !protectedNow(s,id)&&!(a?.mode==='walk'&&a.actualSpeed>.001)&&!s.localWalkers?.[id]?.clip&&
   !(g?.seated&&!g.active)&&!(id==='resident.cyclist'||s.diners?.[id]);
 });
 for(const id of standing){
  const guest=s.eventGuests?.[id];
  if(guest?.active)guest.bowedAtEvent=guest.eventId;
 }
 q.bow={start:s.time,cast,standing};
}
export function bowHolding(s,id){
 const bow=s.inputSession?.bow;
 return !!bow&&s.time-bow.start<BOW_DURATION-1e-8&&bow.standing.includes(id);
}
export function holdBowPositions(s,dt){
 for(const id of s.inputSession?.bow?.standing||[]){
  if(!bowHolding(s,id))continue;
  const a=s.actors.find(a=>a.id===id);
  if(!a)continue;
  a.groupDrivenTick=s.tick;
  a.speed=a.actualSpeed=a.gaitWeight=0;
  a.mode='idle';
  const angle=Math.atan2(-10,2)+Math.PI/2-a.yaw;
  a.yaw+=clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-dt*3,dt*3);
 }
}
function bowPose(s,q,id,spaces){
 const bow=q.bow;
 if(!bow)return undefined;
 const t=s.time-bow.start;
 if(t<0||t>=BOW_DURATION)return undefined;
 if(!bow.cast.includes(id)||protectedNow(s,id))return null;
 const a=s.actors.find(a=>a.id===id),p=position(s,id,spaces);
 if(!p)return null;
 const yaw=s.eventGuests?.[id]?.active?s.eventGuests[id].yaw:s.localWalkers?.[id]?.root?.[3]??a?.yaw??spaces?.residents[id]?.yaw??0;
 const angle=Math.atan2(-10,2)+Math.PI/2-yaw;
 return {mood:'bow',t,duration:BOW_DURATION,walking:a?.mode==='walk',turn:clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-.61,.61),body:bow.standing.includes(id)&&(!!s.eventGuests?.[id]?.active||!spaces?.residents[id]?.seated),child:child(id)};
}
