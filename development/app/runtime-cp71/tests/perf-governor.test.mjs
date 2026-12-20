import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createGovernor,GOVERNOR_STEPS,patchLightLoops} from '../src/render-perf.mjs';

// Frames are timed by a cost model that depends on the current scale (pixels ~ scale²), quantised to a 60 Hz display.
function run(gov,seconds,cost,t0){let t=t0;const end=t0+seconds*1000;while(t<end){const raw=cost(gov.state().scale);const ms=Math.ceil(raw/16.667-1e-9)*16.667;t+=ms;gov.sample(t,ms);}return t;}
const gpu=(base,perPixel)=>s=>base+perPixel*s*s;

test('The resolution governor steps down while GPU-bound frames are slow, never below 0.6, and recovers', () => {
 const applied=[];const gov=createGovernor({apply:s=>applied.push(s)});
 let t=run(gov,8,gpu(4,10),0);
 assert.equal(gov.state().scale,1,'a page that keeps up stays at full scale');
 t=run(gov,30,gpu(6,60),t);// a slow GPU: 66 ms at full scale, 27.6 ms at 0.6
 assert.equal(gov.state().scale,.6,'steps down to the floor');
 assert.ok(applied.every(s=>s>=.6));
 assert.deepEqual(applied.slice(0,4),GOVERNOR_STEPS.slice(1),'one small step at a time');
 t=run(gov,40,gpu(4,10),t);// the load goes away
 assert.equal(gov.state().scale,1,'recovers to full scale at the display rate');
});

test('The governor waits between changes and does not keep retrying a level it just had to leave', () => {
 const applied=[];const gov=createGovernor({apply:s=>applied.push(s)});
 let t=run(gov,8,gpu(4,10),0);
 // 21 ms at full scale (just too slow), 14.5 ms at 0.9: the classic oscillation trap
 const edge=gpu(5,16);let changes=0,last=gov.state().scale;
 for(let k=0;k<60;k++){t=run(gov,1,edge,t);if(gov.state().scale!==last){changes++;last=gov.state().scale;}}
 assert.ok(changes<=6,`a few changes in the first minute, got ${changes}`);
 let later=0;for(let k=0;k<60;k++){t=run(gov,1,edge,t);if(gov.state().scale!==last){later++;last=gov.state().scale;}}
 assert.ok(later<=2,`retries back off: ${later} changes in the second minute`);
 assert.ok(applied.every((s,i)=>i===0||GOVERNOR_STEPS.indexOf(s)-GOVERNOR_STEPS.indexOf(applied[i-1])<=1),'lowers one step at a time');
});

test('A slow main thread (frames that do not get faster at a lower scale) does not keep the picture soft', () => {
 const gov=createGovernor({apply:()=>{}});
 let t=run(gov,8,gpu(4,10),0);
 const seen=[];for(let k=0;k<90;k++){t=run(gov,1,()=>40,t);seen.push(gov.state().scale);}
 const atFull=seen.filter(s=>s===1).length;
 assert.ok(atFull>=75,`full scale most of the time, got ${atFull}/90`);
 assert.ok(gov.state().noGain>=1,'the failed step was recognised');
});

test('The Fine preset (governor off) and a pinned scale hold steady', () => {
 const applied=[];const gov=createGovernor({apply:s=>applied.push(s)});
 gov.enable(false);run(gov,20,()=>50,0);assert.equal(gov.state().scale,1);assert.equal(applied.length,0);
 gov.force(.6);run(gov,20,()=>10,0);assert.equal(gov.state().scale,.6);
});

test('Point and spot lights skip the BRDF only where they contribute exactly nothing', () => {
 const before=THREE.ShaderChunk.lights_fragment_begin;
 assert.equal(patchLightLoops(),true);
 const after=THREE.ShaderChunk.lights_fragment_begin;
 assert.equal(after.split('if ( directLight.visible ) { /*perf1-visible*/').length-1,2,'point and spot loops');
 const dir=after.slice(after.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'));
 assert.ok(!dir.includes('perf1-visible'),'directional lights untouched');
 assert.equal(patchLightLoops(),true,'idempotent');assert.equal(THREE.ShaderChunk.lights_fragment_begin,after);
 THREE.ShaderChunk.lights_fragment_begin=before;
});

test('PERF2: frames that sit just above 20 ms at one level and fine one level lower do not ping-pong (2x CPU throttling case)', () => {
 const gov=createGovernor({apply:()=>{}});let t=0;
 // 1–0.8 are clearly too slow; 0.7 keeps up for ~8 s after being reached, then every fourth frame misses the
 // refresh (average ~20.8 ms, as the browser showed); 0.6 keeps up.
 let k=0,lastScale=1,since=0;const cost=s=>{k++;if(s!==lastScale){lastScale=s;since=t;}return s>=1?40:s>=.9?32:s>=.8?25:s>=.7?(t-since<8000||k%4?15:20):12;};
 const step=()=>{const raw=cost(gov.state().scale);const ms=Math.ceil(raw/16.667-1e-9)*16.667;t+=ms;gov.sample(t,ms);};
 while(t<20000)step();
 let last=gov.state().scale,changes=0;const end=t+120000;
 while(t<end){step();if(gov.state().scale!==last){changes++;last=gov.state().scale;}}
 assert.ok(changes<=5,`at most a few retries in two minutes, got ${changes}`);
 assert.ok(gov.state().scale>=.6);
});
