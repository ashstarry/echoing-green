import {prepareTheatre} from './paper-theatre.mjs';
import {prepareBon} from './bon-ring.mjs';
import {ACTION_LIBRARY} from './actions.mjs';
import {runInput} from './input-session.mjs';
import {createWorld,applyDecision,step} from './simulation.mjs';

export function installStageSites(nav,data,hash){
 if(data?.version!==1||!hash||data.hash!==hash||data.flight.length!==nav.nodes.length||
    data.normal.some((v,i)=>Math.abs(v-nav.stageCameraSide[i])>1e-6))return false;
 nav.theatreSites=data.theatre;nav.bonSites=data.bon;
 const index=new Map(nav.nodes.map((p,i)=>[p,i])),clear=nav.clearFlight;
 nav.clearFlight=(p,wind)=>index.has(p)?data.flight[index.get(p)]:clear(p,wind);
 return true;
}
export async function prepareStages(nav,stage,renderer,idle,data,hash){
 const tree=nav.activities.objectCatalog['tree.lantern_tree'].position;
 let mark=performance.now();
 const yieldWhenDue=async()=>{if(performance.now()-mark>=8){await idle();mark=performance.now();}};
 if(!installStageSites(nav,data,hash)&&!nav.theatreSites){
  await prepareTheatre(nav,tree,nav.stageCameraSide,yieldWhenDue);
  await prepareBon(nav,tree,yieldWhenDue);
 }
 await stage.warm(renderer,tree,nav.stageCameraSide,yieldWhenDue);
 // Rehearse on disposable worlds. Paths are cached lazily for actual entry nodes.
 for(const id of ['shadow_play','sky_lanterns','bon_dance','rain','market_visit']){
  await yieldWhenDue();
  const rehearsal=createWorld(nav),trial=ACTION_LIBRARY.find(a=>a.id===id);
  const items=Object.entries(trial.decisions).map(([target,action])=>({kind:'macro',target,action}));
  runInput(rehearsal,items,()=>applyDecision(rehearsal,trial.decisions),trial.input);
  step(rehearsal,nav);
 }
}
