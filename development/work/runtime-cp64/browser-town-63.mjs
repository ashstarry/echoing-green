import {stimulateTown} from '../../app/runtime-cp63/src/town-response.mjs';
import {readFileSync} from 'node:fs';
import {loadTownNavigation} from '../../app/runtime-cp63/src/town-navigation.mjs';
import {createWorld,step} from '../../app/runtime-cp63/src/simulation.mjs';
import {display} from './production-view-63.mjs';
import {prepareStages} from '../../app/runtime-cp63/src/stage-preparation.mjs';
const assets=new URL('../../app/runtime-cp63/public/assets/',import.meta.url);
const read=name=>JSON.parse(readFileSync(new URL(name+'.json',assets)));
const {createHash}=await import('node:crypto');
const hash=createHash('sha256').update(readFileSync(new URL('town.glb',assets))).digest('hex');
const idle=()=>new Promise(r=>setImmediate(r));
export async function browserTown(seconds,seed){
 const nav=await loadTownNavigation(read,read('runtime-registry'));
 const state=createWorld(nav,seed),ctx=display(nav),tree=nav.activities.objectCatalog['tree.lantern_tree'].position;
 stimulateTown(state,[],{id:'visit-'+state.tick,opening:true});
 ctx.life.frame(state,0);
 await prepareStages(nav,ctx.life.stage,ctx.renderer,idle,read('stage-sites'),hash);
 for(let i=0;i<seconds*20;i++)step(state,nav);
 ctx.life.frame(state,.05);return {s:state,nav,ctx};
}
