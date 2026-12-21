// The crew under the town (pit-cast.mjs, pit-acts.mjs, pit-skel.mjs, pit-rig.mjs): the movement system is stepped
// headless at 60 steps a second and every joint must move continuously (no picture-swap jumps), planted feet must not
// slide, tools must reach what they strike and nothing may pass through the discs or the cylinder.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {measureCrew,createCrewForTest} from '../src/plates/pit-metrics.mjs';

const root=new URL('../',import.meta.url);
const json=async p=>JSON.parse(await readFile(new URL(p,root),'utf8'));
// the visitor catches them at 6 s, types three letters, sends a wish whose answer comes 1.6 s later, types one more
const EVENTS=[{at:6,kind:'caught'},{at:20,kind:'letter'},{at:20.4,kind:'letter'},{at:21,kind:'letter'},{at:30,kind:'wish',answerIn:1.6},{at:45,kind:'letter'}];

for(const seed of [7,11]){
 test(`Crew motion is continuous over 60 simulated seconds at 60 steps/s (seed ${seed})`,async()=>{
  const [manifest,spec]=await Promise.all([json('public/plates/manifest.json'),json('public/plates/crew-rig.json')]);
  const {R}=measureCrew({manifest,spec,seconds:60,hz:60,seed,events:EVENTS,threshDeg:20});
  assert.deepEqual(Object.keys(R).sort(),['carry','granny','pinA','pinB','sleep','sweep','walk']);
  for(const [name,r] of Object.entries(R)){
   assert.equal(r.steps,3600,name);
   // no joint turns more than 20 degrees in one 1/60 s step (blinks are swaps of the eye parts, not joints)
   assert.equal(r.over,0,`${name}: ${r.over} steps over 20 deg (max ${r.maxJointDeg.toFixed(1)} at ${r.maxJointAt})`);
   assert(r.maxJointDeg<20,`${name} max ${r.maxJointDeg}`);
   // planted feet stay where they are (figure units; 1 unit is about 1/1.3 of a sprite's height)
   assert(r.slip<.01,`${name} foot slip ${r.slip}`);
   // hands and tools stay out of the discs (a hand's own radius allowed) and out of the cylinder
   if(r.minDisc!==null)assert(r.minDisc>-.005,`${name} into a disc by ${r.minDisc} at ${r.minDiscAt}`);
   if(r.minCyl!==null)assert(r.minCyl>0,`${name} into the cylinder by ${r.minCyl} at ${r.minCylAt}`);
   // nothing (hand, tool head, tape roll) is inside a disc or the cylinder on any step
   assert.equal(r.pen,0,`${name}: ${r.pen} steps with something inside a disc or the cylinder (first ${r.penAt})`);
   // a planted foot is always within its leg's reach (the leg is not stretched past its length)
   assert.equal(r.plantedMiss,0,`${name}: ${r.plantedMiss} steps with a planted foot out of reach (first ${r.plantedMissAt})`);

   // no hand or forearm covers an eye or the mouth (seen from the camera, in front of the face)
   assert.equal(r.faceCovered,0,`${name}: ${r.faceCovered} steps with the face covered (first ${r.faceAt})`);
   // nobody stands square-on to the camera (within 12 degrees) for longer than a turn takes
   assert(r.squareRun<.6,`${name}: square-on for ${r.squareRun} s at a stretch`);
  }
  // no hand or head jumps (a point leaving its straight continuation by over 1.2 % of the figure's height in one step;
  // the hammerers' hands at the instant of an impact excepted): no spikes at the end of a stroke or when a figure is caught
  for(const [name,r] of Object.entries(R))assert.equal(r.pops??0,0,`${name}: ${r.pops} jolts`);
  // the hammers' heads land on the pins they strike
  assert(R.pinA.minStrike<.005&&R.pinB.minStrike<.005,`strike ${R.pinA.minStrike} ${R.pinB.minStrike}`);
  // the granny's head never whips round (the fastest look-round is where blinks are held back)
  assert(R.granny.maxHead<6,`granny head ${R.granny.maxHead} u/s`);
 });
}

test('The live crew keeps the flat cut-outs behind ?pitcast=flat and its hooks for the page',async()=>{
 const src=await readFile(new URL('src/plates/pit-cast.mjs',root),'utf8');
 assert.match(src,/if\(q\.get\('pitcast'\)==='flat'\)return createPitFlat\(opts\);/);
 // nothing is loaded before the stage leaves its seat (or prefetch), nothing is stepped while it is down
 assert.match(src,/if\(up<=\.02\)\{if\(group\.visible\)group\.visible=false;last=0;caughtArmed=true;return;\}/);
 assert.match(src,/return \{update,prefetch:load,group,get ready\(\)/);
 // caught waits for the stage to have finished rising and the view to be still
 assert.match(src,/if\(caughtArmed&&settled\(egg\)\)/);
 const egg=await readFile(new URL('src/plates/plate-egg.mjs',root),'utf8');
 assert.match(egg,/settled:\(\)=>to===1&&!raf&&value>=\.999/);
 // the flat crew still parses its gain: a word in ?pitcast must not make it NaN
 const flat=await readFile(new URL('src/plates/pit-flat.mjs',root),'utf8');
 assert.match(flat,/GAIN=Number\.isFinite\(gq\)\?gq:2\.2/);
});

test('The granny has finished her bow within about 3 s of the stage stopping',async()=>{
 const [manifest,spec]=await Promise.all([json('public/plates/manifest.json'),json('public/plates/crew-rig.json')]);
 for(const seed of [3,7]){
  const {acts}=createCrewForTest({manifest,spec,seed});
  const g=acts.figs.granny;let T0=null,peak=0,peakAt=0,upAt=null;
  for(let i=0;i<60*16;i++){
   acts.step(1/60);const t=acts.crew.t;
   if(T0===null&&t>=6){acts.caught();T0=t;}
   if(T0===null)continue;
   const L=g.pose.lean;if(t-T0<4&&L>peak){peak=L;peakAt=t-T0;}
   if(peak>15&&peakAt>.3&&upAt===null&&L<6)upAt=t-T0;
  }
  assert(peak>18,`seed ${seed}: no bow (peak lean ${peak})`);
  assert(upAt!==null&&upAt<3.1,`seed ${seed}: bow over only at ${upAt} s`);
 }
});
