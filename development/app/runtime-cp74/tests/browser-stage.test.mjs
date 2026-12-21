import {test} from 'node:test';
import assert from 'node:assert/strict';
import {browserTown} from './support/browser-town.mjs';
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
 assert(nav.stageGroundOrder,'cache accepted with the decoded model and camera');
 const before=captureControls(s);
 wish(s,'shadow_play');for(let i=0;i<165;i++){step(s,nav);ctx.life.frame(s,.05);house.frame(s);}
 const stage=s.setPiece.theatre;
 // At 120 s the first-choice site is [1.664,4.304]. It used to be screened by the old lantern table's lamp
 // (station 1 at 1.76,3.46), so the next site [1.6,4.4] was taken. That lamp now hangs on a hook by the lamp
 // vendor's counter, out of the theatre's sightline, and the first-choice site is used.
 // CP74: the roaming fox and the residents yielding to its turns now
 // leave the north site free in both late snapshots. Pin the measured
 // site and check visibility and actual obstruction separately.
 const expected=new Map([[0,[-1.472,-2.544]],[120,[1.664,4.304]],[400,[1.664,4.304]]]).get(w);
 assert(Math.hypot(stage.center[0]-expected[0],stage.center[1]-expected[1])<1e-8,'original reference site');
 assert(stage.width>=3.2&&stage.width<=3.7&&stage.height===1.5);assert(nav.theatreVisible(stage));assert(nav.theatreClear(stage));assert(s.setPiece.riseAge>0);
 assert(Math.abs(house.value()-.35)<1e-8);
 const saved=serialize(s),run=(world,n)=>{for(let i=0;i<n;i++){step(world,nav);house.frame(world);}return house.value();};
 s.paused=true;assert.equal(house.frame(s),1);s.paused=false;assert.equal(house.frame(s),1);
 assert(Math.abs(run(s,26)-.35)<1e-8);
 const loaded=restore(saved,nav);assert.equal(createHouseLights().frame(loaded),1);
 abortInput(s);assert.equal(house.frame(s),1);
 restoreControls(loaded,before);assert.equal(house.frame(loaded),1);
 const outgoing=restore(saved,nav),prior=serialize(outgoing);
 assert.throws(()=>wish(outgoing,'rain'),/上一句/);assert.equal(serialize(outgoing),prior);
 assert.equal(run(outgoing,800),1);
 wish(outgoing,'rain');assert.equal(house.frame(outgoing),1);assert.equal(run(outgoing,800),1);
});
