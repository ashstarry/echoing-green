import assert from 'node:assert/strict';
import {installStageSites} from '../../app/runtime-cp61/src/stage-preparation.mjs';
import {applyResidentWardrobe} from '../../app/runtime-cp61/src/resident-wardrobe.mjs';
import {interpolateWorld} from '../../app/runtime-cp61/src/presentation.mjs';
import {model} from '../../app/runtime-cp61/scripts/offline-model.mjs';
import {readFile} from 'node:fs/promises';
import {loadTownNavigation} from '../../app/runtime-cp61/src/town-navigation.mjs';
import {createLifeView} from '../../app/runtime-cp61/src/life-view.mjs';
import {createWorld,step,restore} from '../../app/runtime-cp61/src/simulation.mjs';
import {localStaging,compileStaging} from '../../app/runtime-cp61/src/sheet-v2.mjs';
import {beginInput,activateInput} from '../../app/runtime-cp61/src/input-session.mjs';
import {queueIntent} from '../../app/runtime-cp61/src/life-plans.mjs';
const read=async n=>JSON.parse(await readFile(new URL('../../app/runtime-cp61/public/assets/'+n+'.json',import.meta.url)));
const m=model(),nav=await loadTownNavigation(read,m.registry);
globalThis.document={createElement:()=>({getContext:()=>({fillText(){},fillRect(){}})})};
applyResidentWardrobe(m);
console.error=(message,geometry)=>{
 let owner;
 m.scene.traverse(o=>{if(o.geometry===geometry)owner=o.userData.runtimeRole||o.userData.runtime_effect_id||o.name;});
 throw Error(message+' ['+owner+']');
};
const seen=new Set();
const inspect=()=>m.scene.traverse(o=>{if(o.geometry&&!seen.has(o.geometry)){seen.add(o.geometry);o.geometry.computeBoundingSphere();if(!Number.isFinite(o.geometry.boundingSphere.radius))throw Error(o.name);}});
const view=createLifeView({...m,activities:nav.activities,nav});

await view.stage.warm({compileAsync(root){root.traverse(o=>{if(o.geometry){o.geometry.computeBoundingSphere();if(!Number.isFinite(o.geometry.boundingSphere.radius))throw Error('pool '+o.name);}});}},nav.activities.objectCatalog['tree.lantern_tree'].position,nav.stageCameraSide,async()=>{});
const sites=await read('stage-sites');
installStageSites(nav,sites,sites.hash);
const saved=createWorld(nav);
delete saved.actors.find(a=>a.id==='resident.kite_child').scale;
const s=restore(JSON.stringify(saved),nav);
view.frame(s,0);
for(let i=0;i<123;i++)step(s,nav);
for(const [text,expected] of [['3','lantern_night'],['1','shadow_play'],['0','spring']]){
 const p=compileStaging(localStaging(text,s),s);
 assert.deepEqual([p.staging.source,p.staging.show,p.staging.scale],['local',expected,'few']);
 assert(beginInput(s,[],{source:'words',listening:true}).accepted);
 const opt={plan:p,source:'words',sourceText:text,quietResponse:true};
 const r=queueIntent(s,p.items,opt,nav.activities.objectCatalog);
 assert(r.accepted);
 activateInput(s,p.items,r.receipt.id,opt);
 for(let i=0;i<320;i++){
  const previous=structuredClone(s);
  step(s,nav);
  // Exercise both the no-argument inspection hook and normal rAF interpolation.
  const presented=i%2?interpolateWorld(previous,s,.02):interpolateWorld(previous,s);
  view.frame(presented,.016);
  if(i%10===0)inspect();
  m.scene.updateMatrixWorld(true);
 }
 console.log(expected+' at few: 320 interpolated frames passed');
}
