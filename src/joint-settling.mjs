import {protectedNow} from './ensemble.mjs';
import {gardenerFor} from './gardener-view.mjs';

// Keep the simulation, ground contacts and hands carrying things authoritative.
// At the end of a pose the next clip sometimes has a different neutral pose.
// Ease across that discontinuity and restore the original before the next solve.
export function createJointSettling(parts) {
  const channels=new Map();
  for(const [key,joint] of parts){
    const [id,bone]=key.split('/');
    if(!id.startsWith('resident.') || !joint.matrixAutoUpdate)continue;
    const head=bone==='anim_head';
    if(!head && !/^anim_(arm|elbow)_(left|right)$/.test(bone))continue;
    if(!channels.has(id))channels.set(id,[]);
    channels.get(id).push({joint,head,pose:joint.quaternion.clone(),shown:joint.quaternion.clone(),blended:false});
  }
  let last=null;
  function restore(){
    for(const list of channels.values())for(const part of list)if(part.blended){
      part.joint.quaternion.copy(part.pose);
      part.blended=false;
    }
  }
  function frame(s,dt){
    // The gardener's tending routine poses him last, after every other view has had its say.
    gardenerFor(parts)?.frame(s);
    const reset=last===null || s.time<last || s.time-last>.22;
    const delta=reset?0:Math.max(0,s.time-last);
    last=s.time;
    for(const [id,list] of channels){
      const r=s.residentActions?.[id];
      const a=s.actors.find(actor=>actor.id===id);
      const occupied=a?.interactionLock || s.residents[id]?.umbrellaOpen>.01 ||
        r?.queuedByUser || ['read_pages','feed_pond','sip_tea','taste_food','water_plants'].includes(r?.action) ||
        ['resident.musician','resident.gardener','resident.water_companion','resident.kite_child','resident.postman','resident.cyclist'].includes(id);
      const authored=reset||protectedNow(s,id)||s.localWalkers?.[id]?.clip||s.eventGuests?.[id]?.authorFeet;
      for(const part of list){
        const q=part.joint.quaternion;
        if(authored||(!part.head&&occupied)||!Number.isFinite(dt)){
          part.shown.copy(q);
          continue;
        }
        part.pose.copy(q);
        if(delta>0){
          const maxRate=part.head?3.6:6.6;
          const rate=part.head?17:25;
          const gap=part.shown.angleTo(q);
          if(gap<.001)part.shown.copy(q);
          else part.shown.slerp(q,Math.min(1-Math.exp(-rate*delta),maxRate*delta/gap));
        }
        q.copy(part.shown);
        part.blended=true;
      }
    }
  }
  return {frame,restore};
}
