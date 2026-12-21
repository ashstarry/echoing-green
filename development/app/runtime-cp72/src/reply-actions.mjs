import {stableUnit} from './cadence.mjs';
import {protectedNow} from './ensemble.mjs';

// The model chooses the show, meaning, energy and size. A role is a short,
// interruptible reaction in addition to the resident's normal locomotion.
// Never change a destination or borrow a hand already reserved for work.
const palette={
 market:['choose','callOver','peek','fan'],fireworks:['pointUp','shade','pointUp','fan'],
 lantern_night:['shieldFlame','pointUp','beckon'],sky_lanterns:['pointUp','shade'],
 umbrella_bloom:['cover','wipeSleeve','shelter'],paper_snow:['catch','warm','dustOff'],
 spring:['feelWind','catch','lookBack'],morning:['stretch','shade','salute'],
 reunion:['beckon','salute','waveBoth','fan'],play:['waveBoth','pointUp','feelWind'],
 train:['salute','waveBoth','lookBack'],homecoming:['beckon','salute'],
 paper_note:['heart','lookBack'],tea:['warm','heart'],music:['clap','keepTime'],
 rest:['stretch','sigh','heart'],far_sea:['shade','pointUp','feelWind'],
 shadow_play:['pointUp','peek'],bon_dance:['fan','keepTime','clap']
};
const legacy={festival:'fireworks',supper:'market',market:'market',rain:'umbrella_bloom',snow:'paper_snow',
 lantern:'lantern_night',music:'music',reunion:'reunion',quiet:'rest',tea_service:'tea',paper_hang:'paper_note',
 paper_share:'paper_note',homecoming:'homecoming',spring:'spring',reopen:'morning',prepare:'reunion'};
const handsBusy=new Set(['resident.quiet_reader','resident.water_visitor','resident.water_companion','resident.cyclist',
 'resident.musician','resident.kite_child','resident.gardener','resident.postman']);
const ease=x=>(x=Math.min(1,Math.max(0,x)),x*x*(3-2*x));
const child=id=>id.includes('child')&&!id.endsWith('parent');
const local=new Set(['tea','paper_note','homecoming','train']);
const accents={
 market:['shop','kitchen'],fireworks:[],lantern_night:['glow'],paper_snow:['flakes'],umbrella_bloom:['drips'],
 spring:['breeze','blossoms'],morning:['breeze'],reunion:['glow'],play:['breeze'],train:['departure'],
 tea:['kitchen'],paper_note:['wishes'],homecoming:['welcome'],music:['music'],rest:['pond'],
 far_sea:[],shadow_play:[],bon_dance:[],sky_lanterns:[]
};
// One actual front-of-line exchange at each open stall. The order isn't
// handed over until a customer has arrived and the vendor is free.
function serveMarket(s,nav,q){
 const e=s.sceneEvent,r=q.echo;
 if(!r.orders||r.show!=='market'||!e||!['market','supper'].includes(e.kind)||e.id!==q.sceneId||
   !e.queue||q.phase!=='running'||!['gather','active'].includes(e.phase))return;
 for(const [id,slot] of Object.entries(e.queue)){
  if(slot.index!==0||r.orders.some(x=>x.vendor===slot.vendor)||handsBusy.has(id))continue;
  const a=s.actors.find(a=>a.id===id),v=nav.activities.spaces.residents[slot.vendor]?.position;
  if(!a||!v||a.mode!=='idle'||a.node!==e.slots[id]||a.path.length||a.interactionLock||
     s.residentActions[id]?.requested||s.residentActions[slot.vendor]?.requested||
     protectedNow(s,id)||protectedNow(s,slot.vendor)||Math.hypot(a.p[0]-v[0],a.p[1]-v[1])>1.68)continue;
  const at=Math.max(s.time+.18,(r.orders.at(-1)?.at??-Infinity)+.94);
  r.orders.push({id,vendor:slot.vendor,lane:slot.lane,at});
 }
}
export function orderPhase(s,order){
 const q=s.inputSession;
 if(q?.phase!=='running'||q.staging?.guard?.othersUnchanged||s.sceneEvent?.id!==q.sceneId)return null;
 const a=s.actors.find(v=>v.id===order.id),dt=s.time-order.at;
 if(dt<0||dt>=3.45||!a||a.mode!=='idle'||a.node!==s.sceneEvent?.slots?.[order.id]||a.interactionLock||
   s.residentActions[order.id]?.requested||s.residentActions[order.vendor]?.requested)return null;
 return {reach:ease(dt/.64),handover:ease((dt-.76)/.83),
  drawBack:ease((dt-1.72)/.76),leave:ease((dt-2.76)/.65),t:dt};
}
export function arrangeReply(s,nav){
 const q=s.inputSession;
 if(!q||q.phase!=='running'||!q.sceneSheet||q.source==='resume')return;
 if(q.echo){serveMarket(s,nav,q);return;}
 const st=q.staging,g=st?.guard||q.sceneSheet.guard||{};
 const show=st?.show||legacy[q.expectedSceneKind];
 if(q.scoped||g.othersUnchanged||st?.precise?.length||!palette[show]||!q.items?.length)return;
 if(q.sceneId&&q.sceneId!==s.sceneEvent?.id&&s.time-q.activeAt<1.4)return;
 const sheet=q.sceneSheet,focus=sheet.focus||{x:0,y:0};
 const motifs=new Set(st?.imagery||sheet.imagery||[]);
 const mood=st?.mood||sheet.mood,energy=st?.energy||sheet.energy;
 const scale=sheet.scale||'town',isLocal=local.has(show)||scale==='solo'||scale==='pair';
 const places=nav.activities?.spaces?.residents||{};
 const participants=new Set(s.cueSheet?.id===q.sceneId?s.cueSheet?.cast?.filter(c=>c.slot)?.map(c=>c.id):[]);
 const targets=new Set(q.items.filter(i=>i.kind==='resident').map(i=>i.target));
 const free=[];
 for(const a of s.actors){
  const id=a.id;
  if(!a.mobile||a.eventOnly&&!s.eventGuests?.[id]?.active||handsBusy.has(id)||targets.has(id)||a.interactionLock||protectedNow(s,id))continue;
  if(!s.residents[id]||s.residentActions?.[id]?.queuedByUser||places[id]?.seated&&!s.eventGuests?.[id]?.active)continue;
  if(show==='music'&&!child(id))continue;
  const d=Math.hypot(a.p[0]-focus.x,a.p[1]-focus.y);
  const rank=(participants.has(id)?-2.3:0)+(child(id)&&['play','spring','paper_snow'].includes(show)?-1.3:0);
  free.push({id,d,rank:rank+d*.51+stableUnit(id,q.id)*.72});
 }
 free.sort((a,b)=>a.rank-b.rank||a.id.localeCompare(b.id));
 const count=isLocal?2:scale==='few'?5:energy==='hush'?5:11;
 const roles=[];
 const bright=['festive','lively'].includes(energy);
 const bias={longing:'heart',playful:'waveBoth',tender:'salute',joyful:'beckon',wonder:'pointUp',calm:'sigh'}[mood];
 const options=palette[show];
 let fans=0;
 for(const entry of free){
  if(roles.length>=count)break;
  const id=entry.id,k=roles.length;
  if(isLocal&&entry.d>4.2)continue;
  let action=options[k%options.length];
  if(k===2&&bias&&!['paper_snow','umbrella_bloom','fireworks','market'].includes(show))action=bias;
  if(show==='play'&&motifs.has('kite'))action=child(id)?'waveBoth':'pointUp';
  if(show==='reunion'&&child(id))action='waveBoth';
  if(show==='paper_snow'&&child(id))action='catch';
  if(action==='fan'&&(child(id)||fans>=2))action=options[0];
  if(action==='fan')fans++;
  const start=.06+Math.floor(k/3)*.66+(k%3)*.16+.16*stableUnit(q.id,id);
  roles.push({id,action,start,duration:(bright?2.45:2.9)+stableUnit('length',id)*.8,side:k%2});
 }
 // People at fixed posts aren't street walkers. Their signals come from
 // the same decision, but don't invite them to abandon a counter or a train.
 const signals={
  market:[['vendor_bread','beckon'],['vendor_lamp','callOver'],['vendor_flower','salute']],
  train:[['station_attendant','signalTrain']],
  morning:[['porch_resident','stretch'],['vendor_bread','salute']],
  homecoming:[['porch_resident','beckon']],
  lantern_night:[['vendor_lamp','shieldFlame'],['porch_resident','lookBack']],
  spring:[['vendor_flower','feelWind']],
  reunion:[['porch_resident','salute']],
  paper_snow:[['porch_resident','catch']]
 };
 for(const [k,[name,action]]of (signals[show]||[]).entries()){
  const id='resident.'+name;
  if(!s.residents[id]||targets.has(id)||roles.some(x=>x.id===id))continue;
  roles.push({id,action,start:.17+.48*k,duration:2.55,side:k%2});
 }
 const effects=new Set(accents[show]||[]);
 if(!isLocal&&!q.pieceKind&&!['market','fireworks','paper_snow','umbrella_bloom'].includes(show)){
  if(motifs.has('wind')||motifs.has('kite'))effects.add('breeze');
  else if(motifs.has('flower'))effects.add('blossoms');
  else if((motifs.has('pond')||motifs.has('fish')||motifs.has('star'))&&st?.sky!=='day')effects.add('pond');
 }
 if(g.weatherUnchanged)for(const name of ['flakes','drips','breeze','blossoms'])effects.delete(name);
 if(g.lightsUnchanged)for(const name of ['pond','glow','welcome'])effects.delete(name);
 if(g.othersUnchanged)effects.clear();
 q.echo={show,start:s.time,roles,orders:[],effects:[...effects],strength:bright?1:energy==='hush'?.62:.86};
}

export function replyLevel(s){
 const q=s.inputSession,e=q?.echo;
 if(!e||!['running','closing'].includes(q.phase)||q.staging?.guard?.othersUnchanged)return 0;
 const age=s.time-e.start;
 const end=q.phase==='closing'?ease(1-(s.time-q.closingAt)/1.35):1;
 return ease(age/.60)*end;
}

export function replyPose(s,actor,id=actor?.id){
 const q=s.inputSession,e=q?.echo;
 if(!actor&&id&&e)actor={id};
 if(!e||!actor||actor.interactionLock||actor.manual||actor.eventOnly&&!actor.mobile||protectedNow(s,id))return null;
 for(const order of e.orders||[]){
  if(id!==order.id&&id!==order.vendor)continue;
  const phase=orderPhase(s,order);
  if(phase)return {action:id===order.id?'acceptBox':'offerBox',weight:phase.reach*(1-phase.leave),
   phase,t:phase.t,u:phase.t/3.45,walking:false};
 }
 const role=e.roles.find(x=>x.id===id);
 if(!role||q.phase!=='running'||s.setPiece?.slots?.some(p=>p.id===id))return null;
 const r=s.residentActions?.[id];
 if(r?.requested||r?.queuedByUser||s.residents[id]?.umbrellaOpen>.02||s.localWalkers?.[id]?.clip)return null;
 const age=s.time-e.start,first=age-role.start;
 const follow=first-(role.duration+1.05);
 const second=follow>=0&&actor.mode==='idle'&&s.sceneEvent?.phase!=='closing';
 const t=second?follow:first;
 if(t<0||t>role.duration)return null;
 const action=second?({catch:'warm',cover:'wipeSleeve',choose:'callOver',salute:'lookBack',beckon:'salute',pointUp:'shade',warm:'sigh',waveBoth:'salute',clap:'keepTime',stretch:'sigh'})[role.action]:role.action;
 if(!action)return null;
 if(second&&['fireworks','umbrella_bloom'].includes(e.show))return null;
 const u=t/role.duration;
 const weight=ease(t/.37)*ease((role.duration-t)/.55)*(second?.72:1);
 if(weight<=.001)return null;
 return {action,u,t,weight,side:role.side,walking:actor.actualSpeed>.18};
}
