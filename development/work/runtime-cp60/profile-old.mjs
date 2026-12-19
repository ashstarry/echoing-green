import {display} from '../runtime-cp59/production-view.mjs';
import {loadTownNavigation} from '../../app/runtime-cp59/src/town-navigation.mjs';
import {prepareTheatre} from '../../app/runtime-cp59/src/paper-theatre.mjs';
import {prepareBon} from '../../app/runtime-cp59/src/bon-ring.mjs';
import {warmDirector} from '../../app/runtime-cp59/src/director.mjs';
import {ACTION_LIBRARY} from '../../app/runtime-cp59/src/actions.mjs';
import {runInput} from '../../app/runtime-cp59/src/input-session.mjs';
import {createWorld,applyDecision,step} from '../../app/runtime-cp59/src/simulation.mjs';
import fs from 'node:fs';
const read=n=>JSON.parse(fs.readFileSync(new URL('../../app/runtime-cp59/public/assets/'+n+'.json',import.meta.url)));
const nav=await loadTownNavigation(read,read('runtime-registry')),ctx=display(nav),tree=nav.activities.objectCatalog['tree.lantern_tree'].position,moon=nav.activities.objectCatalog['moon.paper_crescent'].position;
ctx.life.frame(createWorld(nav),0);
let yields=0;const idle=()=>{yields++;return Promise.resolve();};
for(const [name,fn] of Object.entries({theatre:()=>prepareTheatre(nav,tree,nav.stageCameraSide,idle),bon:()=>prepareBon(nav,tree,idle),director:()=>warmDirector(nav,idle),flight:async()=>{for(const [i,p] of nav.nodes.entries()){if(i%120===0)await idle();nav.clearFlight(p,[moon[0]-tree[0],moon[1]-tree[1]]);}},warm:()=>ctx.life.stage.warm(ctx.renderer,tree,nav.stageCameraSide,idle),...Object.fromEntries(['shadow_play','sky_lanterns','bon_dance','rain','market_visit'].map(id=>[id,async()=>{await idle();const s=createWorld(nav),a=ACTION_LIBRARY.find(x=>x.id===id);runInput(s,Object.entries(a.decisions).map(([target,action])=>({kind:'macro',target,action})),()=>applyDecision(s,a.decisions),a.input);step(s,nav); }]))})){
 const cpu=process.threadCpuUsage();yields=0;await fn();const u=process.threadCpuUsage(cpu);console.log(JSON.stringify({name,yields,ms:(u.user+u.system)/1000}));
}
