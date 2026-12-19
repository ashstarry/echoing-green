import {Scene} from 'three';
import {createDrawerScenes} from '../src/plates/drawer-scenes.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,runInput,queueIntent,inputBusy,step} from './support/audit-utils.mjs';
import {serialize,restore} from '../src/simulation.mjs';
import {stageReply} from '../src/wing-story.mjs';
import {compileStaging,localStaging} from '../src/sheet-v2.mjs';
import {sampleClip} from '../src/motion.mjs';
import {bridgeSwim} from '../src/duck-passage.mjs';
import {settleAboveStation,SWALLOWS} from '../src/roof-flight.mjs';
import {smallWish,smallWishEnvelope} from '../src/small-wish.mjs';
import {momentFor} from '../src/season-moments.mjs';
import {showFollowOns} from '../src/action-availability.mjs';
import {cueFor} from '../src/scene-score.mjs';
const read=text=>stageReply(compileStaging(localStaging(text)),text);
const distance=(p,q)=>Math.hypot(...p.map((x,k)=>x-q[k]));
const ducks=['animal.duck_0','animal.duck_1'];
const turn=(x,y)=>Math.abs(Math.atan2(Math.sin(x-y),Math.cos(x-y)));

test('An invitation, a request with an exception and a precise pond prompt keep different casts',()=>{
 for(const text of ['Can someone stay up with me?','I could use someone to sit with me','愿意陪我坐一会吗？']){
  assert.equal(read(text).resolution.choice,'company_walk',text);
 }
 for(const text of ['No dancing, please. A cup of tea?','不要烟花，喝一杯茶吧。']){
  assert.equal(read(text).event,'tea_service');assert(!read(text).echo);
 }
 assert.equal(read('Please let the fox make a friend').resolution.choice,'fox');
 assert.equal(read('小狐狸，去交个新朋友吧！').resolution.choice,'fox');
 assert.equal(read('我想写一封信').staging.show,'paper_note');
 assert.equal(read('妈妈喊我回家吃饭了。').event,'homecoming');
 assert.equal(read('Come home for supper.').event,'homecoming');
 assert.equal(read('让我们去夜市吃饭吧').event,'market');
 assert.equal(read('We are hungry. Let’s get dinner at the market.').event,'market');
 assert.equal(read('Fireworks above a Ferris wheel').echo.name,'fair');
 const duck='Can the ducks come closer to the bridge?';
 const raw=compileStaging(localStaging(duck));
 raw.staging.precise=[{kind:'object',target:ducks[0],action:'swim'}];
 const result=stageReply(raw,duck);
 assert.equal(result.resolution.choice,'duckCall');assert(!result.items.some(i=>i.target.includes('bird')));
 raw.staging.guard.othersUnchanged=true;
 assert.equal(stageReply(raw,duck),raw);
 assert.notEqual(read('Let the ducks sleep').resolution?.choice,'duckCall');
 assert.notEqual(read('不要打扰小鸟归巢。').resolution?.choice,'eaves');
});
test('Each water and roof path joins the existing loop from arbitrary starting phases',()=>{
 const {nav}=setup(71,0);
 for(const [pair,fn,moment] of [[ducks,bridgeSwim,'duckCall'],[SWALLOWS,settleAboveStation,'eaves']]){
  const clips=pair.map(id=>nav.activities.clips[id]);
  for(let n=0;n<90;n++){
   const start=n*.2,s={time:0,inputSession:{activeAt:0,phase:'running',moment}};
   const prev=clips.map(c=>sampleClip(c,start));let landing=0,peak=0;
   for(let f=0;f<=280;f++){
    s.time=f/20;
    for(const i of [0,1]){
     const p=prev[i],c=clips[i],next=sampleClip(c,(start+s.time)%c.duration),before=next.p.slice();
     fn(s,pair[i],p,next,.05);
     assert(Number.isFinite(next.pitch+next.bank+next.yaw));
     assert(turn(next.yaw,p.yaw)<.155,'continuous heading '+moment+' '+n+' '+f);
     assert(distance(next.p,p.p)<(pair===ducks?.035:.39),'bounded step '+moment);
     peak=Math.max(distance(before,next.p),peak);
     if(f===103&&p.roofPass?.resting>.98)landing++;
     if(f===280){assert(!p.bridgePass&&!p.roofPass);assert(distance(before,next.p)<.001);}
     Object.assign(p,next);
    }
    assert(distance(prev[0].p,prev[1].p)>.48,'pair spacing '+moment);
   }
   if(pair===SWALLOWS)assert.equal(landing,2);
   assert(peak>(pair===ducks?.45:4.5));
  }
 }
});
test('The bridge and the roof keep one input until both performers finish, including after a reload',()=>{
 for(const [text,score,when] of [['两只鸟儿飞回家','canopy',5.3],['想看看小鸭子','paddles',3.2]]){
  let {s,nav}=setup(56,6);
  const plan=read(text),opts={plan,sourceText:text,source:'words'};
  runInput(s,plan.items,()=>queueIntent(s,plan.items,opts,nav.activities.objectCatalog),opts);
  assert.equal(cueFor(s),score);const start=s.time;
  while(s.time-start<when)step(s,nav);
  assert(inputBusy(s));s=restore(serialize(s),nav);
  const focus=smallWish(s);
  assert(focus?.ids.length>=2&&smallWishEnvelope(s)>.5);
  if(score==='canopy'){
   assert(s.inputSession.wavedAtStation);
   assert.deepEqual(focus.ids,SWALLOWS);
   for(const id of SWALLOWS)assert(s.movers[id].roofPass.resting>.99);
  }else assert(focus.ids.includes(ducks[0])&&focus.ids.includes(ducks[1]));
  while(inputBusy(s)&&s.time-start<29)step(s,nav);
  assert(!inputBusy(s));assert.equal(s.inputSession.outcome,'completed');
  assert(!smallWish(s));
 }
});

test('An umbrella left at home is a request to share, with the location after the object',()=>{
 const fallback=compileStaging(localStaging('请给晚归的人留一盏灯。'));
 assert.equal(fallback.staging.show,'homecoming');
 for(const text of ['我把伞忘在家里了。','我把伞落在家里了。','雨伞忘在了办公室。','伞忘带了','我的伞没带出来。','傘忘在家裡了。','I left my umbrella at home.']){
  const plan=stageReply(structuredClone(fallback),text);
  assert.equal(plan.event,'umbrella_walk',text);
  assert.equal(plan.items[0].action,'umbrella');
 }
 for(const text of ['一把伞落在地上。','我把伞放在家里，给晚归的人留灯。','我把伞忘在家里了，不要借伞。','雨伞没忘在家。','伞忘在家了，天气保持不变。','伞忘在家了，大家都要避雨。']){
  assert.notEqual(stageReply(structuredClone(fallback),text).event,'umbrella_walk',text);
 }
});
test('A lost umbrella, rain across town and rain moving the waterwheel are three distinct performances',()=>{
 const broad=read('Let it rain on the whole town.');
 const duo=read('A waterwheel turning in the rain.');
 assert.equal(broad.event,'rain');assert.equal(duo.event,'rain');assert.equal(duo.echo.name,'mill');
 assert.equal(read('Can we walk in the rain together?').event,'umbrella_walk');
 const words='今天出门忘带伞了。',plan=read(words),opt={plan,source:'words',sourceText:words};
 const init=setup(201466,9),nav=init.nav;let s=init.s;
 runInput(s,plan.items,()=>queueIntent(s,plan.items,opt,nav.activities.objectCatalog),opt);
 assert.equal(s.inputSession.moment,'drizzle');
 let hand=null,canopy=false,walked=false;
 for(let i=0;i<950&&inputBusy(s);i++){
  step(s,nav);
  const w=s.craftWorld;
  const u=w.props.find(p=>p.type==='umbrella');
  if(!u)continue;
  if(hand===null)hand=u.id;
  assert.equal(u.id,hand);
  if(u.open&&w.pair?.lane){
   canopy=true;
   if(!w.pair.done&&w.pair.at>1)walked=true;
  }
  if(i===78)s=restore(serialize(s),nav);
 }
 assert(canopy&&walked);
 assert(!inputBusy(s));
 assert(s.craftWorld.jobs.every(j=>j.status==='done'));
 assert(s.craftWorld.jobs.some(j=>j.history.includes('stow')));
});
test('The waterwheel can follow a shower, then unfold under a clear sky with no leftover drops',()=>{
 const root=new Scene(),cast=createDrawerScenes(root,x=>x,null);
 const pose={age:6,strips:[1],showers:true};
 const wet=cast.frame('mill',pose),lines=wet.root.getObjectByName('Rain in the wings');
 assert(lines.visible);
 const first=lines.instanceMatrix.array.slice();
 const dry=cast.frame('mill',{...pose,showers:false});
 assert.equal(dry,wet);assert(!lines.visible);
 cast.frame('mill',{...pose,age:7});assert(lines.visible);
 assert(lines.instanceMatrix.array.every(Number.isFinite));assert.notDeepEqual(first,lines.instanceMatrix.array);
});

test('A duck is not a bird in the sky and a wet street cannot keep a bonus kite pending',()=>{
 const single={scoped:true,items:[{kind:'resident',action:'feed_pond'}]};
 assert.equal(momentFor(single),'ripples');
 assert.equal(momentFor({...single,staging:{guard:{othersUnchanged:true}}}),null);
 const music=compileStaging(localStaging('Play some music'));
 music.staging.precise=[{kind:'resident',target:'resident.musician',action:'play_music'}];
 const duet=stageReply(music,'Let’s bring the animal band to the guitarist.');
 assert.equal(duet.event,'music');assert.equal(duet.echo.name,'band');
 assert(!duet.staging.precise.length);
 assert(!stageReply(music,'Only the guitarist, no animal band.').echo);
 const duck='能让鸭子到桥边来吗？';
 const empty=compileStaging(localStaging('A bird.'));
 empty.staging.precise=[{kind:'object',action:'fly',target:'bird.paper_bird_0'}];
 assert.equal(stageReply(empty,duck).resolution.choice,'duckCall');
 const wet=compileStaging({...localStaging('The children want to play.'),show:'play',weather:'rain'});
 const fresh=stageReply(wet,'说不清楚，随便给我一点惊喜吧。',{weather:'rain'});
 assert.equal(fresh.event,'reopen');
 assert(!fresh.items.some(i=>i.action==='kite_play'));
 const kite={target:'resident.kite_child',action:'kite_play',kind:'resident'};
 const rain={target:'weather',action:'rain',kind:'macro'};
 const clear={...rain,action:'clear'};
 const current={weather:'rain'};
 assert.deepEqual(showFollowOns(current,[rain,kite],wet).items,[rain]);
 assert.deepEqual(showFollowOns(current,[clear,kite],wet).items,[clear,kite]);
});
