import {stimulateTown} from '../../app/runtime-cp58/src/town-response.mjs';
import {readFileSync} from 'node:fs';
import {loadTownNavigation} from '../../app/runtime-cp58/src/town-navigation.mjs';
import {createWorld,step} from '../../app/runtime-cp58/src/simulation.mjs';
import {display} from './k2b-display.mjs';
import {prepareStages} from '../../app/runtime-cp58/src/stage-preparation.mjs';
const assets=new URL('../../app/runtime-cp58/public/assets/',import.meta.url);
const read=name=>JSON.parse(readFileSync(new URL(name+'.json',assets)));
const idle=()=>new Promise(r=>setImmediate(r));
export async function browserTown(seconds,seed){
 const nav=await loadTownNavigation(read,read('runtime-registry'));
 const state=createWorld(nav,seed),ctx=display(nav),tree=nav.activities.objectCatalog['tree.lantern_tree'].position;
 stimulateTown(state,[],{id:'visit-'+state.tick,opening:true});
 await prepareStages(nav,ctx.life.stage,ctx.renderer,idle);
 for(let i=0;i<seconds*20;i++)step(state,nav);
 return {s:state,nav,ctx};
}
