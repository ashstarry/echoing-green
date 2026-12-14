// VF2 follow-spot: for a small scene (one or two people, one place) one soft warm pool of light sits on the
// action, like a lantern held over the spot, and follows the lead if the lead walks. Bounded cone, soft edge,
// no halo geometry. With an "only this" request the pool is smaller and nothing else dims.
import * as THREE from 'three';
import {actionSubjects} from './action-subjects.mjs';
import {BOW_SECONDS} from './sky-grade.mjs';
import {smallWish,SMALL_SPOT_RADIUS} from './small-wish.mjs';
export const SPOT_SHOWS=new Set(['tea','paper_note','homecoming','train','music','rest','reunion']);
// small-wish spot: height above the lead and strength (tuned in the browser, pl5)
const SPOT_HIGH=2.6;export let SMALL_SPOT_GAIN=+(new URLSearchParams(globalThis.location?.search||'').get('spotgain')??4);
const ease=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
export function spotKind(s){
 const q=s.inputSession,st=q?.staging;
 if(!q||!['running','closing'].includes(q.phase))return null;
 // PL5 item 6: every small wish (staged or not) gets the spot, a wider pool (SMALL_SPOT_RADIUS) on its participants
 if(smallWish(s)&&!st?.guard?.othersUnchanged)return 'small';
 if(!st)return null;
 if(st.guard?.othersUnchanged)return st.precise?.length?'only':null;
 if(SPOT_SHOWS.has(st.show))return 'scene';
 if(!st.show&&st.precise?.length)return 'precise';
 return null;
}
export function spotEnvelope(s){
 const q=s.inputSession;if(!spotKind(s))return 0;
 const fadeIn=ease((s.time-(q.activeAt??s.time))/.8);
 const fadeOut=q.phase==='closing'?1-ease((s.time-(q.closingAt??s.time)-BOW_SECONDS*.5)/1):1;
 return fadeIn*fadeOut;
}
// The place of the action: the lead of the staging, its job actor, a conversation pair or the musician.
export function spotLead(s){
 const q=s.inputSession,st=q?.staging,items=q?.items||[];
 const small=smallWish(s);if(small?.ids.length&&!st?.precise?.length)return {ids:small.ids};
 const e=s.sceneEvent;
 const precise=st?.precise?.length?items.find(i=>i.kind==='resident'||i.kind==='object')?.target:null;
 if(precise)return {ids:[precise]};
 if(st?.show==='reunion'&&e?.kind==='reunion'){
  const pair=[...(e.conversations||[])].sort((a,b)=>a.since-b.since)[0];
  if(pair)return {ids:[pair.first,pair.second]};
 }
 if(st?.show==='music')return {ids:['resident.musician']};
 const subjects=actionSubjects(s);
 if(subjects.length)return {ids:subjects.slice(0,2)};
 // A gathered small scene (rest, music circle): the guest nearest the lantern tree carries the pool.
 if(e&&q.sceneId&&e.id===q.sceneId&&['gather','active'].includes(e.phase)){
  const tree=s.actors.find(a=>a.id==='resident.musician')?.p||[-.2347,-.6956];
  // Arrived guests first; until someone arrives the pool walks in with the guest closest to the tree.
  const guests=Object.keys(e.slots||{}).map(id=>[id,s.actors.find(a=>a.id===id)]).filter(([,a])=>a);
  const settled=([,a])=>a.mode==='idle'&&!a.path?.length?0:3;
  guests.sort((x,y)=>settled(x)+Math.hypot(x[1].p[0]-tree[0],x[1].p[1]-tree[1])-settled(y)-Math.hypot(y[1].p[0]-tree[0],y[1].p[1]-tree[1]));
  if(guests.length)return {ids:[guests[0][0]]};
 }
 if(st?.show==='homecoming')return {ids:['resident.returning_resident']};
 if(st?.show==='train')return {ids:['resident.station_traveler']};
 return {ids:[]};
}
export function createFollowSpot({scene,entities}){
 const light=new THREE.SpotLight(0xffc684,0,8.5,.30,1,0);light.name='VF2 follow-spot';light.castShadow=false;
 const target=new THREE.Object3D();target.name='VF2 follow-spot target';scene.add(light,target);light.target=target;
 const at=new THREE.Vector3(),want=new THREE.Vector3(),tmp=new THREE.Vector3();let last=null,placed=false,alpha=0;
 function locate(s){
  const lead=spotLead(s);let n=0;want.set(0,0,0);
  for(const id of lead.ids){const o=entities.get(id);if(!o)continue;o.getWorldPosition(tmp);if(!Number.isFinite(tmp.x))continue;want.add(tmp);n++;}
  if(n){want.multiplyScalar(1/n);return true;}
  return false;
 }
 return {light,frame(s){
  const kind=spotKind(s),env=spotEnvelope(s);
  const dt=last===null||s.time<last-1?1:Math.max(0,Math.min(1,s.time-last));if(last===null||s.time>last||s.time<last-1)last=s.time;
  if(!kind||env<=0||!locate(s)){alpha=Math.max(0,alpha-dt*2);if(!kind)placed=false;}
  else{if(!placed){at.copy(want);placed=true;}else at.lerp(want,Math.min(1,dt*3));alpha=env;}
  const only=kind==='only',small=kind==='small';
  // A low lantern: it lights the people and the ground around them, never the canopy or roof above.
  // (small: a pool of about SMALL_SPOT_RADIUS around the participants, from a little higher)
  light.angle=only?.46:small?Math.atan(SMALL_SPOT_RADIUS/SPOT_HIGH):.62;const w=s.dayWeights||{dusk:1},sky=(w.night||0)+.85*(w.dusk||0)+.75*(w.dawn||0)+.6*(w.day||0);const tea=s.inputSession?.staging?.show==='tea';light.color.setHex(tea?0xffb262:0xffc684);light.intensity=alpha*(only?3:small?SMALL_SPOT_GAIN*(.39+.38*ease((s.time-s.inputSession.activeAt-2.2)/2)):tea?8:6)*sky;light.visible=true;
  const hgt=small?SPOT_HIGH:2.15;light.position.set(at.x+.12,at.y+hgt,at.z+.22);target.position.set(at.x,at.y,at.z);target.updateMatrixWorld();
  return alpha;
 },state:()=>({alpha,at:at.toArray().map(v=>+v.toFixed(2))})};
}
