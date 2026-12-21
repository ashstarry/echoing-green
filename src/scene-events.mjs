import {startBow} from './ensemble.mjs';
import {MUSIC_CHILDREN,prepareMusicSpace} from './music-circle.mjs';
import {CRAFT_KINDS,CRAFT_TIMING,CRAFT_NAMES} from './craft-design.mjs';
import {ensureCraft} from './craft-world.mjs';
import {NEIGHBORHOOD_KINDS,ensureNeighborhood} from './neighborhood-world.mjs';
import {ensurePaperWorld} from './paper-world.mjs';
import {assignGroup,GROUP_KINDS} from './group-layout.mjs';
import {FIREWORK_FOCUS} from './event-design.mjs';
import {eventGuestCandidates,ensureEventTravel} from './event-travel.mjs';
import {stableUnit} from './cadence.mjs';
import {stimulateTown} from './town-response.mjs';
import {navigationGraph,pathTo} from './navigation.mjs';
import {moverBlocks} from './motion.mjs';

export const EVENT_TIMING={...CRAFT_TIMING,homecoming:{gather:28,active:65,closing:7},prepare:{gather:28,active:70,closing:7},reopen:{gather:20,active:60,closing:7},spring:{gather:24,active:65,closing:7},paper_read:{gather:12,active:18,closing:5},paper_collect:{gather:12,active:22,closing:5},paper_hang:{gather:22,active:45,closing:7},paper_share:{gather:22,active:45,closing:7},snow:{gather:0,active:38,closing:7},rain:{gather:0,active:42,closing:7},lantern:{gather:22,active:32,closing:8},festival:{gather:24,active:38,closing:7},market:{gather:22,active:38,closing:8},supper:{gather:22,active:38,closing:8},reunion:{gather:22,active:34,closing:7},delivery:{gather:3,active:28,closing:5},music:{gather:20,active:18,closing:4},quiet:{gather:16,active:28,closing:6}};
const activeLengths={festival:18,market:16,supper:16,lantern:14,reunion:14,music:12,quiet:10,rain:16,snow:16};
export const WEATHER_TAIL=.04;
const fadeRate={rain:.65,snow:.55};
function timingFor(e){const base=EVENT_TIMING[e.kind];return e.wish?{gather:1,active:activeLengths[e.kind]??(base.gather+base.active-1),closing:3}:base;}
const live=j=>!['done','failed','cancelled'].includes(j.status);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function ensureSceneEvents(s){
 if(!Object.hasOwn(s,'sceneEvent')){
  const kind=['rain','snow'].includes(s.weather)?s.weather:s.worldEvent?.kind==='festival'?'festival':Object.hasOwn(EVENT_TIMING,s.occasion)?s.occasion:null;
  s.sceneEvent=null;
  if(kind){const old=s.worldEvent,show=kind==='festival'&&old.phase==='show'&&old.until>s.time,phase=kind==='festival'&&!show?'gather':'active';
   s.sceneEvent={id:'legacy-'+s.tick,kind,phase,phaseAt:s.time,started:s.time,until:show?old.until:s.time+(phase==='gather'?EVENT_TIMING[kind].gather:EVENT_TIMING[kind].active),slots:{},ready:0,next:null,protectedIds:s.actors.filter(a=>a.manual).map(a=>a.id),explicitDay:true};
   s.weather=['rain','snow'].includes(kind)?kind:'clear';s.occasion=['rain','snow','festival'].includes(kind)?'ordinary':kind;s.lastWeather=s.weather;s.lastOccasion=s.occasion;s.planRevision++;
   if(kind!=='festival'){s.worldEvent={kind:'ordinary',phase:'ongoing',started:s.time,until:0,revision:old.revision+1};s.festivalUntil=0;s.festivalStop=s.time;}
   else if(!show){s.worldEvent={kind:'festival',phase:'prepare',started:s.time,until:s.sceneEvent.until,revision:old.revision+1};s.festivalUntil=0;}
  }
 }
 s.eventSequence??=0;s.eventWeather??={rain:s.weather==='rain'?1:0,snow:s.weather==='snow'?1:0,cover:0};
}
export function eventKind(d){if(d.festival==='fireworks')return 'festival';if(d.weather==='snow'||d.weather==='rain')return d.weather;const craft={company:'company_walk',tea:'tea_service',snack:'tea_service',umbrella:'umbrella_walk',leaves:'leaf_sweep',remember:'memory_keep',recall:'memory_read',putaway:'memory_putaway',laundry:'laundry_hang',bring_in:'laundry_collect',parcel:'parcel_handoff'}[d.craft];if(craft)return craft;if(NEIGHBORHOOD_KINDS.has(d.neighborhood))return d.neighborhood;if(d.paper==='hang')return 'paper_hang';if(d.paper==='share')return 'paper_share';if(d.paper==='read')return 'paper_read';if(d.paper==='collect')return 'paper_collect';if(EVENT_TIMING[d.occasion])return d.occasion;if(d.street==='gather')return 'music';if(d.street==='quiet')return 'quiet';if(d.day_phase==='night'&&(!d.occasion||d.occasion==='keep')&&(!d.festival||d.festival==='keep')&&(!d.weather||['keep','clear'].includes(d.weather)))return 'lantern';return null;}
function clearPulse(s){s.townResponse=null;for(const a of s.actors){a.responseUntil=0;a.responseDestination=null;a.responseReplan=false;}}
function finishSky(s){if(s.festivalUntil>s.time){s.festivalStop=s.time;s.festivalUntil=Math.min(s.festivalUntil,s.time+5.5);}s.worldEvent={kind:'ordinary',phase:'ongoing',started:s.time,until:0,revision:s.worldEvent.revision+1};}
function closeEvent(s,e,emit,next=null){
 if(!next&&e.neighborhoodNext)next=e.neighborhoodNext;
 if(!next&&e.paperRepeat)next=e.paperRepeat;if(!next&&e.craftRepeat)next=e.craftRepeat;
 if(e.phase==='closing'){if(next)e.until=Math.min(e.until,s.time+(next.wish ? .45 : 3));e.next=next;return;}
 if(s.inputSession?.sceneId===e.id)startBow(s,s.inputSession);
 for(const a of s.actors)delete a.musicErrandNode;e.phase='closing';e.phaseAt=s.time;e.until=s.time+(next?(next.wish ? .45 : 3):timingFor(e).closing);e.next=next;e.returnSlots=Object.fromEntries(Object.entries(e.slots).filter(([id])=>!s.eventGuests?.[id]));if(e.kind!=='music'||next)e.slots={};e.slotsAssigned=true;clearPulse(s);
 if(['rain','snow'].includes(e.kind)&&!(next?.weatherLocked||!next&&e.weatherLocked)){s.weather='clear';s.rainActive=false;s.afterRainUntil=0;emit(e.kind==='snow'?'雪势渐歇，屋顶的薄雪慢慢融化。':'雨势渐歇，居民收好雨具。');}
 if(e.kind==='festival'){s.festivalStop=s.time;s.festivalUntil=Math.min(s.festivalUntil,s.time+5.5);s.worldEvent={kind:'festival',phase:'linger',started:s.time,until:e.until,revision:s.worldEvent.revision+1};emit('最后一束花火散去，大家鼓掌道别。');}
 if(['market','supper'].includes(e.kind))emit('摊主收好餐具，最后的客人互相道别，晚市准备收摊。');
 if(e.kind==='lantern')emit('纸灯轻轻收起，街坊道别，暖窗继续陪着夜色。');
 if(['paper_hang','paper_share','paper_read','paper_collect'].includes(e.kind))emit('街坊收好手里的纸笔，留下的短笺继续随风轻摆。');
 if(NEIGHBORHOOD_KINDS.has(e.kind))emit('街坊收好手里的东西，门前与街角留下这一场小小变化。');
 if(e.kind==='music')emit('这一小段琴声落定，听众挥手道别，再各自散开。');
 if(e.kind==='quiet')emit('歇息过后，街坊慢慢回到各自的日常。');
 if(e.kind==='reunion')emit('邻居们挥手道别，准备回到各自的日常。');
 s.planRevision++;
}
export function closeRunningEvent(s,keepWeather=false){
 const e=s.sceneEvent;if(!e||e.phase==='release')return;
 if(keepWeather){e.weatherLocked=true;e.sheetWeather=s.weather;}
 delete e.paperRepeat;delete e.craftRepeat;delete e.neighborhoodNext;e.next=null;
 closeEvent(s,e,()=>{});
}
function startEvent(s,descriptor,emit){
 const timing=timingFor(descriptor),kind=descriptor.kind;
 finishSky(s);clearPulse(s);if(!descriptor.automatic)s.festivalAuto=false;s.afterRainUntil=0;
 s.weather=descriptor.sheetWeather??(['snow','rain'].includes(kind)?kind:'clear');s.rainActive=s.weather==='rain';s.lastWeather=s.weather;s.weatherChangedAt=s.time;
 s.occasion=['market','supper','reunion','delivery','quiet'].includes(kind)?kind:'ordinary';s.lastOccasion=s.occasion;s.occasionUntil=s.time+timing.gather+timing.active;
 if(['festival','market','lantern'].includes(kind)&&!descriptor.explicitDay)s.day_phase='night';
 if(['music','quiet','paper_hang','paper_share'].includes(kind))s.street='wander';
 const e=s.sceneEvent={...descriptor,phase:timing.gather?'gather':'active',phaseAt:s.time,started:s.time,until:(descriptor.acceptedAt??s.time)+(timing.gather||timing.active),slots:{},ready:0,next:null,...(kind==='lantern'?{illuminationAt:s.time}:{})};
 if(kind==='festival'){s.worldEvent={kind:'festival',phase:'prepare',started:s.time,until:e.until,revision:s.worldEvent.revision+1};s.festivalStarted=descriptor.acceptedAt??s.time;s.festivalUntil=s.time+timing.gather+timing.active+5.5;s.festivalStop=null;}
 const items=[{kind:'macro',target:kind==='festival'?'festival':['rain','snow'].includes(kind)?'weather':'occasion',action:kind==='festival'?'fireworks':kind},...(e.protectedIds||[]).map(target=>({kind:'resident',target,action:'keep'}))];
 if(kind!=='music'&&!CRAFT_KINDS.has(kind)&&!NEIGHBORHOOD_KINDS.has(kind)&&!['paper_hang','paper_share','paper_read','paper_collect'].includes(kind))stimulateTown(s,items,{id:e.id});if(s.townResponse)s.townResponse.until=e.until+timing.active+12;
 for(const a of s.actors){if(kind==='music'&&!MUSIC_CHILDREN.includes(a.id)||CRAFT_KINDS.has(kind)||NEIGHBORHOOD_KINDS.has(kind)||['paper_hang','paper_share','paper_read','paper_collect'].includes(kind)||e.protectedIds?.includes(a.id))continue;a.reservation=null;a.manual=false;a.manualActivity=null;a.activityUntil=0;a.taskRevision=-1;a.localActionUntil=0;a.path=[];a.wait=.08+stableUnit(a.id)*.6;const r=s.residentActions[a.id];if(r&&!r.requested){r.action=null;r.queued=null;r.cancelRemaining=0;r.nextAt=s.time+.5;}}
 s.planRevision++;
 const text={homecoming:'门前留下一盏暖灯，有人准备迎接归来的街坊。',prepare:'街坊开始分工：搬小凳、摆点心、递来纸灯。',reopen:'雨慢慢停下，街坊收伞、擦拭，把生活重新摆回街边。',spring:'园丁搬来花盆，折纸花准备在街角展开，孩子迎着风牵起风筝。',paper_read:'有人走到树边，读一读风里留下的纸笺。',paper_collect:'有人取下最近的纸笺，读过后折好，仔细收起。',paper_hang:'有人取出短笺，把想念和祝愿写下来，再带到树边。',paper_share:'有人写下心意，折好一张纸，准备亲手交给邻居。',music:'孩子走到吉他手身边听琴，小狐狸循着琴声靠近，其他街坊照常生活。',quiet:'街坊走到树荫和水边，放下忙碌，停一会儿看看风景。',lantern:'街坊走到灯架旁拿起纸灯，提着暖光走过街边。',snow:'大一些的纸雪落下，屋檐和路边渐渐留下一层白。',rain:'雨来了，街坊收住手里的事，分头找地方等雨停。',festival:'花火即将开始，街坊往广场空位聚拢。',market:'晚市开张，大家走向酒楼摊前，排队等一份热食。',supper:'热饭端上柜台，街坊往餐厅聚拢。',reunion:'邻居们相约走近，找一处地方聊聊。',delivery:'邮差开始送信，街坊留意门前的动静。'};
 emit(text[kind]||((CRAFT_NAMES[kind]||'新的小活动')+'开始，街坊准备好手里的东西。'));return e;
}
// One foreground event owns weather/crowd choreography. A newer event replaces
// the pending one, but only starts after the current event's visible closing.
export function requestSceneEvent(s,input,emit,{automatic=false,sourceText='',selectedMemory=null,listenSheet=null,selectedEvent=null}={}){
 ensureSceneEvents(s);const d={...input},kind=listenSheet&&!listenSheet.precise.length?selectedEvent:eventKind(d),e=s.sceneEvent;const neighborhood=ensureNeighborhood(s);if(NEIGHBORHOOD_KINDS.has(d.neighborhood)&&kind!==d.neighborhood)neighborhood.pending=d.neighborhood;else if(kind||d.neighborhood==='rest')neighborhood.pending=null;const paper=ensurePaperWorld(s);const paperKind=eventKind({paper:d.paper});if(paperKind&&paperKind!==kind)paper.pending={mode:d.paper,text:String(sourceText||'').slice(0,160)};else if(kind||d.paper==='rest')paper.pending=null;
 if(!kind){
  if(e&&CRAFT_KINDS.has(e.kind)&&d.craft==='rest'){delete e.craftRepeat;closeEvent(s,e,emit);}
  if(e&&NEIGHBORHOOD_KINDS.has(e.kind)&&d.neighborhood==='rest'){delete e.neighborhoodNext;closeEvent(s,e,emit);}
  if(e?.kind?.startsWith('paper_')&&d.paper==='rest'){delete e.paperRepeat;closeEvent(s,e,emit);}
  const stops=e&&((e.kind==='lantern'&&d.day_phase&& !['keep','night'].includes(d.day_phase))||(['rain','snow'].includes(e.kind)&&d.weather==='clear')||(e.kind==='festival'&&d.festival==='quiet')||(!['rain','snow','festival'].includes(e.kind)&&d.occasion==='ordinary'));
  if(e?.kind==='music'&&d.music==='rest'){e.silentMusic=true;closeEvent(s,e,emit);}
  if(e?.kind==='music'&&d.street==='wander')closeEvent(s,e,emit);
  if(stops)closeEvent(s,e,emit);
  if(e?.next?.kind==='lantern'&&d.day_phase&&!['keep','night'].includes(d.day_phase))e.next=null;
  if(e?.next&&((['rain','snow'].includes(e.next.kind)&&d.weather==='clear')||(e.next.kind==='festival'&&d.festival==='quiet')||d.occasion==='ordinary'))e.next=null;
  return d;
 }
 const protectedIds=s.intentRuntime.jobs.filter(j=>j.kind==='resident'&&live(j)&&j.requestId===s.intentRuntime.lastReceipt?.id).map(j=>j.target);
 const wish=!automatic&&s.inputSession?.phase==='running';
 const descriptor={...(listenSheet?{sheetWeather:listenSheet.weather,weatherLocked:listenSheet.guard.weatherUnchanged}:{}),...(wish?{wish:true,acceptedAt:s.inputSession.activeAt}:{}),id:'scene-'+(++s.eventSequence),kind,protectedIds,automatic,explicitDay:!!listenSheet||d.day_phase&&d.day_phase!=='keep',silentMusic:d.music==='rest',...(CRAFT_KINDS.has(kind)?{sourceText:String(sourceText||'').slice(0,160),snack:d.craft==='snack',selectedMemory:selectedMemory||null}:{}),...(['paper_hang','paper_share','paper_read','paper_collect'].includes(kind)?{sourceText:String(sourceText||'').slice(0,160)}:{})};
 if(e&&e.kind===kind&&!['closing','release'].includes(e.phase)&&(!wish||e.acceptedAt===descriptor.acceptedAt)){
  if(CRAFT_KINDS.has(kind)){e.craftRepeat=descriptor;d.craft='keep';return d;}
  if(kind.startsWith('paper_')){e.paperRepeat=descriptor;emit('这份心意已记下，手里的纸笺写完后会接着写。');d.paper='keep';return d;}
  e.until=Math.min(e.started+EVENT_TIMING[kind].gather+EVENT_TIMING[kind].active+12,Math.max(e.until,s.time+12));
  if(e.kind==='lantern')e.illuminationAt=s.time;
  if(e.kind==='festival'){if(s.time-s.festivalStarted>4)s.festivalStarted=s.time;s.festivalStop=null;s.festivalUntil=e.until+(e.phase==='gather'?EVENT_TIMING.festival.active:0)+5.5;s.worldEvent.until=e.until;}
  emit('这场活动正在进行，大家继续留在自己的位置。');
 }else if(e&&!['release'].includes(e.phase))closeEvent(s,e,emit,descriptor);
 else if((s.weather!=='clear'&&s.weather!==kind)||s.worldEvent.kind==='festival'){
  const previous={id:'scene-'+(++s.eventSequence),kind:s.worldEvent.kind==='festival'?'festival':s.weather,phase:'active',phaseAt:s.time,started:s.time,until:s.time,slots:{},protectedIds:[]};s.sceneEvent=previous;closeEvent(s,previous,emit,descriptor);
 }else startEvent(s,descriptor,emit);
 // Managed fields are activated by the episode, not independently by each job.
 if(['music','quiet'].includes(kind)&&['gather','quiet'].includes(d.street))d.street='keep';
 if(d.craft&&d.craft!=='keep')d.craft='keep';
 if(d.neighborhood&&d.neighborhood!=='keep')d.neighborhood='keep';
 if(d.paper&&d.paper!=='keep')d.paper='keep';
 if(d.weather!=='keep')d.weather='keep';if(d.occasion!=='keep')d.occasion='keep';if(d.festival!=='keep')d.festival='keep';
 return d;
}
export function assignEventSlots(s,nav,e){
 if(e.wish&&['festival','market','supper','reunion','quiet'].includes(e.kind))return;
 if(!GROUP_KINDS.has(e.kind)||e.slotsAssigned)return;if(e.kind==='music'){prepareMusicSpace(s,nav,e);if(!e.wish&&s.time-e.started<1)return;}
 const guests=['quiet','music'].includes(e.kind)?[]:eventGuestCandidates(s,nav,e),ids=new Set(guests.map(a=>a.id));
 let candidates=[...s.actors.filter(a=>a.mobile&&!a.eventOnly&&(e.kind!=='music'||MUSIC_CHILDREN.includes(a.id))&&!ids.has(a.id)&&!e.protectedIds?.includes(a.id)),...guests];
 if(e.kind==='music')candidates=candidates.sort((a,b)=>distance(a.p,[-0.48,-2.16])-distance(b.p,[-0.48,-2.16]));
 e.slots={};e.slotsAssigned=true;e.openRideLane=true;e.layout='cp32';assignGroup(s,nav,e,candidates);s.planRevision++;
 for(const a of s.actors)if(e.slots[a.id]!==undefined){a.manual=false;a.manualActivity=null;a.path=[];a.wait=.10+stableUnit(a.id)*.7;a.localActionUntil=0;a.taskRevision=-1;a.reservation=null;}
}
function adaptGathering(){} // Event destinations stay fixed: a queue cannot dissolve into arbitrary nearby cells.
export function sceneTask(s,a){if(a.interactionLock)return a.interactionTask||'inspect';const e=s.sceneEvent;if(!e||e.protectedIds?.includes(a.id))return null;if(e.phase==='release')return e.returnSlots?.[a.id]!==undefined?'chat':null;
 if(NEIGHBORHOOD_KINDS.has(e.kind)&&!a.interactionLock)return null;if(e.kind==='music'&&(!MUSIC_CHILDREN.includes(a.id)||e.slotsAssigned&&e.slots[a.id]===undefined&&e.returnSlots?.[a.id]===undefined))return null;if(e.phase==='gather'&&!e.slotsAssigned)return a.task;
 if(e.phase==='closing')return e.kind==='music'?'listen':e.kind==='quiet'?'rest':e.kind==='festival'?'fireworks':['market','supper'].includes(e.kind)?'browse':null;
 return e.kind==='music'?'listen':e.kind==='quiet'?'rest':e.kind==='festival'?'fireworks':['market','supper'].includes(e.kind)?'browse':['reunion','lantern'].includes(e.kind)?'chat':e.kind==='snow'?'snow':e.kind==='rain'?'shelter':null;
}
export function holdsEventPlace(s,a){if(a.guestReturnNode!==undefined&&a.node===a.guestReturnNode&&!a.path.length)return true;const e=s.sceneEvent;if(e&&['closing','release'].includes(e.phase)&&e.returnSlots?.[a.id]!==undefined&&a.node===e.returnSlots[a.id]&&!a.path.length)return true;return !!(e&&['gather','active','closing'].includes(e.phase)&&e.slots[a.id]!==undefined&&a.reservation===e.slots[a.id]&&a.node===e.slots[a.id]&&!a.path.length);}
export function advanceSceneEvent(s,nav,dt,emit){
 ensureSceneEvents(s);const w=s.eventWeather,transition=s.sceneEvent?.phase==='closing'&&!!s.sceneEvent.next;w.rain+=(Number(s.weather==='rain')-w.rain)*Math.min(1,dt*(s.weather==='rain'?1.4:transition?(s.sceneEvent.next.wish?8:1.6):fadeRate.rain));w.snow+=(Number(s.weather==='snow')-w.snow)*Math.min(1,dt*(s.weather==='snow'?1.1:transition?(s.sceneEvent.next.wish?8:1.6):fadeRate.snow));w.cover=Math.max(0,Math.min(.47,w.cover+(s.weather==='snow'?.06:-.055)*dt));
 const e=s.sceneEvent;if(!e)return;assignEventSlots(s,nav,e);adaptGathering(s,nav,e);
 // A standalone drawer has no second act. The audience takes its bow
 // during the mechanical fold, while the same show still owns the scene.
 const wing=s.setPiece;
 if(e.phase==='active'&&wing?.kind==='sea'&&s.cueSheet?.id===e.id){
  if(e.kind==='reunion'&&e.wish&&wing.id===s.inputSession?.id&&!e.next)
   e.until=wing.end-timingFor(e).closing;
  else e.until=Math.max(e.until,wing.end);
 }
 // Match the folding scenery to the lead's existing closing beat. An
 // accompaniment must never delay the lead or fold before its last cue.
 const q=s.inputSession,side=q?.accent;
 if(e.wish&&e.phase==='active'&&q?.phase==='running'&&q.sceneId===e.id&&
    side?.support&&!side.synced&&side.close==null&&s.time<side.end-6&&
    ['festival','rain','snow','market','supper','quiet','music'].includes(e.kind)){
  const rate=fadeRate[e.kind];
  const tail=rate&&!e.weatherLocked?dt*Math.ceil(Math.log(WEATHER_TAIL)/Math.log1p(-dt*rate)):0;
  const finish=e.until+Math.max(timingFor(e).closing,tail);
  side.end=Math.max(side.end,finish,e.kind==='festival'?s.festivalUntil:0);
  side.synced=true;
 }
 if(e.phase==='gather'){
  const ids=Object.keys(e.slots);e.ready=ids.filter(id=>{const a=s.actors.find(a=>a.id===id),g=s.eventGuests?.[id];return a?!a.path.length&&a.reservation===e.slots[id]&&distance(a.p,nav.nodes[e.slots[id]])<.18:g?.phase==='hold'&&distance(g.p,nav.nodes[e.slots[id]])<.18;}).length;
  const farGuests=['resident.quiet_reader','resident.water_visitor','resident.water_companion'].filter(id=>ids.includes(id));const enough=ids.length&&e.ready>=Math.ceil(ids.length*.80)&&farGuests.every(id=>s.eventGuests?.[id]?.phase==='hold')&&(e.kind!=='music'||s.musicCircle?.phase==='listen');
  if((!e.wish&&s.time-e.phaseAt>=8&&enough)||s.time>=e.until-1e-8){e.phase='active';e.phaseAt=s.time;e.until=s.time+timingFor(e).active;s.planRevision++;
   if(e.kind==='festival'){s.worldEvent={kind:'festival',phase:'show',started:s.time,until:e.until,revision:s.worldEvent.revision+1};s.festivalUntil=e.until+5.5;s.festivalStop=null;emit('大家站定看向夜空，第一束红金花火升起。');}
   else if(e.kind==='music')emit('听众在树下站定，跟着琴声轻轻点头。');
   else if(e.kind==='quiet')emit('街坊已经停好脚步，在树荫和水边安静歇息。');
   else if(e.kind==='lantern')emit('灯下聚起了街坊，提灯与暖窗照亮安静的夜晚。');
   else if(['market','supper'].includes(e.kind))emit('摊前排起了小队，热食一份份递到客人手里。');
  }
 }else if(e.phase==='active'&&s.time>=e.until){
  // Share the existing approach grace with a child walking around the fox.
  // A timed side performance still owns its original closing cue.
  const fox=e.kind==='music'&&s.musicCircle?.eventId===e.id&&!s.inputSession?.accent&&(e.foxGrace??0)<6&&
   (s.musicCircle.phase==='approach'||s.musicCircle.sharedLane&&MUSIC_CHILDREN.some(id=>e.slots[id]!=null&&!e.musicStanding?.[id]));
  if(fox){e.foxGrace=(e.foxGrace??0)+dt;e.until=s.time+dt;}else closeEvent(s,e,emit);
 }
 else if(e.phase==='closing'&&s.time>=e.until){if(!e.next?.wish&&e.next&&e.kind==='festival'&&s.festivalUntil>s.time){e.until=s.festivalUntil;return;}if(e.next){if(e.kind==='festival')s.festivalUntil=s.time;startEvent(s,e.next,emit);return;}finishSky(s);s.weather=e.weatherLocked?e.sheetWeather:'clear';s.lastWeather=s.weather;s.occasion='ordinary';s.lastOccasion='ordinary';s.afterRainUntil=0;e.slots={};e.phase='release';e.phaseAt=s.time;e.until=s.time+13;e.returnSlots={};clearPulse(s);s.planRevision++;
  for(const a of s.actors){if(CRAFT_KINDS.has(e.kind)||NEIGHBORHOOD_KINDS.has(e.kind)||e.kind==='music'&&!MUSIC_CHILDREN.includes(a.id)||e.protectedIds?.includes(a.id))continue;a.taskRevision=-1;a.reservation=null;a.responseReplan=true;a.wait=.15+stableUnit(a.id)*2.7;if(s.residentActions[a.id])s.residentActions[a.id].nextAt=s.time+3.5;}
  if(!CRAFT_KINDS.has(e.kind)&&!NEIGHBORHOOD_KINDS.has(e.kind)&&e.kind!=='music')stimulateTown(s,[],{id:e.id+'-return',opening:true});emit('这一场热闹结束，街坊分头散开，小镇回到日常。');
 }else if(e.phase==='release'&&s.time>=e.until){if(Object.values(s.eventGuests||{}).some(g=>g.active)&&s.time-e.phaseAt<30){e.until=s.time+1;return;}for(const g of Object.values(s.eventGuests||{}))if(g.active)g.returnRequested=true;s.sceneEvent=null;s.festivalNextAt=s.time+180;s.planRevision++;for(const a of s.actors)if(a.mobile&&!CRAFT_KINDS.has(e.kind)&&!NEIGHBORHOOD_KINDS.has(e.kind)&&(e.kind!=='music'||MUSIC_CHILDREN.includes(a.id))){a.taskRevision=-1;a.reservation=null;a.wait=.2+stableUnit(a.id)*1.5;}if(!CRAFT_KINDS.has(e.kind)&&!NEIGHBORHOOD_KINDS.has(e.kind)&&e.kind!=='music')stimulateTown(s,[],{id:e.id+'-daily',opening:true});}
}
export function validateSceneEvents(s,nav){ensureSceneEvents(s);const e=s.sceneEvent;if(e&&(!Object.hasOwn(EVENT_TIMING,e.kind)||!['gather','active','closing','release'].includes(e.phase)||![e.phaseAt,e.started,e.until].every(Number.isFinite)||e.illuminationAt!==undefined&&!Number.isFinite(e.illuminationAt)||!e.slots||e.next&&!Object.hasOwn(EVENT_TIMING,e.next.kind)))throw Error('Scene event save is invalid');if(e&&Object.entries(e.slots).some(([id,n])=>!s.actors.some(a=>a.id===id)&&!s.eventGuests?.[id]||!Number.isInteger(n)||!nav.nodes[n]))throw Error('Scene event slot is invalid');if(Object.values(s.eventWeather).some(x=>!Number.isFinite(x)||x<0||x>1))throw Error('Weather blend save is invalid');}
