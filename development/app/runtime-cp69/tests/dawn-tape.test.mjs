import assert from 'node:assert/strict';
import test from 'node:test';
import {setup,step,runInput,inputBusy} from './support/audit-utils.mjs';
import {beginInput} from '../src/input-session.mjs';
import {ACTION_LIBRARY} from '../src/actions.mjs';
import {applyDecision,serialize,restore} from '../src/simulation.mjs';
import {advanceDaylight,daylightBlend,layerGain,validDayFade} from '../src/daylight.mjs';
import {breathAmount} from '../src/sky-grade.mjs';
import {celestialVisibility} from '../src/celestial-phase.mjs';
import {createSceneScore} from '../src/scene-score.mjs';
import {pickup,releaseDelay,sceneVoice,bridgeFilter} from '../src/score-bridge.mjs';
import {recording} from '../src/music-map.mjs';

test('The tape stays with the dancers on a restored eight-second save and frees on the last bow',()=>{
 const {s,nav}=setup();
 const dance=ACTION_LIBRARY.find(a=>a.id==='bon_dance');
 const items=Object.entries(dance.decisions).map(([target,action])=>({kind:'macro',target,action}));
 runInput(s,items,()=>applyDecision(s,dance.decisions),dance.input);
 for(let i=0;i<181;i++)step(s,nav);
 assert.equal(s.setPiece.kind,'bon');assert(inputBusy(s));
 s.inputSession.unlockedAt=s.inputSession.activeAt+8;delete s.inputSession.leadSettledAt;
 const live=restore(serialize(s),nav);
 assert.equal(live.inputSession.leadSettledAt,live.inputSession.activeAt+8);
 let ending=0;
 for(let i=0;i<1800&&live.inputSession.phase!=='done';i++){
  assert(inputBusy(live));
  if(live.inputSession.phase==='closing')ending++;
  assert.deepEqual(beginInput(live,[],{listening:true}),{accepted:false,reason:'busy'});
  step(live,nav);
 }
 assert(ending>0);assert(!live.setPiece);assert(!inputBusy(live));
 assert(beginInput(live,[],{listening:true}).accepted);
});

const sky=p=>Object.fromEntries(['night','dawn','day','dusk'].map(k=>[k,Number(p===k)]));
test('Daylight goes through warm dawn with a continuous, convex blend and no sun/moon overlap',()=>{
 for(const from in sky())for(const to in sky()){
  let prev=sky(from);
  for(let i=0;i<=120;i++){
   const next=daylightBlend(sky(from),to,i/120);
   assert(Math.abs(Object.values(next).reduce((a,b)=>a+b,0)-1)<1e-9);
   for(const k in next){assert(next[k]>=0&&next[k]<=1);assert(Math.abs(next[k]-prev[k])<.023);}
   const {sun,moon}=celestialVisibility(next);assert.equal(sun*moon,0);prev=next;
  }
  assert.deepEqual(prev,sky(to));
 }
 const warm=daylightBlend(sky('night'),'day',.45);
 assert(warm.dawn>.23&&warm.dawn>warm.day&&warm.night>.5);
 const dusk=daylightBlend(sky('day'),'night',.4);
 assert(dusk.dusk>.1);
});
test('A late asset never snaps on. A half-complete dawn resumes at its own time and can reverse',()=>{
 assert.equal(layerGain(-1),0);assert.equal(layerGain(525),.5);assert.equal(layerGain(1050),1);
 for(let t=1;t<1100;t+=16)assert(layerGain(t)-layerGain(t-16)<.024);
 const {s,nav}=setup();s.dayWeights=sky('night');s.day_phase='day';
 for(let i=0;i<40;i++)step(s,nav);
 assert(s.dayWeights.day<.1);assert.equal(s.dayFade.duration,5.6);
 const b=restore(serialize(s),nav);assert.deepEqual(b.dayFade,s.dayFade);
 const turn={...structuredClone(s),day_phase:'night',time:s.time+.05};advanceDaylight(turn,.05);
 assert(Math.abs(turn.dayWeights.night-s.dayWeights.night)<.003);
 assert(!validDayFade({...s.dayFade,start:Infinity},s.time));
 for(let i=0;i<80;i++){step(s,nav);step(b,nav);assert.deepEqual(b.dayWeights,s.dayWeights);}
 assert.deepEqual(b.dayWeights,sky('day'));assert.equal(s.dayFade,undefined);
});
test('Each cue finds a nearby musical entry without moving the master clock',()=>{
 assert.equal(Object.keys(recording).length,38);
 for(const [name,data] of Object.entries(recording)){
  assert(data.frames.length%4===0&&/^[a-f0-9]+$/.test(data.frames));
  if(name==='theme')continue;
  const entries=new Set();
  for(const at of [1,7.3,21,30,40,59,81,111,148,151.3]){
   const t=pickup('theme',at,name,4.91,1.34);
   assert(t>=2.80&&t<=7.92);entries.add(t);
   const gap=releaseDelay(name,t+9,at,1.8);
   assert(gap>=0&&gap<=.45);
  }
  assert(entries.size>1,name);
 }
});
test('Scene filter keeps a soft edge, calibrates levels, releases nodes and falls back before audio unlock',()=>{
 assert.equal(sceneVoice({state:'suspended'},{},'fire'),null);
 let released=0;const calls=[];
 const unit=()=>({value:0,setTargetAtTime(x,t,c){calls.push([x,t,c]);}});
 const nodes=()=>({connect(){},disconnect(){released++;},frequency:unit(),gain:unit()});
 const ctx={createBiquadFilter:nodes,createGain:nodes};
 const f=bridgeFilter(ctx,'rain',{});
 f.set(.5,1);f.set(.5,1.1);f.set(1,2);
 assert.equal(calls.length,4);assert(calls[0][0]<-8);
 assert.equal(calls[2][0],-0);assert.equal(calls[3][0],recording.rain.gain);
 assert(calls.every(c=>c[2]>.02));f.dispose();assert.equal(released,2);
});
test('Repeated wishes use fresh pickups, never a noisy bookmark from the last playback',async()=>{
 const home={currentTime:17,paused:false,volume:1},state={time:0};let cue;
 const score=createSceneScore(()=>{
  const events={};
  return cue={currentTime:0,duration:76,volume:1,paused:false,addEventListener(k,f){events[k]=f;},
    play(){events.loadedmetadata();return Promise.resolve();},pause(){this.paused=true;}};
 });
 async function tick(n){while(n--){state.time+=1/60;score.update(state,home);await Promise.resolve();}}
 for(let i=0;i<4;i++){
  state.inputSession={id:i+1,phase:'running',staging:{show:'market'}};
  await tick(120);
  assert(Math.abs(cue.currentTime-(4.91+15*i))<3.01);
  cue.currentTime=69.9;state.inputSession.phase='closing';await tick(160);
  assert(cue.paused);assert.equal(home.currentTime,17);assert.equal(home.volume,1);
 }
});

test('Answering a dawn wish does not black out or suddenly restore the night sky',()=>{
 const s={time:.4,dayWeights:sky('night'),inputSession:{started:0,phase:'listening',listenStarts:{}}};
 const before=breathAmount(s);
 assert(before.dip<.12&&before.pulse>.5);
 s.inputSession.phase='running';s.inputSession.activeAt=.4;s.day_phase='day';
 assert.deepEqual(breathAmount(s),before);
});
