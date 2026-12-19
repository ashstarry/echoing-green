import {readFile} from 'node:fs/promises';
import {createWorld,step} from '../../app/runtime-cp62/src/simulation.mjs';
import {loadTownNavigation} from '../../app/runtime-cp62/src/town-navigation.mjs';
import {queueIntent} from '../../app/runtime-cp62/src/life-plans.mjs';
import {inputBusy,beginInput,activateInput} from '../../app/runtime-cp62/src/input-session.mjs';
import {protectedNow,ensemblePose} from '../../app/runtime-cp62/src/ensemble.mjs';
import {model} from '../../app/runtime-cp62/scripts/offline-model.mjs';
import {skyClearance} from '../../app/runtime-cp62/src/set-piece-geometry.mjs';
const asset=async n=>JSON.parse(await readFile(new URL('../../app/runtime-cp62/public/assets/'+n+'.json',import.meta.url)));
const nav=await loadTownNavigation(asset,await asset('runtime-registry'));
const records=(await readFile('outputs/koyoi-2.0-kernel/k3/live-v2-k3b/results.jsonl','utf8')).trim().split('\n').map(JSON.parse);
const sites=await asset('stage-sites');
nav.stageCameraSide=sites.normal;
nav.theatreSites=sites.theatre;
nav.bonSites=sites.bon;
const index=new Map(nav.nodes.map((p,i)=>[p,i]));
const clear=skyClearance(model().scene,nav.activities.objectCatalog['tree.lantern_tree'].position[2]);
nav.clearFlight=(p,wind)=>sites.flight[index.get(p)]??clear(p,wind);
const base=createWorld(nav);
function cast(s){
 const q=s.inputSession,e=s.sceneEvent,ids=new Set(q.items.filter(i=>i.kind==='resident').map(i=>i.target));
 if(e&&e.id===q.sceneId){
  for(const id of Object.keys({...e.slots,...e.returnSlots}))ids.add(id);
  if(s.cueSheet?.id===e.id)for(const c of s.cueSheet.cast)if(c.slot||c.role==="lead")ids.add(c.id);
  for(const g of Object.values(s.eventGuests))if(g.active&&g.eventId===e.id)ids.add(g.id);
 }
 for(const w of [s.craftWorld,s.paperWorld,s.neighborhoodWorld])if(w.eventId&&w.eventId===q.sceneId)for(const j of w.jobs)ids.add(j.actor);
 for(const h of s.setPiece?.slots||[])ids.add(h.id);
 return [...ids].filter(id=>s.residents[id]);
}
function point(s,id){return s.eventGuests[id]?.active?s.eventGuests[id].p:s.localWalkers[id]?.root||s.actors.find(a=>a.id===id)?.p||nav.activities.spaces.residents[id].position;}
for(const age of [0,120,400]){
 while(base.time<age)step(base,nav);
 for(const show of ['market','reunion','bon_dance','sky_lanterns','tea']){
  const s=structuredClone(base),r=records.find(r=>r.show===show&&!r.precise&&r.reading!=='greeting');
  const plan={staging:r.staging,event:r.event,pieceKind:r.pieceKind,items:r.items,summary:show};
  beginInput(s,[],{source:'words',listening:true});
  const result=queueIntent(s,r.items,{continueInput:true,plan,source:'words',sourceText:r.text,quietResponse:true},nav.activities.objectCatalog);
  if(!result.accepted)throw Error(show);
  activateInput(s,r.items,result.receipt.id,{plan,sourceText:r.text});
  let poses=[],piece=null,close,unlock,home,standing,moved=new Set(),guests;
  for(let i=0;i<2400;i++){
   const q=s.inputSession;
   const before=close==null?Object.fromEntries(cast(s).filter(id=>{
    const a=s.actors.find(a=>a.id===id),g=s.eventGuests[id];
    return !protectedNow(s,id)&&!(a?.mode==='walk'&&a.actualSpeed>.001)&&!s.localWalkers[id]?.clip&&(!nav.activities.spaces.residents[id]?.seated||g?.active&&g.stand===1);
   }).map(id=>[id,point(s,id).slice(0,3)])):null;
   step(s,nav);
   piece??=s.setPiece?.kind;
   if(unlock==null&&!inputBusy(s))unlock=s.time-age;
   if(close==null&&(s.sceneEvent?.phase==='closing'&&s.sceneEvent.id===q.sceneId||q.phase==='closing')){
    close=s.time;standing=before;guests=Object.values(s.eventGuests).filter(g=>g.active&&g.eventId===q.sceneId).map(g=>g.id);
   }
   if(close!=null){
    if(s.time-close<1.5-1e-8)for(const [id,p] of Object.entries(standing))if(Math.hypot(...point(s,id).slice(0,3).map((v,k)=>v-p[k]))>1e-6)moved.add(id);
    if(Math.abs(s.time-close-.75)<1e-6)poses=Object.keys(standing).filter(id=>ensemblePose(s,id,nav.activities.spaces)?.mood==='bow');
    if(home==null&&guests.every(id=>!s.eventGuests[id].active))home=s.time-close;
    if(s.time-close>=1.5&&home!=null)break;
   }
  }
  console.log(JSON.stringify({age,show,piece,poses,id:r.id,close:close==null?null:close-age,unlock,guests:guests?.length,home,standing:Object.keys(standing||{}),moved:[...moved]}));
 }
}
