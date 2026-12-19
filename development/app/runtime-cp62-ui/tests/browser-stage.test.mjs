import {test} from 'node:test';
import assert from 'node:assert/strict';
import {browserTown} from '../../../work/runtime-cp60/browser-town.mjs';
import {ACTION_LIBRARY} from '../src/actions.mjs';
import {applyDecision,step,captureControls,restoreControls,restore,serialize} from '../src/simulation.mjs';
import {runInput,abortInput} from '../src/input-session.mjs';
import {createHouseLights} from '../src/house-lights.mjs';
function wish(s,id){
 const trial=ACTION_LIBRARY.find(a=>a.id===id);
 const items=Object.entries(trial.decisions).map(([target,action])=>({kind:'macro',target,action}));
 runInput(s,items,()=>applyDecision(s,trial.decisions),trial.input);
}
for(const [w,seed] of [[0,62417],[120,62417],[400,90210]])test('Loaded GLB, plaza performance and house restoration at '+w+' s',async()=>{
 const {s,nav,ctx}=await browserTown(w,seed),house=createHouseLights();
 const terrain=ctx.scene.getObjectByProperty('name','district00_Terrain');
 assert.equal(terrain.userData.name,'district/00_Terrain');
 const before=captureControls(s);
 wish(s,'shadow_play');for(let i=0;i<165;i++){step(s,nav);ctx.life.frame(s,.05);house.frame(s);}
 const stage=s.setPiece.theatre;
 assert(stage.width>=3.2&&stage.width<=3.7&&stage.height===1.5);assert(nav.theatreVisible(stage));assert(s.setPiece.riseAge>0);
 assert(Math.abs(house.value()-.35)<1e-8);
 const saved=serialize(s),run=(world,n)=>{for(let i=0;i<n;i++){step(world,nav);house.frame(world);}return house.value();};
 s.paused=true;assert.equal(house.frame(s),1);s.paused=false;assert.equal(house.frame(s),1);
 assert(Math.abs(run(s,26)-.35)<1e-8);
 const loaded=restore(saved,nav);assert.equal(createHouseLights().frame(loaded),1);
 abortInput(s);assert.equal(house.frame(s),1);
 restoreControls(loaded,before);assert.equal(house.frame(loaded),1);
 const outgoing=restore(saved,nav);wish(outgoing,'rain');assert.equal(house.frame(outgoing),1);
 assert.equal(run(outgoing,800),1);
});
