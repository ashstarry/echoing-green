import {SWALLOWS,ROOF_PASS} from './roof-flight.mjs';
import {POND_PASS} from './duck-passage.mjs';
import {momentFor} from './season-moments.mjs';
import {bookDrawer,dismissDrawer} from './wing-casting.mjs';
import {retractPiece} from './set-pieces.mjs';
import {startCurtain,staggerStarts,startBow,BOW_DURATION} from './ensemble.mjs';
import {lanternDisplay} from './lantern-scene.mjs';
import {actionAvailability} from './action-availability.mjs';
import {closeRunningEvent,requestSceneEvent,eventKind,WEATHER_TAIL} from './scene-events.mjs';
import {requestCloud} from './local-cloud.mjs';
import {interactionStep} from './interaction-sequence.mjs';
import {RESIDENT_ACTIONS} from './resident-actions.mjs';
import {PROFILES} from './community.mjs';
import {FIREWORK_BURSTS,FIREWORK_FLIGHT} from './firework-score.mjs';
const terminal=j=>['done','cancelled','failed'].includes(j.status);
export const INPUT_IDLE_SECONDS=2.8;
const stagedCrowds=new Set(['market','supper','festival','music','reunion','rain','snow','quiet','lantern']);
// An applause gesture that is still queued after a crowd has dispersed
// must not let background walking keep the input disabled indefinitely.
function curtainFinished(s,q){
 if(!q.sceneId||!stagedCrowds.has(q.expectedSceneKind)||!q.curtainSeen)return false;
 if(s.sceneEvent?.id===q.sceneId&&s.sceneEvent.phase!=='release')return false;
 if(s.sceneEvent?.next?.id===q.sceneId||s.festivalUntil>s.time||q.scoped)return false;
 if(q.items.some(i=>i.target==='journey'||i.target==='cloud'||i.target==='dining'||i.action==='ride_once'))return false;
 return ![s.paperWorld,s.neighborhoodWorld,s.craftWorld].some(w=>w?.eventId===q.sceneId&&w.jobs.some(j=>j.status==='running'));
}
// Return the tape as soon as the last bow and its light fade have finished.
// Active props, rain and the departing cast still own the stage below.
export const INPUT_EXIT_SECONDS=BOW_DURATION+.1;
export const scenePlaying=s=>['listening','running','closing'].includes(s.inputSession?.phase);
// The lead action and its camera can settle before the show is over.
// Keep the visitor's turn through the last movement and the visible exit.
// Ambient town life and people walking home afterwards do not hold the tape.
export function onStage(s,q=s.inputSession){
 if(!q?.id)return false;
 const owns=p=>p&&p.end>s.time&&(p.id===q.id||p.id?.startsWith?.(q.id+'/'));
 return !!(owns(s.setPiece)||owns(s.retiringPiece)||owns(q.accent));
}
export const inputBusy=s=>scenePlaying(s)||onStage(s);
export function beginInput(s,items=[],{source='menu',listening=false}={}){if(inputBusy(s))return{accepted:false,reason:'busy'};for(const item of items){const a=actionAvailability(s,item);if(!a.available)throw Error(a.reason);}
 for(const item of items)if(item.kind==='resident'&&RESIDENT_ACTIONS[item.action]?.pose){const a=s.actors.find(a=>a.id===item.target),r=s.residentActions[item.target];if(a?.mobile&&!s.eventGuests?.[item.target]?.active){a.path=[];a.speed=0;a.actualSpeed=0;a.wait=.2;a.mode='idle';a.reservation=a.node;a.localActionUntil=0;a.manualActivity=null;}if(r?.action&&!RESIDENT_ACTIONS[r.action]?.route&&!RESIDENT_ACTIONS[r.action]?.navTask)r.cancelRemaining=.45;}const id='input-'+s.tick+'-'+s.revision;s.inputSession={id,source,weatherAtAcceptance:s.weather,phase:listening?'listening':'running',started:s.time,activeAt:s.time,lastProgress:s.time,lastSample:s.time-.25,items:structuredClone(items),observed:{},tracked:{},progressSamples:0,requestIds:[],baseStops:s.movers?.['bicycle.street_bicycle']?.completedStops||0};if(listening)s.inputSession.listenStarts=staggerStarts(s,s.inputSession,true);return{accepted:true,id};}
export function supersedeAfterglow(s){
 const q=s.inputSession;
 if(q?.afterglow){stopOwned(s,q.afterglow,true);delete q.afterglow;}
}
export function activateInput(s,items,requestId,options={}){const q=s.inputSession;if(!q)return;
 // Keep the wet foreground alive until its successor is ready. stopOwned would
 // issue a clear-weather cancellation before the protected request takes effect.
 const keepWeather=options.plan?.staging?.guard.weatherUnchanged;
 const only=options.plan?.staging?.guard.othersUnchanged;
 if(only||keepWeather&&['rain','snow'].includes(s.sceneEvent?.kind))delete q.afterglow;
 else supersedeAfterglow(s);
 q.phase='running';q.activeAt=s.time;q.lastProgress=s.time;q.items=structuredClone(items);let kind=eventKind(Object.fromEntries(items.filter(i=>i.kind==='macro').map(i=>[i.target,i.action])));const plan=options.plan;
 if(plan?.staging){
  q.staging=plan.staging;q.replyLine=plan.summary;q.selectedPiece=plan.pieceKind;
  if(!q.staging.precise.length)kind=plan.event;
  s.wishMemory.listenHistory=[...(s.wishMemory.listenHistory||[]),q.staging.show].slice(-2);
  if(q.staging.show==='stillness'&&s.sceneEvent)closeRunningEvent(s,q.staging.guard.weatherUnchanged);
 }
 if(plan?.resolution?.musicUnchanged)q.keepMusic=true;
 q.expectedSceneKind=kind;
 if(!only)retractPiece(s);q.fallback=!!options.fallback;q.moodHint=options.mood||null;q.weatherAtAcceptance??=s.weather;if(!only)delete s.cueSheet;q.sourceText=options.sourceText||'';
 startCurtain(s,kind,items,{...options,preserveOthers:options.preserveOthers||s.intentRuntime.jobs.some(j=>j.requestId===requestId&&j.preserveOthers)});
 if(q.staging?.reading==='greeting'&&q.staging.show&&!q.staging.guard.othersUnchanged){
  q.mood='greeting';q.showStartsAt=s.time+1.2;
 }
 if(q.staging?.guard.othersUnchanged)q.scoped=true;
 if(q.staging?.show==='stillness')q.mood='quiet';
 bookDrawer(s,q,plan);
 const moment=momentFor(q);if(moment)q.moment=moment;
 if(!only&&kind==='reopen'&&plan?.resolution?.rainbow&&!q.staging?.guard?.weatherUnchanged)q.moment='rainbow';
 if(!only&&plan?.resolution?.choice==='duckCall'&&s.boatJourney?.phase==='moored')q.moment='duckCall';
 if(!only&&plan?.resolution?.choice==='eaves')q.moment='eaves';
 else if(plan?.resolution?.choice==='flock')q.scenery={style:'salute',flight:true,lamps:false,tint:false};
 else if(options.scenery)q.scenery=options.scenery;
 else if(kind==='market'&&!q.scoped&&!options.preserveOthers)q.scenery={style:'kitchen',lamps:true,tint:false};
 if(kind&&s.sceneEvent?.next?.kind===kind){q.sceneId=s.sceneEvent.next.id;q.transitionId=s.sceneEvent.id;}else if(kind&&s.sceneEvent?.kind===kind&&!['closing','release'].includes(s.sceneEvent.phase))q.sceneId=s.sceneEvent.id;if(requestId)q.requestIds.push(requestId);}
export function abortInput(s,reason='not_applied'){if(s.inputSession?.afterglow){s.inputSession=s.inputSession.afterglow;return;}if(s.inputSession){dismissDrawer(s,s.inputSession);if(s.setPiece?.id===s.inputSession.id)retractPiece(s);s.inputSession.phase='done';s.inputSession.ended=s.time;s.inputSession.outcome=reason;}}
export function runInput(s,items,run,options={}){const opened=beginInput(s,items,options);if(!opened.accepted)throw Error('小镇还在回应上一句话，请等这一段结束。');try{supersedeAfterglow(s);const result=run();if(result?.accepted===false){abortInput(s,result.reason);return result;}activateInput(s,items,result?.receipt?.id,options);return result;}catch(error){abortInput(s,'not_applied');throw error;}}
function stopOwned(s,q,replacing=false){
 dismissDrawer(s,q);
 if(q.items.some(i=>['cloud','weather'].includes(i.target))&&s.craftWorld.background?.started>=q.started-.1)s.craftWorld.background.phase='closing';
 if(q.sceneId&&s.sceneEvent?.next?.id===q.sceneId)s.sceneEvent.next=null;
 for(const j of s.intentRuntime.jobs)if(q.requestIds.includes(j.requestId)&&!terminal(j)){j.status='cancelled';j.reason='这一段互动已经收束';j.updated=s.time;}
 for(const item of q.items){if(item.kind==='resident'){const r=s.residentActions[item.target];if(r){r.queued=null;r.queuedByUser=false;if(r.action)r.cancelRemaining=.45;r.requested=false;}const a=s.actors.find(a=>a.id===item.target);if(a){a.manualActivity=null;a.activityUntil=s.time;a.localActionUntil=s.time;a.wait=Math.min(a.wait,.4);}}}
 if(q.sceneId&&s.sceneEvent?.id===q.sceneId&&s.sceneEvent.phase!=='release'){const e=s.sceneEvent;delete e.paperRepeat;delete e.craftRepeat;delete e.neighborhoodNext;e.next=null;requestSceneEvent(s,{occasion:'ordinary',weather:'clear',festival:'quiet',craft:'rest',paper:'rest',neighborhood:'rest'},()=>{});if(replacing)e.until=Math.min(e.until,s.time+2);s.festivalAuto=false;}
 for(const [name,w] of [['paper',s.paperWorld],['neighborhood',s.neighborhoodWorld],['craft',s.craftWorld]])if(w&&(w.eventId===q.sceneId||q.items.some(i=>i.kind==='macro'&&i.target===name)||name==='craft'&&q.items.some(i=>['weather','cloud'].includes(i.target))&&w.background?.started>=q.started-.1)){w.pending=null;for(const j of w.jobs||[])if(j.status==='running')j.cancelClock??=0;}
 if(q.items.some(i=>i.target==='cloud'))requestCloud(s,'rest');
 if(q.items.some(i=>i.target==='boat.pond_boat')&&s.boatJourney.phase!=='moored'&&s.objectControls['boat.pond_boat'])s.objectControls['boat.pond_boat']={...s.objectControls['boat.pond_boat'],action:'rest',target:0,started:s.time};
 if(q.items.some(i=>i.target==='animal.garden_fox')){const f=s.foxBehavior;if(f){f.command=null;f.completedControl=f.seenControl;if(f.phase==='walk'){f.route=null;f.phase='look';f.clock=0;f.duration=3;}}}
 if(q.items.some(i=>i.target==='journey')){s.trainJourney.stationHold=false;const d=s.craftWorld.delivery;if(d&&!['delivered','cancelled'].includes(d.phase))d.cancel=true;}
}
function close(s,q,outcome){if(q.phase==='closing')return;startBow(s,q);q.phase='closing';q.closingAt=s.time;q.outcome=outcome;stopOwned(s,q);}
function sample(s,q){const values={},ids=new Set(q.items.filter(i=>i.kind==='resident').map(i=>i.target)),macro=new Set(q.items.filter(i=>i.kind==='macro').map(i=>i.target));
 const put=(key,value)=>{if(Number.isFinite(value))values[key]=value;},point=(key,p)=>p?.slice(0,3).forEach((v,k)=>put(key+k,v));
 const e=s.sceneEvent;if(e&&q.expectedSceneKind===e.kind&&e.started>=q.started-.1&&!q.sceneId)q.sceneId=e.id;
 const ownScene=!!e&&e.id===q.sceneId,transition=!!e&&e.id===q.transitionId;if(ownScene||transition){if(transition&&s.time-e.phaseAt<2.6)put('transition.props',s.time-e.phaseAt);for(const id of Object.keys({...e.slots,...e.returnSlots}))ids.add(id);for(const[id,g]of Object.entries(s.eventGuests||{}))if(g.active)ids.add(id);
  if(e.kind==='festival'&&s.festivalUntil>s.time){const age=s.time-s.festivalStarted,stop=s.festivalStop===null?Infinity:s.festivalStop-s.festivalStarted;if(FIREWORK_BURSTS.some(at=>at-FIREWORK_FLIGHT<=stop&&age>=at-FIREWORK_FLIGHT&&age<at+5.8))put('firework',Math.floor(age*4));}
  for(const kind of['rain','snow','cover'])put('weather.'+kind,s.eventWeather[kind]);
 }
 if(q.moment==='ripples'&&s.pondFeeding&&s.time>=s.pondFeeding.started&&s.time<s.pondFeeding.until)put('water.rings',s.time-s.pondFeeding.started);
 if(q.moment==='eaves')for(const id of SWALLOWS)point(id,s.movers?.[id]?.p);
 if(q.moment==='duckCall')for(const id of ['animal.duck_0','animal.duck_1'])point(id,s.movers?.[id]?.p);
 if(q.scenery?.flight)for(const [id,m] of Object.entries(s.movers||{}))if(m.wishOffset)point('flight.'+id,m.wishOffset);
 if(ownScene&&e.kind==='reunion')for(const pair of e.conversations||[])put('reply.'+pair.first,Math.min(s.time-pair.since,7));
 if(q.items.some(i=>i.target==='tree.lantern_tree'&&i.action==='rustle'))for(const p of s.blossomDrift?.petals||[])if(p.born>=q.activeAt)put('fall.'+p.seed,s.time-p.born);
 if(ownScene&&e.kind==='lantern')for(let lamp=0;lamp<14;lamp++)put('lantern.'+lamp,lanternDisplay(s,lamp));
 if(ownScene)for(const a of s.actors)if((a.eventYieldUntil||0)-5>=q.started-.1&&(a.courtesyDestination!==undefined||a.detouring))ids.add(a.id);
 const pulse=s.townResponse;if(pulse&&pulse.id!=='opening'&&pulse.theme!=='opening')for(const p of pulse.pending||[])if(p.dispatched!==undefined&&p.dispatched>=q.started-.1)ids.add(p.id);
 for(const [name,w]of [['paper',s.paperWorld],['neighbor',s.neighborhoodWorld],['craft',s.craftWorld]]){
  if(!w||!(ownScene||macro.has(name==='neighbor'?'neighborhood':name)||name==='craft'&&(macro.has('weather')||macro.has('cloud'))&&w.background?.started>=q.started-.1))continue;
  for(const j of w.jobs||[]){if(j.status==='running'){ids.add(j.actor);const action=interactionStep(j)?.action;if(action&&!['approach','carry','pair_walk','wait_for','dry','admire'].includes(action)&&!(action==='read'&&j.clock>.8))put(name+'.pose.'+j.id,j.step*100+Math.min(j.clock,20));}}
  for(const p of w.props||w.notes||[]){if(p.created<q.started-.1)continue;put(name+'.prop.'+p.id,JSON.stringify([p.location,p.owner,p.open,p.placedAt]).split('').reduce((n,c)=>n+c.charCodeAt(0),0));}
  for(const k of['door','window','bloom','steamer'])put(name+'.'+k,w[k]);
 }
 if(macro.has('cloud')){const c=s.localCloud;point('cloud',c.center);put('rain',c.rain);for(const id of Object.keys(c.exposures||{}))ids.add(id);}
 if(macro.has('journey')){const t=s.trainJourney;for(const id of['resident.station_traveler','resident.waiting_passenger','resident.waiting_passenger_2','resident.station_attendant'])ids.add(id);if(['expecting','collecting','receiving','returning_gift'].includes(t.phase)){put('gift.pickup',s.time-t.phaseAt);put('gift.walk',s.craftWorld.delivery.boardClock);}if(['boarding','onboard','returning'].includes(t.phase)){put('train',s.train.distance);put('passenger',s.passengers['resident.station_traveler'].clock);put('door',s.passengers['resident.station_traveler'].door);}}
 for(const i of q.items){if(i.target==='boat.pond_boat'){point('boat',s.boatJourney.p);put('rope',s.boatJourney.tether);put('oar',s.boatJourney.fold);}else if(i.target==='animal.garden_fox'){point('fox',s.movers[i.target].p);const f=s.foxBehavior;if(['greet','bow','play','stretch'].includes(f.phase))put('fox.pose',f.clock);if(['turn','paving'].includes(f.route?.maneuver)&&s.movers[i.target].speed>.02)put('fox.recovery',s.movers[i.target].distance);if(f.neighbor)ids.add(f.neighbor);}else if(i.kind==='object'){const m=s.movers[i.target];if(m)point(i.target,m.p);put(i.target+'.value',s.objectControls[i.target]?.value);const owner=s.objectControls[i.target]?.owner;if(owner)ids.add(owner);}}
 if(macro.has('day_phase'))for(const[k,v]of Object.entries(s.dayWeights))put('day'+k,v);
 if(macro.has('light'))put('light',s.dayWeights.night||0);
 if(macro.has('dining'))for(const[id,d]of Object.entries(s.diners)){if(['enter','exit','turn'].includes(d.phase))put(id,d.clock);}
 if(s.sceneEvent?.kind==='music'&&q.sceneId===s.sceneEvent.id){point('music.fox',s.movers['animal.garden_fox'].p);for(const id of ['resident.child_runner','resident.garden_child','resident.child_listener','resident.musician'])ids.add(id);if(Number.isFinite(s.musicCircle?.arrived)&&s.time-s.musicCircle.arrived<8)put('music.listen',s.time);}
 if(macro.has('music')&&s.effectiveMusic==='play'&&s.time-q.activeAt<4)put('music',Math.floor(s.time*5));
 if(macro.has('cycling'))point('cycle',s.movers['bicycle.street_bicycle'].p);
 for(const id of ids){const a=s.actors.find(a=>a.id===id),g=s.eventGuests?.[id],w=s.localWalkers?.[id],r=s.residentActions[id];
  const track=q.tracked[id]??={started:s.time,baseCycle:r?.cycle,settled:false};
  const explicit=q.items.some(i=>i.kind==='resident'&&i.target===id),inScene=ownScene&&e.phase!=='release';
  if(!inScene&&!explicit&&!(macro.has('cloud')||macro.has('journey'))&&a?.mode==='idle'&&!a.path.length&&s.time-track.started>1.5)track.settled=true;
  if(!track.settled||inScene||explicit){point('actor.'+id,g?.active?g.p:w?.clip?w.root:a?.p);put(id+'.umbrella',s.residents[id]?.umbrellaOpen);put(id+'.propUmbrella',r?.umbrella);if(r?.action&&!RESIDENT_ACTIONS[r.action]?.route&&!RESIDENT_ACTIONS[r.action]?.navTask&&(r.requested||macro.has('journey')||id===s.foxBehavior?.neighbor||inScene&&PROFILES[id]?.role==='vendor'&&r.cycle<=(track.baseCycle??r.cycle)+1))put(id+'.pose',r.clock);const diner=s.diners[id];if(diner&&['enter','exit','turn'].includes(diner.phase))put(id+'.diner',diner.clock);}
 }
 return values;
}
function hasWork(s,q){
 if(q.moment==='duckCall'&&s.time-q.activeAt<POND_PASS)return true;
 if(q.moment==='eaves'&&s.time-q.activeAt<ROOF_PASS)return true;
 if(q.moment==='ripples'&&s.pondFeeding?.until>s.time&&s.weather!=='rain')return true;
 if(q.scenery?.flight&&s.time-q.activeAt<7.85&&Object.values(s.movers||{}).some(m=>m.wishOffset))return true;
 if(q.items.some(i=>i.target==='tree.lantern_tree'&&i.action==='rustle')&&s.time-q.activeAt<7.2&&s.blossomDrift?.petals.some(p=>p.born>=q.activeAt))return true;
 const macro=new Set(q.items.filter(i=>i.kind==='macro').map(i=>i.target));
 if(macro.has('day_phase')&&Object.entries(s.dayWeights).some(([k,v])=>Math.abs(v-Number(k===s.day_phase))>.025))return true;
 if(macro.has('cloud')&&(s.localCloud.phase!=='home'||s.localCloud.rain>.03))return true;if((macro.has('cloud')||macro.has('weather'))&&s.craftWorld.background?.started>=q.started-.1&&s.craftWorld.eventId===s.craftWorld.background.id&&s.craftWorld.jobs.some(j=>j.status==='running'))return true;
 if(macro.has('journey')&&(!['idle','done'].includes(s.trainJourney.phase)||s.eventGuests?.['resident.station_traveler']?.active))return true;
 if(q.items.some(i=>i.target==='boat.pond_boat'&&['cruise','dock'].includes(i.action))&&!['moored','resting'].includes(s.boatJourney.phase))return true;
 if(q.items.some(i=>i.target==='animal.garden_fox'&&i.action==='explore')&&s.foxBehavior.phase==='walk')return true;
 for(const i of q.items)if(i.kind==='resident'&&i.action==='trial'){const r=s.residentActions[i.target],a=s.actors.find(a=>a.id===i.target);if(r?.requested||r?.queuedByUser)return true;if(a?.manualActivity&&s.time-q.activeAt<8)return true;}
 if(q.requestIds.some(id=>s.intentRuntime.jobs.some(j=>j.requestId===id&&!terminal(j))))return true;
 for(const w of[s.paperWorld,s.neighborhoodWorld,s.craftWorld])if(w&&q.sceneId===w.eventId&&(w.jobs.some(j=>j.status==='running')||w.pending))return true;
 const e=s.sceneEvent;if(e&&q.transitionId&&e.id===q.transitionId&&e.next?.id===q.sceneId)return true;if(e&&e.id===q.sceneId){if(['paper_','memory_','laundry_','tea_','umbrella_','company_','leaf_','parcel_'].some(p=>e.kind.startsWith(p))){return[s.paperWorld,s.craftWorld].some(w=>w?.eventId===e.id&&w.jobs.some(j=>j.status==='running'));}return !['release'].includes(e.phase);}
 if(macro.has('dining')&&Object.values(s.diners).some(d=>['enter','exit','turn'].includes(d.phase)||d.policy==='inside'&&d.phase!=='inside'||d.policy==='dine'&&d.phase!=='dine'))return true;
 if(macro.has('cycling')&&s.movers['bicycle.street_bicycle'].tripState!=='parked'&&s.movers['bicycle.street_bicycle'].completedStops<=q.baseStops)return true;
 return false;
}
export function advanceInput(s,nav){const q=s.inputSession;if(!scenePlaying(s)||q.phase==='listening')return;
 // This marker affects acting pace and camera release only.
 if(q.ripple&&q.leadSettledAt==null){
  const age=s.time-q.activeAt;
  const direct=q.items.length===1&&q.items[0].kind==='resident'&&s.intentRuntime.jobs.some(j=>q.requestIds.includes(j.requestId)&&j.status==='done');
  const lead=[s.paperWorld,s.craftWorld].find(w=>w?.eventId&&w.eventId===q.sceneId)?.jobs[0];
  const keyStep={hang_note:'hang',share_note:'offer',tea_host:'offer',snack_host:'offer',give_parcel:'offer',keep_memory:'place',read_note:'read',collect_note:'stow'}[lead?.recipe];
  if(age>=8-1e-8||!s.setPiece&&age>=3-1e-8&&(direct||lead?.history.includes(keyStep)))q.leadSettledAt=s.time;
 }
 if(q.phase==='running'&&!q.sceneId){const e=s.sceneEvent,kind=q.expectedSceneKind??eventKind(Object.fromEntries(q.items.filter(i=>i.kind==='macro').map(i=>[i.target,i.action])));if(kind&&e?.next?.kind===kind){q.sceneId=e.next.id;q.transitionId=e.id;}else if(kind&&e?.kind===kind&&!['closing','release'].includes(e.phase))q.sceneId=e.id;else if(e?.phase==='closing'&&q.items.some(i=>i.kind==='macro'&&['weather','festival','occasion'].includes(i.target)&&['clear','quiet','ordinary'].includes(i.action)))q.sceneId=e.id;}

 if(q.sceneId&&s.sceneEvent?.id===q.sceneId&&['active','closing'].includes(s.sceneEvent.phase))q.curtainSeen=true;
 // The bow has already begun in closeEvent. Let the exit fade run
 // alongside the last glide. Neither the moving deck nor a live lead
 // (including a festival finale) can be bypassed by a second submission.
 const e=s.sceneEvent;
 const solo=s.setPiece?.kind==='sea'&&s.setPiece.id===q.id&&e?.kind==='reunion';
 const wing=solo?s.setPiece:q.accent?.synced?q.accent:null;
 if(q.phase==='running'&&wing&&wing.close==null&&e&&e.id===q.sceneId&&
    (e.phase==='closing'||e.phase==='release')&&!e.next&&q.bow&&
    s.time+INPUT_EXIT_SECONDS>=wing.end-1e-8&&!q.scoped&&
    !q.items.some(i=>['journey','cloud','dining'].includes(i.target)||i.action==='ride_once')){
  close(s,q,'completed');
 }
 if(q.phase==='closing'){
  if(onStage(s,q)||q.sceneId&&s.sceneEvent?.id===q.sceneId&&s.sceneEvent.phase==='closing')return;
  const packing=[s.paperWorld,s.neighborhoodWorld,s.craftWorld].some(w=>w?.jobs.some(j=>j.status==='running'&&j.cancelClock<2.5));const cloud=q.items.some(i=>i.target==='cloud')&&s.localCloud.phase!=='home',sky=q.sceneId&&s.festivalUntil>s.time,weather=q.sceneId&&s.weather==='clear'&&Math.max(s.eventWeather.rain,s.eventWeather.snow)>WEATHER_TAIL;if(s.time-q.closingAt>=INPUT_EXIT_SECONDS-1e-8&&!packing&&!cloud&&!sky&&!weather){q.phase='done';q.ended=s.time;for(const a of s.actors)if(a.interactionLock&&![s.craftWorld,s.paperWorld,s.neighborhoodWorld].some(w=>w.jobs.some(j=>j.id===a.interactionLock&&j.status==='running'))){delete a.interactionLock;delete a.interactionDestination;}}return;}
 if(s.time-q.lastSample<.2)return;q.lastSample=s.time;const values=sample(s,q);let changed=false;for(const[k,v]of Object.entries(values)){if(q.observed[k]!==undefined&&Math.abs(v-q.observed[k])>(k.includes('actor.')||['boat0','boat1','fox0','fox1'].includes(k)?.025:.015))changed=true;}q.observed=values;if(changed){q.lastProgress=s.time;q.progressSamples++;}
 const jobs=q.requestIds.flatMap(id=>s.intentRuntime.jobs.filter(j=>j.requestId===id));if(jobs.some(j=>j.status==='failed')){close(s,q,'stalled');return;}
 if(q.items.some(i=>i.target==='boat.pond_boat')&&s.boatJourney.blocked>1.8){close(s,q,'stalled');return;}
 if(onStage(s,q)||q.ripple&&q.leadSettledAt==null)return;
 if(q.sceneId&&s.sceneEvent?.id===q.sceneId&&s.sceneEvent.wish&&['festival','market','supper','rain','snow','quiet','music','reunion','lantern'].includes(s.sceneEvent.kind)&&['gather','active','closing'].includes(s.sceneEvent.phase))return;
 if(curtainFinished(s,q)){close(s,q,'completed');return;}
 if(!hasWork(s,q)&&s.time-q.activeAt>2.0){close(s,q,q.progressSamples?'completed':'unchanged');return;}
 if(q.leadSettledAt!=null&&s.neighborhoodWorld.jobs.some(j=>j.status==='running'&&j.context.returningLantern))return;
 if(q.leadSettledAt!=null&&q.sceneId===s.sceneEvent?.id&&['active','gather'].includes(s.sceneEvent?.phase))return;
 if(s.time-q.lastProgress>INPUT_IDLE_SECONDS){close(s,q,q.progressSamples?'settled':'no_response');}
}

export function recoverInput(s){
 // A saved scene from before the lock change may still have its old
 // eight-second camera mark. Never use that timestamp to permit commands.
 if(s.inputSession?.unlockedAt!=null){
  s.inputSession.leadSettledAt??=s.inputSession.unlockedAt;
  delete s.inputSession.unlockedAt;
 }
 if(s.inputSession?.phase==='listening'){abortInput(s,'not_applied');return;}if(Object.hasOwn(s,'inputSession'))return;s.inputSession=null;const receipt=s.intentRuntime?.lastReceipt,items=receipt?s.intentRuntime.jobs.filter(j=>j.requestId===receipt.id).map(j=>({kind:j.kind,target:j.target,action:j.action})):[];if(receipt&&(s.sceneEvent||items.some(i=>i.target==='cloud'&&s.localCloud?.phase!=='home'||i.target==='boat.pond_boat'&&!['moored','resting'].includes(s.boatJourney?.phase)))){s.inputSession={id:'resume-'+s.tick,source:'resume',phase:'running',started:receipt.started,activeAt:s.time,lastProgress:s.time,lastSample:s.time-.25,items,observed:{},tracked:{},progressSamples:0,requestIds:[receipt.id],sceneId:s.sceneEvent?.id,baseStops:s.movers?.['bicycle.street_bicycle']?.completedStops||0};}}
