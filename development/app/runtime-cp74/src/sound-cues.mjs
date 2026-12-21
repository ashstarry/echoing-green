import {showOf} from './second-line.mjs';
import {signatureScores} from './show-signatures.mjs';
import {FIREWORK_BURSTS,FIREWORK_FLIGHT,AUDIBLE_BURSTS} from './firework-score.mjs';

// Event edges only: no footsteps, continuous crowd noise or sound per resident.
export function createCueTracker(){
 let previous=null;const seen=new Set();
 function remember(key){seen.add(key);if(seen.size>160)seen.delete(seen.values().next().value);}
 return{rebase(){previous=null;},update(s,audible=true){
  const e=s.sceneEvent,now={time:s.time,session:s.inputSession?.id,sessionPhase:s.inputSession?.phase,event:e?.id,phase:e?.phase,festival:s.festivalStarted,neighborhood:s.neighborhoodWorld?.accent},cues=[];
  const continuous=previous&&s.time>=previous.time&&s.time-previous.time<.75;
  const emit=(key,type,variant=0)=>{if(seen.has(key))return;remember(key);if(audible&&continuous)cues.push({type,variant,key});};
  const session=s.inputSession,kind=showOf(session);
  const show=Object.hasOwn(signatureScores,kind)&&!session?.staging?.guard?.musicUnchanged&&!session?.scoped?kind:null;
  if(session?.phase==='running'&&show&&!session.staging?.precise?.length&&(previous?.session!==session.id||previous?.sessionPhase!=='running'))
   emit(session.id+':signature','signature',show);
  if(session?.phase==='running'&&session.moment==='coolAir'&&!session.keepMusic&&!session.staging?.guard?.musicUnchanged){
   const age=s.time-session.activeAt;
   for(const [i,t] of [1.82,7.46].entries())if(continuous&&age>=t&&previous.time<session.activeAt+t)emit(session.id+':glass:'+i,'wind_glass',i);
  }
  if(session?.phase==='listening')emit(session.id+':pluck','listening_pluck',session.tapePitch??0);
  if(e&&['market','supper'].includes(e.kind)){
   const signedMarket=show==='market'&&!session.staging?.precise?.length&&(session.sceneId===e.id||e.started>=session.activeAt);
   if(!signedMarket&&['gather','active'].includes(e.phase)&&(previous?.event!==e.id||!previous))emit(e.id+':open','market_open',e.kind==='supper'?1:0);
   if(e.phase==='closing'&&(previous?.event!==e.id||previous?.phase!=='closing'))emit(e.id+':close','market_close');
  }
  if(e&&['homecoming','spring','prepare','reopen'].includes(e.kind)&&s.neighborhoodWorld?.eventId===e.id&&previous?.neighborhood!==s.neighborhoodWorld.accent)emit(e.id+':accent:'+s.neighborhoodWorld.accent,'neighborhood_chime',e.kind==='spring'?1:0);
  // VF5: the tram at the station rings its bell once as the far screen opens.
  const sea=s.setPiece?.kind==='sea'?s.setPiece:null;
  if(sea?.sea?.bell&&s.time>=sea.start+2.6&&s.time<sea.start+4)emit(sea.id+':bell','tram_bell');
  if(s.festivalUntil>s.time){
   const start=s.festivalStarted,stop=s.festivalStop??Infinity;
   for(const i of AUDIBLE_BURSTS){const burst=start+FIREWORK_BURSTS[i],launch=burst-FIREWORK_FLIGHT;if(launch>stop)continue;
    for(const [at,type]of [[launch,'firework_launch'],[burst,'firework_bloom']]){
     // Consume old accents silently on reload/resume; never play a backlog.
     if(at<=s.time&&(previous?.festival!==start||!previous||at>previous.time))emit('firework:'+start+':'+i+':'+type,type,i);
    }
   }
  }
  previous=now;return cues;
 }};
}
