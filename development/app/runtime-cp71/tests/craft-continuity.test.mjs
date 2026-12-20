import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceStride} from '../src/living-motion.mjs';
import {createSceneScore,cueFor} from '../src/scene-score.mjs';
import {pondUniforms,syncPond} from '../src/plates/pond-light.mjs';

test('Changing walking speed after a long route cannot skip or reverse a footstep',()=>{
  const a={walked:125.75,actualSpeed:1.04};
  advanceStride(a,.05);
  for(const speed of [.01,0,1,.14,.82,1.1,0,.35]){
    const before=a.stepDistance;
    a.actualSpeed=speed;
    a.walked+=speed*.05;
    advanceStride(a,.05);
    const moved=a.stepDistance-before;
    assert(moved>=0&&moved<.075);
    if(!speed)assert.equal(moved,0);
  }
});
test('Pond reflections stay off at the splice and track actual movements after it',()=>{
  const u=pondUniforms(),s={time:0,boatJourney:{floats:{}},movers:{'animal.duck_0':{p:[8,-1,.69],yaw:1,speed:.6}}};
  syncPond(u,s,new Map(),false);
  assert.equal(u.pondAwake.value,0);
  s.time=5;s.pondFeeding={target:[7,-2,.6],started:4,until:9};
  syncPond(u,s,new Map(),true);
  assert.deepEqual(u.pondSwimmers.value[0].toArray(),[8,1,1,.6]);
  assert.deepEqual(u.pondFeeding.value.toArray(),[7,2,1]);
  assert.equal(u.pondAwake.value,1);
});
test('Sound switches by the selected show and honors explicit quiet',()=>{
 const s={inputSession:{id:'x',phase:'running',staging:{show:'umbrella_bloom'}}};
 assert.equal(cueFor(s),'rain');s.inputSession.items=[{target:'music',action:'rest'}];
 assert.equal(cueFor(s),null);
});
test('A slow or failed score load leaves the main loop audible. Mute cancels the pending cue.',async()=>{
 let start,player;
 const mixer=createSceneScore(()=>player={pause(){this.paused=true;},play(){return new Promise(ok=>start=ok);}});
 const main={paused:false,volume:1};
 const state={time:8,inputSession:{id:'rain1',phase:'running',staging:{show:'paper_snow'}}};
 mixer.update(state,main);state.time+=1;mixer.update(state,main);
 assert.equal(main.volume,1);assert.equal(player.volume,0);
 mixer.stop();start();await Promise.resolve();
 assert.equal(player.paused,true);assert.equal(mixer.status().cue,null);assert.equal(main.volume,1);
});
test('Scoring glides back to the same master with no sudden changes or overlapping scene pieces',async()=>{
 const players=[];
 const mixer=createSceneScore(src=>{const p={src,paused:true,play(){this.paused=false;return Promise.resolve();},pause(){this.paused=true;}};
 players.push(p);return p;});
 const main={paused:false,volume:1};
 const world={time:0,inputSession:{id:'a',phase:'running',staging:{show:'market'}}};
 for(let tick=0;tick<220;tick++){
  world.time=tick*.05;
  if(tick===90)world.inputSession.phase='closing';
  const prev=main.volume;mixer.update(world,main);await Promise.resolve();
  assert(Math.abs(main.volume-prev)<.065);
  assert(players.filter(p=>!p.paused).length<=1);
  if(tick===84)assert(main.volume<.01&&players[0].volume>.99);
 }
 assert.equal(main.volume,1);assert.equal(players[0].paused,true);
});

