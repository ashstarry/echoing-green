import {actionSubjects} from './action-subjects.mjs?v=cp53-town-conversations-8592db76904f';

// Keep the overview unless the user chooses a closer view. For a small paper
// or neighborhood task, that view should follow a real worker, not a landmark.
export function liveWishFocus(s,fallback=null){
 const q=s.inputSession;
 if(q?.phase!=='running')return fallback;
 if(s.sceneEvent?.kind==='music'&&s.sceneEvent.id===q.sceneId)return 'resident.musician';
 if(s.sceneEvent?.kind==='reunion'&&s.sceneEvent.id===q.sceneId){
  const pairs=s.sceneEvent.conversations||[];
  if(pairs.some(p=>p.first===fallback||p.second===fallback))return fallback;
  // Prefer a conversation on the camera-facing side of the crown.
  const near=pairs.reduce((best,pair)=>{
   const actor=s.actors.find(a=>a.id===pair.first);
   return actor&&(!best||actor.p[1]<best.p[1])?actor:best;
  },null);
  if(near)return near.id;
 }
 const local=q.items?.some(i=>i.kind==='macro'&&(i.target==='paper'&&['hang','share','read','collect'].includes(i.action)||i.target==='neighborhood'&&['spring','prepare','reopen'].includes(i.action)));
 return local?actionSubjects(s)[0]||fallback:fallback;
}
