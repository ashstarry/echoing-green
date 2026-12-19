import {bonRoute,danceStep} from './bon-ring.mjs';
import {screenGap} from './paper-theatre.mjs';
// Simulation coordinates are (east, north, up). All placements come from the live town.
import {protectedNow} from './ensemble.mjs';

export const clip=x=>Math.max(0,Math.min(1,x));
export const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const durations={sky:24,bon:29,bloom:18,shadow:14};
export const radii=[.46,.59,.49,.64,.52,.66,.54,.61,.48,.63];
export const lanternSizes=Array.from({length:16},(_,i)=>.16+.013*(i%2?8+(i>>1):i>>1));
export const puppetTags='bread letter snow sea moon cat train flower lantern music rain tea kite star bird fish fox bell book umbrella home wind light dance song river tree cake child dream dragon mountain boat rabbit love smoke'.split(' ');
export function plainGreeting(text){
 return /^(?:(?:hi|hello|hey|greetings|good (?:morning|evening|afternoon))(?: there)?(?: (?:little |dear )?(?:town|everyone|neighbors|koyoi))?|(?:你好|您好|早安|晚安)(?:小镇)?|小镇你好)$/iu.test(text.toLowerCase().replace(/[.,!?，。！、？]/g,' ').trim().replace(/\s+/g,' '));
}
export function fallbackReply(plan){
 return plan.resolution?.source==='missing-object-acknowledgement'||['unsupported','unclear','clarify','not_executable'].includes(plan.status)||['unsupported','unclear','clarify'].includes(plan.resolution?.original_status)||plan.resolution?.choice==='greeting';
}
export function choosePiece(sheet,{fallback=false,text='',rotation=0,weather='clear',mood}={}){
 if(Object.values(sheet.guard).some(Boolean))return null;
 if(fallback)return plainGreeting(text)||!text.trim()?null:'shadow';
 const has=(...tags)=>sheet.imagery.some(t=>tags.includes(t));
 if(sheet.kind==='rain')return 'bloom';
 if(sheet.scale==='town'&&rotation%2===1&&has('sea','river','train','cat','dream'))return 'shadow';
 if(!['rain','snow'].includes(weather)&&sheet.kind!=='snow'&&
   (sheet.scale==='town'&&has('dance','song','music')||sheet.kind==='reunion'&&['festive','lively'].includes(sheet.energy)&&rotation%2===1))return 'bon';
 if(sheet.kind==='lantern'&&rotation%2===1||has('star','dream','moon','lantern')&&[sheet.energy,mood].some(v=>['hopeful','longing','gentle'].includes(v)))return 'sky';
 return null;
}
export function stageLayout(kind,nav,free,tree,cameraSide){
 const nearest=(p,nodes)=>nodes.reduce((best,n)=>best==null||distance(p,nav.nodes[n])<distance(p,nav.nodes[best])?n:best,null);
 const space=n=>nav.activities.spaces.nodes[n];
 if(kind==='bon'){
  const route=bonRoute(nav,tree);
  const starts=route.nodes.slice(0,Math.floor(route.nodes.length*.62));
  const slots=free.filter(n=>starts.some(k=>distance(nav.nodes[k],nav.nodes[n])<=.24));
  const best={...route,nodes:slots,samples:slots.length};
  const front=free.filter(n=>(nav.nodes[n][0]-tree[0])*cameraSide[0]+(nav.nodes[n][1]-tree[1])*cameraSide[1]>0);
  const drum=nearest(tree,front),p=nav.nodes[drum];
  const length=Math.hypot(...cameraSide),right=[-cameraSide[1]/length,cameraSide[0]/length];
  const poles=[-1,1].map(sign=>nearest(tree.map((v,i)=>i<2?v+sign*right[i]*(route.radius+1.1):v),free));
  return {...best,drum,poles:poles.map(n=>nav.nodes[n].slice(0,3)),arc:route.nodes,nodes:best.nodes.filter(n=>!p||distance(nav.nodes[n],p)>.68)};
 }
 const nodes=free.filter(n=>space(n)?.umbrellaClear&&!space(n)?.covered&&(kind!=='sky'||clearLaunch(nav,nav.nodes[n])));
 return {nodes:nodes.sort((a,b)=>distance(nav.nodes[a],tree)-distance(nav.nodes[b],tree)),look:tree};
}
export function position(s,id){const g=s.eventGuests?.[id];return g?.active?g.p:s.localWalkers?.[id]?.clip?s.localWalkers[id].root:s.actors.find(a=>a.id===id)?.p;}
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
 const slots=[],limit=kind==='sky'?16:9;
 if(['sky','bloom'].includes(kind)){
  for(const c of sorted){
   if(slots.length===limit)break;
   const a=s.actors.find(a=>a.id===c.id),p=position(s,c.id);
   if(kind==='sky'&&!clearLaunch(nav,p))continue;
   const authored=nav.activities.spaces.residents[c.id];
   const exposed=openSky(nav,p)||authored?.umbrellaClear&&distance(p,authored.position)<.32;
   if(!a||a.interactionLock||!nav.activities.sockets[c.id]?.hands?.right||!(exposed||c.slot&&openSky(nav,[c.slot.x,c.slot.y])))continue;
   if(['resident.cyclist','resident.kite_child','resident.water_companion','resident.musician'].includes(c.id))continue;
   if(slots.some(h=>distance(p,position(s,h.id))<(kind==='sky'?.9:.90)))continue;
   slots.push({id:c.id,place:c.slot?[c.slot.x,c.slot.y]:p.slice(0,2)});
  }
  slots.sort((a,b)=>rank(a)-rank(b));
  if(kind==='sky'&&slots.length){
   const holders=slots.slice();slots.length=0;
   for(let i=0;i<14;i++)slots.push({...holders[i%holders.length],prepareAt:i<holders.length?0:1.5+4*(i-holders.length)/13+.15});
  }
  for(const [i,h] of slots.entries()){
   const fraction=i/Math.max(1,slots.length-1);
   Object.assign(h,kind==='sky'?{size:lanternSizes[i],at:1.5+4*fraction,speed:1.9+.25*((i*7)%17)/16,life:14+4*((i*3)%13)/12}:
    {size:radii[i],at:1+1.6*fraction,color:i%4});
  }
 }
 const cells=sheet.imagery.concat(puppetTags.slice(30).filter(t=>new RegExp('\\b'+t+'s?\\b','i').test(q.sourceText)));
 const drummer=layout.drummer||null;
 return {id:q.id,kind,start:q.activeAt,end:q.activeAt+durations[kind],slots,tree,drummer,drum:nav.nodes[layout.drum]?.slice(0,3)??null,ring:layout.radius??null,freeSamples:layout.samples??null,...(layout.poles?{poles:layout.poles}:{}),
  arc:kind==='bon'?layout.arc:null,
  dancers:kind==='bon'?cast.filter(c=>c.slot&&c.id!==drummer&&layout.nodes.includes(c.node)).slice(0,20).map(c=>c.id):[],
  ...(layout.stage?{theatre:layout.stage}:{}),audience:cast.filter(c=>c.slot&&c.role!=='clearance').map(c=>c.id),onlookers:actors.filter(c=>!c.slot).map(c=>c.id),cells:(cells.length?cells:['moon','bird','dancer']).slice(0,3).map(t=>puppetTags.indexOf(t==='dancer'?'dance':t)),wind:nav.activities.objectCatalog['moon.paper_crescent']?.position};
}
export function advancePiece(s,nav){
 const p=s.setPiece;if(!p)return;
 if(s.time>=p.end){delete s.setPiece;return;}
 if(p.kind==='bon'){
  if(s.sceneEvent?.phase==='active'&&s.cueSheet?.id===s.sceneEvent.id)s.sceneEvent.until=Math.max(s.sceneEvent.until,p.end);
  if(p.formedAt==null&&s.movers['bicycle.street_bicycle']?.tripState==='parked'){
   p.formedAt=s.time;p.end+=Math.max(0,s.time-p.start-2);
  }
  if(p.formedAt!=null)danceStep(s,nav,p);
 }
 if(p.kind==='shadow'&&p.riseAge==null&&s.time>=p.start+1){
  const ready=Object.keys(s.residents).every(id=>{
   const point=position(s,id)||nav.activities.spaces.residents[id]?.position;
   return !point||screenGap(p.theatre,point)>=1.52;
  });
  if(ready){
   p.riseAge=s.time-p.start;p.end+=p.riseAge-1;
   if(s.cueSheet?.setPiece?.id===p.id){
    const sheet=s.cueSheet;Object.assign(sheet.setPiece,{riseAge:p.riseAge,end:p.end});
    sheet.beats.push({t:p.riseAge,type:'raise'},...p.cells.map((cell,i)=>({t:p.riseAge+.6+i*.62,type:'puppet',cell})));
    for(const beat of sheet.beats)if(beat.type==='retire')beat.t=p.end-p.start;
    sheet.beats.sort((a,b)=>a.t-b.t);
   }
  }
  else if(s.time-p.start>=8){
   const q=s.inputSession;
   q.theatreFallback=s.weather==='rain'?'bloom':'sky';delete q.scenery;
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
 if(s.setPiece){s.retiringPiece={...s.setPiece,close:s.time,end:s.time+.7};delete s.setPiece;}
}
export function opening(p,h,t){
 const age=t-p.start,close=Math.min(p.end-t,p.close==null?Infinity:.7-(t-p.close));
 return clip((age-h.at)/.35)*clip((close-(h.at-1)*.55)/.35);
}
