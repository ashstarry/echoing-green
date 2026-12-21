import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {makeSheetRequest,parseSheet} from '../decision-api.mjs';
import {palettes,skyBase,SKY_BASE,SKY_STATES,nightVariant} from '../src/show-palettes.mjs';
import {SHOW_SKIES,BACKDROP_TINT,SKY_VARIANTS,stateWeights,createVariantMix,lightPlot,plotFactor,fireworksAir,LIGHT_PLOTS} from '../src/sky-grade.mjs';

const fixtures=JSON.parse(await readFile(new URL('./fixtures/live-answers-k3c.json',import.meta.url)));
function compile(id,adjust=()=>{}){
 const {state,answers}=structuredClone(fixtures[id]);
 adjust(answers,state.current);
 return parseSheet({answers},makeSheetRequest(state.user_utterance,state.current));
}
const dayPhase=p=>p.items.find(i=>i.target==='day_phase')?.action;

test('Seven lighting states: every palette cell names one, each has a light state, and all seven are used',()=>{
 assert.deepEqual(SKY_STATES,['dawn','day','dusk','night','golden','festival','moonlit']);
 const used=new Set();
 for(const row of Object.values(palettes))for(const p of Object.values(row)){assert(SKY_STATES.includes(p.sky),p.sky);used.add(p.sky);}
 assert.equal(used.size,7);
 for(const k of SKY_STATES){assert(SHOW_SKIES[k],k);assert(BACKDROP_TINT[k],k);}
 for(const v of SKY_VARIANTS)assert.notEqual(SKY_BASE[v],v);
 for(const v of Object.values(nightVariant))assert.equal(skyBase(v),'night');
});
test('A refined sky keeps its base day phase for the town and stays on the staging for the light',()=>{
 const p=compile('G01-01');
 assert.equal(p.staging.show,'market');assert.equal(p.staging.sky,'festival');assert.equal(dayPhase(p),'night');
});
test('A model night (p >= .5) is refined by the show; a golden cell under rain becomes dusk; rain clouds a moonlit night',()=>{
 const night=compile('G01-01',(a,c)=>{c.day_phase='dusk';a.sky.choice='night';for(const k of Object.keys(a.sky.probabilities))a.sky.probabilities[k]=0;a.sky.probabilities.night=.7;});
 assert.equal(night.staging.sky,'festival');assert.equal(dayPhase(night),'night');
 const day=compile('G01-01',(a,c)=>{c.day_phase='dusk';a.sky.choice='day';for(const k of Object.keys(a.sky.probabilities))a.sky.probabilities[k]=0;a.sky.probabilities.day=.7;});
 assert.equal(day.staging.sky,'day');
 for(const [id,show] of [['G09-09','rest']]){
  const rain=compile(id,(a)=>{a.weather.choice='rain';for(const k of Object.keys(a.weather.probabilities))a.weather.probabilities[k]=0;a.weather.probabilities.rain=.9;});
  assert.equal(rain.staging.show,show);assert.equal(rain.staging.weather,'rain');assert.notEqual(rain.staging.sky,'moonlit');
 }
});
test('Variant weights move a share of their base and leave idle weights untouched',()=>{
 const w={dawn:0,day:.25,dusk:0,night:.75};
 assert.deepEqual(stateWeights(w,{golden:0,festival:0,moonlit:0}),{...w,golden:0,festival:0,moonlit:0});
 const s=stateWeights(w,{golden:1,festival:.5,moonlit:.5});
 assert.equal(s.day,0);assert.equal(s.golden,.25);assert.equal(s.festival+s.moonlit+s.night,.75);
 const total=Object.values(stateWeights(w,{golden:.3,festival:.9,moonlit:.4})).reduce((a,b)=>a+b,0);
 assert(Math.abs(total-1)<1e-9);
});
test('The refined sky eases in over the show grade and holds after the show',()=>{
 const mix=createVariantMix(),q=sky=>({phase:'running',activeAt:0,staging:{show:'market',sky,precise:[],guard:{}}});
 const s={time:0,inputSession:null};mix.frame(s);s.inputSession=q('festival');
 for(let i=1;i<=20;i++){s.time=i*.05;mix.frame(s);}
 const half=mix.mix().festival;assert(half>.4&&half<.6,String(half));
 for(let i=21;i<=60;i++){s.time=i*.05;mix.frame(s);}
 assert.equal(mix.mix().festival,1);
 s.inputSession=null;s.time=3.2;mix.frame(s);assert.equal(mix.mix().festival,1);
});
test('Night light plots differ by show and fireworks dim only while bursts are in the air',()=>{
 const st=show=>({inputSession:{phase:'running',staging:{show}}});
 // VF4: tea now has its own plot (the cup's counter is the warm centre); a show without one still has none.
 assert.equal(lightPlot(st('play')),null);
 const tea=lightPlot(st('tea'));assert(plotFactor(tea,'lamps',-2.4,-2.56)>1&&plotFactor(tea,'lamps',6,2)<1&&tea.tree<1);
 const market=lightPlot(st('market'));
 assert(plotFactor(market,'local',-1.7,-3.3)>plotFactor(market,'local',6,2));
 const home=lightPlot(st('homecoming'));
 assert(plotFactor(home,'windows',-6.4,1.2)>1&&plotFactor(home,'windows',4,-5)<.3);
 assert.equal(fireworksAir({time:10,festivalUntil:0}),0);
 const fw={...st('fireworks'),time:12,festivalStarted:5,festivalUntil:40,festivalStop:null};
 assert(fireworksAir(fw)>.99);assert(lightPlot(fw).lamps<.6);
 assert.equal(lightPlot({...fw,festivalUntil:0}),null);
 for(const p of Object.values(LIGHT_PLOTS))for(const k of ['windows','lamps','local'])assert(p[k]>0&&p[k]<=1.5);
});
test('A refined sky leaves with the show grade, so the end of a show never changes the colours in one frame',async()=>{
 const {readFileSync}=await import('node:fs');const src=readFileSync(new URL('../src/plates/plate-sky.mjs',import.meta.url),'utf8');
 assert(/moonlit:\(mix\.moonlit\|\|0\)\*g/.test(src)&&!/g\?mix:\{golden/.test(src));
});
