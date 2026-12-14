// PL5 item 6: a "small wish" is one whose action is carried by one to three participants or one object (the fox,
// the pond, the laundry, the little cloud, a keepsake, an umbrella, a snack, the leaves, tea, a paper note ...).
// Seen from the whole page such a wish is too small to notice, so while it plays the house dims (house-lights.mjs),
// the follow spot sits on its participants (follow-spot.mjs) and the camera eases in by itself (view-director.mjs
// autoFrame, driven from main.mjs). Town-wide scenes, weather, times of day and set pieces are never small.
import {SWALLOWS,ARRIVAL,LEAVING} from './roof-flight.mjs';
import {actionSubjects} from './action-subjects.mjs';

// town-wide scene events (the whole street gathers): never small
const TOWN_EVENTS=new Set(['festival','market','supper','reunion','rain','snow','quiet','music','lantern','prepare','spring','reopen']);
// macro domains that change the whole town (sky, weather, gatherings); light / breeze only colour a small wish
const TOWN_MACROS=new Set(['weather','day_phase','festival','occasion','street','music','scene','train']);
const SMALL_MACROS={craft:null,cloud:null,paper:new Set(['hang','share','read','collect']),journey:new Set(['deliver']),neighborhood:new Set(['homecoming'])};
const MODIFIERS=new Set(['light','breeze']);
// staged shows that are small by nature (one table, one note, one door, one traveller)
export const SMALL_SHOWS=new Set(['tea','paper_note','homecoming','train']);
const CLOUD='weather.cp02_paper_cloud';
const isSmallItem=i=>i.kind==='object'||i.kind==='resident'||(i.kind==='macro'&&Object.hasOwn(SMALL_MACROS,i.target)&&(!SMALL_MACROS[i.target]||SMALL_MACROS[i.target].has(i.action)));

// null, or {ids:[up to three entity ids carrying the wish, possibly empty while the cast is still being chosen]}
export function smallWish(s){
 const q=s?.inputSession;if(!q||!['running','closing'].includes(q.phase)||q.source==='resume')return null;
 if(q.moment==='eaves'){
  const age=s.time-q.activeAt;
  return age>=ARRIVAL&&age<LEAVING?{ids:SWALLOWS.slice()}:null;
 }
 const st=q.staging;if(st&&st.guard?.othersUnchanged&&!st.precise?.length)return null;
 if(s.setPiece&&s.setPiece.id===q.id)return null;
 const e=s.sceneEvent;if(e&&q.sceneId===e.id&&TOWN_EVENTS.has(e.kind))return null;
 const items=q.items||[];if(!items.length)return null;
 // a staged show is judged by its kind (its sky / light macros only dress it)
 const show=st?.show||null;if(show&&!SMALL_SHOWS.has(show))return null;
 const core=items.filter(i=>!(i.kind==='macro'&&(MODIFIERS.has(i.target)||show&&TOWN_MACROS.has(i.target))));
 if(!show&&items.some(i=>i.kind==='macro'&&TOWN_MACROS.has(i.target)))return null;
 if(!show&&q.moment!=='duckCall'&&(!core.length||!core.every(isSmallItem)))return null;
 const objects=core.filter(i=>i.kind==='object').map(i=>i.target),residents=core.filter(i=>i.kind==='resident').map(i=>i.target);
 if(new Set(objects).size>1&&!residents.length)return null;
 if(new Set(residents).size>3)return null;
 const ids=[];const add=id=>{if(id&&!ids.includes(id)&&ids.length<3)ids.push(id);};
 for(const id of actionSubjects(s))add(id);
 if(!ids.length){for(const id of residents)add(id);for(const id of objects)add(id);}
 if(core.some(i=>i.kind==='macro'&&i.target==='cloud'))add(CLOUD);
 return {ids};
}
// the whole-wish envelope (0..1): in over the first 1.2 s after acceptance, out over the closing bow
const ease=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
// The foreground cue can finish while its residents still have errands to
// complete. The framing can relax while the shared controls remain locked.
// Time is simulation time, so pausing and resuming cannot skip the glide.
export function releaseCloseUp(s){
 const q=s?.inputSession;
 let settled=q?.leadSettledAt??q?.unlockedAt;
 if(q?.moment==='drizzle'&&q.phase==='running'&&s.craftWorld?.pair){
  const end=s.craftWorld.pair.rainEnd;
  if(end==null)return 0;
  settled=Math.max(end-.9,settled??0);
 }
 if(settled==null||!Number.isFinite(s.time))return 0;
 const linger=q.staging?.show==='homecoming'?2.8:1.8;
 return ease((s.time-settled-linger)/1.6);
}
export function smallWishEnvelope(s){
 const q=s?.inputSession;if(!smallWish(s))return 0;
 if(q.moment==='eaves')return ease((s.time-q.activeAt-ARRIVAL)/.95)*ease((LEAVING+q.activeAt-s.time)/1.1);
 const fin=ease((s.time-(q.activeAt??s.time))/1.2);
 const fout=q.phase==='closing'?1-ease((s.time-(q.closingAt??s.time))/1.6):1;
 return fin*Math.min(fout,1-releaseCloseUp(s));
}
export const SMALL_HOUSE=.6,SMALL_ZOOM=1.4,SMALL_SPOT_RADIUS=2.2;
