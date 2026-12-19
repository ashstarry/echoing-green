import {prepareTheatre} from './paper-theatre.mjs';
import {warmDirector} from './director.mjs';
import {prepareBon} from './bon-ring.mjs';
import {ACTION_LIBRARY} from './actions.mjs';
import {runInput} from './input-session.mjs';
import {createWorld,applyDecision,step} from './simulation.mjs';

export async function prepareStages(nav,stage,renderer,idle){
 const tree=nav.activities.objectCatalog['tree.lantern_tree'].position;
 await prepareTheatre(nav,tree,nav.stageCameraSide,idle);
 await prepareBon(nav,tree,idle);await warmDirector(nav,idle);
 const moon=nav.activities.objectCatalog['moon.paper_crescent'].position;
 const drift=[moon[0]-tree[0],moon[1]-tree[1]];
 for(let i=0;i<nav.nodes.length;i++){
  if(i%120===0)await idle();
  nav.clearFlight(nav.nodes[i],drift);
 }
 await stage.warm(renderer,tree,nav.stageCameraSide,idle);
 // Exercise the same dispatch and routing branches while the loading
 // curtain is up. Only immutable navigation lookups carry into live play.
 for(const id of ['shadow_play','sky_lanterns','bon_dance','rain','market_visit']){
  await idle();
  const rehearsal=createWorld(nav),trial=ACTION_LIBRARY.find(a=>a.id===id);
  const items=Object.entries(trial.decisions).map(([target,action])=>({kind:'macro',target,action}));
  runInput(rehearsal,items,()=>applyDecision(rehearsal,trial.decisions),trial.input);
  step(rehearsal,nav);
 }
}
