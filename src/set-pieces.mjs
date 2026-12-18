import {advanceParade} from './rain-staging.mjs';
import {headGap} from './head-scale.mjs';
import {chooseRing,danceStep} from './bon-ring.mjs';
import {seatAudience} from './audience-walk.mjs';
import {onHatch} from './paper-theatre.mjs';
import {replyLines} from './show-palettes.mjs';
// How long the plaza gets to clear the theatre's ground before the show gives up and releases lanterns instead.
// It was 2.85 s: on a busy plaza two wishes in three never got their theatre (lead's survey), so a dragon and a wish
// for hope looked the same. The light has already changed and the audience is walking, so the wait is not empty.
export const THEATRE_PATIENCE=6.5;
// Simulation coordinates are (east, north, up). All placements come from the live town.
import {protectedNow} from './ensemble.mjs';
import {SEA_DURATION,SEA_CUT,SEA_LOOK,SEA_LOOKOUT,seaExtras,DECK_SPOTS,deckPath,walkerPath} from './far-sea.mjs';

export const clip=x=>Math.max(0,Math.min(1,x));
export const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const durations={sky:31,bon:29,bloom:18,shadow:18,sea:SEA_DURATION};
export const radii=[.46,.59,.49,.64,.52,.66,.54,.61,.48,.63];
export const lanternSizes=Array.from({length:16},(_,i)=>.16+.013*(i%2?8+(i>>1):i>>1));
import {puppetTags,plainGreeting} from './puppet-vocabulary.mjs';
export {puppetTags,plainGreeting};
export function fallbackReply(plan){
 return plan.resolution?.source==='missing-object-acknowledgement'||['unsupported','unclear','clarify','not_executable'].includes(plan.status)||['unsupported','unclear','clarify'].includes(plan.resolution?.original_status)||plan.resolution?.choice==='greeting';
}
export function choosePiece(plan){return plan.pieceKind??null;}
export function legacyPiece(sheet,{fallback=false,text='',rotation=0,weather='clear',mood}={}){
 if(Object.values(sheet.guard).some(Boolean))return null;
 if(fallback)return plainGreeting(text)||!text.trim()?null:'shadow';
 const has=(...tags)=>sheet.imagery.some(t=>tags.includes(t));
 if(sheet.kind==='rain')return 'bloom';
 // VF5: the sea opens the far screen beyond the rim; the shadow play keeps rivers, trains, cats and dreams.
 if(has('sea')&&!['rain','snow'].includes(weather)&&sheet.kind!=='snow')return 'sea';
 if(sheet.scale==='town'&&rotation%2===1&&has('river','train','cat','dream'))return 'shadow';
 if(!['rain','snow'].includes(weather)&&sheet.kind!=='snow'&&
   (sheet.scale==='town'&&has('dance','song','music')||sheet.kind==='reunion'&&['festive','lively'].includes(sheet.energy)&&rotation%2===1))return 'bon';
 if(sheet.kind==='lantern'&&rotation%2===1||has('star','dream','moon','lantern')&&[sheet.energy,mood].some(v=>['hopeful','longing','gentle'].includes(v)))return 'sky';
 return null;
}
export function stageLayout(kind,nav,free,tree,cameraSide,stop){
 const nearest=(p,nodes)=>nodes.reduce((best,n)=>best==null||distance(p,nav.nodes[n])<distance(p,nav.nodes[best])?n:best,null);
 const space=n=>nav.activities.spaces.nodes[n];
 if(kind==='bon'){
  const site=chooseRing(nav,tree,stop);
  if(!site)return {nodes:[],arc:[]};
  const {center,radius}=site,length=Math.hypot(...cameraSide);
  const right=[-cameraSide[1]/length,cameraSide[0]/length];
  // Three short lantern poles stand on paving outside the dancers' path, fanned behind the ring (straight back
  // and about 70 degrees to either side, away from the camera). Seen from the fixed view their lanterns then hang
  // above the far dancers or beyond the ring's ends, never across the people.
  const base=Math.atan2(-cameraSide[1],-cameraSide[0]);
  // Any supported paving node on the ring's own level will do, as long as it is clear of the dancers' band.
  const paving=nav.nodes.flatMap((q,n)=>Math.abs(q[2]-center[2])<.12&&distance(q,center)>=radius+.5&&distance(q,center)<=radius+1.25?[n]:[]);
  const poles=[];
  for(const want of [0,1.22,-1.22])for(const turn of [0,.3,-.3,-Math.sign(want)*.55]){
   const angle=base+want+turn,t=[center[0]+Math.cos(angle)*(radius+.85),center[1]+Math.sin(angle)*(radius+.85)];
   const n=nearest(t,paving);
   if(n!=null&&distance(nav.nodes[n],t)<=.45&&poles.every(m=>distance(nav.nodes[m],nav.nodes[n])>=1.6)){poles.push(n);break;}
  }
  const nodes=site.nodes;
  return {...site,nodes,samples:nodes.length,arc:nodes,look:center,poles:poles.map(n=>nav.nodes[n].slice(0,3))};
 }
 if(kind==='sea'){
  // VF5b: the neighbours walk out to the plaza's east edge and the pond's bank and stand in a loose line facing the
  // sea: only free paving east of x 2.3 and within 0.4 units of the east-most free paving of its own row is offered.
  // VF6: the bank line runs along the pond (y -1.9 .. 1.2) and is ordered from the bridge's west landing outward.
  const open=free.filter(n=>{const p=nav.nodes[n],space=nav.activities.spaces.nodes[n];return p[0]>=2.3&&p[1]>=-1.9&&p[1]<=1.2&&!space?.covered;});
  const row=p=>Math.round(p[1]/.32),east=new Map();for(const n of open){const p=nav.nodes[n];east.set(row(p),Math.max(east.get(row(p))??-Infinity,p[0]));}
  const nodes=open.filter(n=>{const p=nav.nodes[n];return p[0]>=east.get(row(p))-(nav.headRadii ? .70 : .4);})
   .sort((a,b)=>distance(nav.nodes[a],SEA_LOOKOUT)-distance(nav.nodes[b],SEA_LOOKOUT));
  // Only the stretch of bank nearest the landing is offered, so the line forms by the water and not across the plaza.
  const near=nodes.filter(n=>distance(nav.nodes[n],SEA_LOOKOUT)<=(nav.headRadii?2.35:1.75));
  return {nodes:near.length>=6?near:nodes.slice(0,12),look:SEA_LOOK};
 }
 const order=nav.stageGroundOrder;
 if(order?.tree===tree&&order.clearFlight===nav.clearFlight&&order[kind]){
  const allowed=new Set(free);
  return {nodes:order[kind].filter(n=>allowed.has(n)),look:tree};
 }
 const nodes=free.filter(n=>space(n)?.umbrellaClear&&!space(n)?.covered&&(kind!=='sky'||clearLaunch(nav,nav.nodes[n])));
 return {nodes:nodes.sort((a,b)=>distance(nav.nodes[a],tree)-distance(nav.nodes[b],tree)),look:tree};
}
export function position(s,id){if(id==='resident.cyclist')return s.movers['bicycle.street_bicycle'].p;const g=s.eventGuests?.[id];return g?.active?g.p:s.localWalkers?.[id]?.clip?s.localWalkers[id].root:s.actors.find(a=>a.id===id)?.p;}
export function clearLaunch(nav,p){
 const cat=nav.activities.objectCatalog,tree=cat['tree.lantern_tree'].position,moon=cat['moon.paper_crescent'].position;
 return openSky(nav,p)&&(!nav.clearFlight||nav.clearFlight(p,[moon[0]-tree[0],moon[1]-tree[1]]));
}
export function openSky(nav,p){
 const x=Math.round((p[0]-nav.origin[0])/nav.step),y=Math.round((p[1]-nav.origin[1])/nav.step);
 const space=nav.activities.spaces.nodes[nav.grid[x+','+y]];
 return space?.umbrellaClear&&!space.covered;
}
export function makePiece(s,nav,kind,sheet,cast,layout={}){
 const q=s.inputSession,tree=nav.activities.objectCatalog['tree.lantern_tree'].position;
 const actors=cast.filter(c=>!protectedNow(s,c.id)&&c.role!=='lead'&&position(s,c.id));
 const rank=c=>distance(position(s,c.id),tree);
 const sorted=actors.sort((a,b)=>Number(!a.slot)-Number(!b.slot)||rank(a)-rank(b));
 const reserved=kind==='bloom'?actors.filter(c=>c.canopy):[];
 const slots=[],limit=kind==='sky'?16:9;
 if(['sky','bloom'].includes(kind)){
  for(const c of reserved.length>=5?reserved:sorted){
   if(slots.length===limit)break;
   const a=s.actors.find(a=>a.id===c.id),p=position(s,c.id);
   if(kind==='sky'&&!clearLaunch(nav,p))continue;
   const authored=nav.activities.spaces.residents[c.id];
   const exposed=openSky(nav,p)||authored?.umbrellaClear&&distance(p,authored.position)<.32;
   if(!a||a.interactionLock||!nav.activities.sockets[c.id]?.hands?.right||!(exposed||c.slot&&openSky(nav,[c.slot.x,c.slot.y])))continue;
   if(['resident.cyclist','resident.kite_child','resident.water_companion','resident.musician'].includes(c.id))continue;
   if(!c.canopy&&slots.some(h=>distance(p,position(s,h.id))<(kind==='sky'?.9:.90)))continue;
   slots.push({id:c.id,place:c.slot?[c.slot.x,c.slot.y]:p.slice(0,2)});
  }
  slots.sort((a,b)=>kind==='bloom'?a.place[0]-b.place[0]||a.place[1]-b.place[1]:rank(a)-rank(b));
  if(kind==='sky'&&slots.length){
   const holders=slots.slice();slots.length=0;
   for(let i=0;i<14;i++)slots.push({...holders[i%holders.length],prepareAt:i<holders.length?0:1.5+6.2*(i-holders.length)/13+.15});
  }
  for(const [i,h] of slots.entries()){
   const fraction=i/Math.max(1,slots.length-1);
   Object.assign(h,kind==='sky'?{size:1.35*lanternSizes[i],at:1.5+6.2*fraction,speed:1.9+.25*((i*7)%17)/16,life:21.5+2*((i*3)%13)/12}:
    {size:radii[i],at:1+1.6*fraction,color:i%4});
  }
 }
 const cells=q.staging?sheet.imagery:sheet.imagery.concat(puppetTags.slice(30).filter(t=>new RegExp('\\b'+t+'s?\\b','i').test(q.sourceText)));
 const drummer=layout.drummer||null;
 const variant=q.staging?.wing;
 const sea=kind==='sea'?{...seaExtras(q.sourceText),...(variant?{variant}:{}),bell:s.train?.mode==='dwell'&&(!variant||variant==='railsky')}:null;
 // VF6: the two watchers standing nearest the bridge's west landing walk on up the bridge pair's lane onto the deck
 // (the kite child keeps its tether in the open). Each starts once it has reached its plaza slot.
 if(sea){
  const lane=deckPath(nav.activities.eventTrips?.['resident.water_companion']);
  if(lane){
   const portal=lane[0].p,order=cast.filter(c=>c.slot&&c.role==='chorus'&&c.id!=='resident.kite_child'&&!protectedNow(s,c.id))
    .sort((a,b)=>distance([a.slot.x,a.slot.y],portal)-distance([b.slot.x,b.slot.y],portal));
   sea.deck=order.slice(0,DECK_SPOTS.length).map((c,i)=>{const from=[c.slot.x,c.slot.y],w=walkerPath(lane,from),spot=DECK_SPOTS[i];
    const at=i?Math.max(spot.at,DECK_SPOTS[0].at+headGap(nav,c.id,order[0].id,0)):spot.at;
    return {id:c.id,from,spot:i,length:+(at-w.offset).toFixed(4),arrive:+(c.startAt-q.activeAt+c.pathLength/c.speed).toFixed(4)};}).filter(w=>w.length>.3&&distance(w.from,portal)<1.6);
  }
 }
 return {id:q.id,kind,...(kind==='bloom'?{parade:true,untilRain:q.activeAt+durations.bloom}:{}),start:q.activeAt,end:q.activeAt+durations[kind],slots,...(sea?{sea}:{}),tree,drummer,drum:layout.drum==null?null:layout.center.slice(0,3),...(layout.tree?{treeRing:true,drumAt:layout.drumAt.slice(0,3)}:{}),ring:layout.radius??null,freeSamples:layout.samples??null,...(layout.poles?{poles:layout.poles}:{}),
  arc:kind==='bon'?layout.arc:null,
  dancers:kind==='bon'?cast.filter(c=>c.slot&&c.id!==drummer&&layout.nodes.includes(c.node)).slice(0,20).map(c=>c.id):[],
  ...(layout.stage?{theatre:layout.stage}:{}),audience:cast.filter(c=>c.slot&&c.role!=='clearance').map(c=>c.id),onlookers:actors.filter(c=>!c.slot).map(c=>c.id),cells:(cells.length?cells:['moon','bird','dancer']).slice(0,3).map(t=>puppetTags.indexOf(t==='dancer'?'dance':t)),...(sheet?.giant?{leadScale:1.3}:{}),wind:nav.activities.objectCatalog['moon.paper_crescent']?.position};
}
export function advancePiece(s,nav){
 const p=s.setPiece;if(!p)return;
 if(s.time>=p.end){delete s.setPiece;return;}
 if(p.kind==='bloom')advanceParade(p,s.time-p.start,id=>position(s,id));
 if(p.kind==='bon'){
  p.rise=clip((s.time-p.start-1.45)/.30);
  if(s.sceneEvent?.phase==='active'&&s.cueSheet?.id===s.sceneEvent.id)s.sceneEvent.until=Math.max(s.sceneEvent.until,p.end);
  if(p.formedAt==null&&s.movers['bicycle.street_bicycle']?.tripState==='parked'){
   p.formedAt=s.time;p.end+=Math.max(0,s.time-p.start-2);
  }
  danceStep(s,nav,p);
 }
 // VF6: a deck watcher sets off up the bridge only once it really stands on its plaza slot (crowds can delay it).
 if(p.kind==='sea')for(const w of p.sea?.deck||[])if(w.reached==null){const a=position(s,w.id);if(a&&distance(a,w.from)<.2)w.reached=+(s.time-p.start).toFixed(4);}
 if(p.kind==='shadow'&&s.cueSheet?.setPiece?.id===p.id)seatAudience(s,nav,p);
 if(p.kind==='shadow'&&p.riseAge==null&&s.time>=p.start+.35){
  const ready=Object.keys(s.residents).every(id=>{
   const point=position(s,id)||nav.activities.spaces.residents[id]?.position;
   return !point||!onHatch(p.theatre,point);
  });
  const clearMovers=Object.entries(s.movers).every(([id,m])=>!['ride','creature_walk'].includes(nav.activities.clips[id].motion)||!onHatch(p.theatre,m.p));
  if(ready&&clearMovers){
   p.hatchAge=s.time-p.start;p.riseAge=p.hatchAge+.80;p.end=p.start+p.riseAge+durations.shadow;
   if(s.cueSheet?.setPiece?.id===p.id){
    const sheet=s.cueSheet;Object.assign(sheet.setPiece,{hatchAge:p.hatchAge,riseAge:p.riseAge,end:p.end});
    sheet.beats.push({t:p.hatchAge,type:'hatch'},{t:p.riseAge,type:'raise'},...p.cells.map((cell,i)=>({t:p.riseAge+.6+i*.62,type:'puppet',cell})));
    for(const beat of sheet.beats)if(beat.type==='retire')beat.t=p.end-p.start;
    sheet.beats.sort((a,b)=>a.t-b.t);
   }
  }
  else if(s.time-p.start>=THEATRE_PATIENCE){
   const q=s.inputSession;
   q.theatreFallback=s.weather==='rain'?'bloom':'sky';delete q.scenery;
   // the slip must not promise shadows that never came
   if(q.replyLine===replyLines.shadow_play)q.replyLine=replyLines[q.theatreFallback==='bloom'?'umbrella_bloom':'sky_lanterns'];
   s.retiringPiece={...p,close:s.time,end:s.time+.7};
   const next=makePiece(s,nav,q.theatreFallback,q.sceneSheet,s.cueSheet.cast);
   if(next.slots.length){next.id=p.id+'/fallback';next.start=s.time;next.end=s.time+durations[next.kind];s.setPiece=next;s.cueSheet.setPiece=structuredClone(next);}
   else{q.theatreFallback='wave';q.waveAt=s.time;q.mood='greeting';delete s.setPiece;}
  }
 }
 if(p.kind==='sky')for(const h of p.slots)if(!h.origin&&s.time>=p.start+h.at){
  const a=position(s,h.id);
  if(!clearLaunch(nav,a)){
   const alternate=p.slots.find(other=>other.id!==h.id&&clearLaunch(nav,position(s,other.id)));
   if(alternate)h.id=alternate.id;
  }
  const launch=position(s,h.id);
  if(clearLaunch(nav,launch)){h.origin=launch.slice(0,3);h.releasedAt=s.time-p.start;}
 }
}
export function retractPiece(s){
 if(s.setPiece){s.retiringPiece={...s.setPiece,close:s.time,end:s.time+(s.setPiece.kind==='sea'?SEA_CUT:s.setPiece.theatre?.garland!=null?1.5:.7)};delete s.setPiece;}
}
export function opening(p,h,t){
 const age=t-p.start,close=Math.min(p.end-t,p.close==null?Infinity:.7-(t-p.close));
 return clip((age-h.at)/.35)*clip((close-(h.at-1)*.55)/.35);
}
