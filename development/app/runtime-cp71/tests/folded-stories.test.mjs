import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Group,Vector4,OrthographicCamera} from 'three';
import {BOOK,bookDrawer,QUIET_TURNS,dismissDrawer} from '../src/wing-casting.mjs';
import {stageReply,wingFor} from '../src/wing-story.mjs';
import {localStaging,compileStaging} from '../src/sheet-v2.mjs';
import {momentFor,windowResponse} from '../src/season-moments.mjs';
import {createMoments} from '../src/plates/town-moments.mjs';
import {createDrawerScenes} from '../src/plates/drawer-scenes.mjs';
import {createCastLight} from '../src/plates/cast-light.mjs';
import {cueFor} from '../src/scene-score.mjs';
import {seaPieces,seaGlide,seaSwell,farSeaPose} from '../src/far-sea.mjs';
import {beginInput,activateInput,inputBusy,abortInput} from '../src/input-session.mjs';
import {ALL_TAPE_LINES,TAPE_LINES,tapeAct} from '../src/tape-lines.mjs';
import {createWishRotation} from '../src/wish-suggestions.mjs';
import {setup,queueIntent,step} from './support/audit-utils.mjs';
import {serialize,restore} from '../src/simulation.mjs';

const plan=text=>stageReply(compileStaging(localStaging(text)),text);
const qFor=(p,id)=>({id,activeAt:0,phase:'running',staging:p.staging,expectedSceneKind:p.event,selectedPiece:p.pieceKind,items:p.items});
const scripts=[
 ['A little fun at the amusement park','想坐摩天轮','fair'],
 ['I want to see fireflies','萤火虫飞满小河','firefly'],
 ['A hot air balloon ride','坐气球旅行','balloon'],
 ['A little mill beside the river','瀑布下的小水车','mill'],
 ['Under the sea among the jellyfish','好想去水族馆','reef'],
 ['A forest concert','森林音乐会','band']
];
test('Six different drawers use their own cue and a performance clock',()=>{
 const parent=new Group(),set=createDrawerScenes(parent,x=>x,null);
 for(const [en,zh,key] of scripts){
  assert(Object.hasOwn(BOOK,key));
  for(const text of [en,zh]){
   const p=plan(text),q=qFor(p,1);
   assert.equal(p.staging.wing,key,text);assert.equal(p.pieceKind,'sea',text);assert.equal(cueFor({inputSession:q}),key);
   assert.equal(tapeAct(q),key);
  }
  const t={start:0,end:24};
  const a=set.frame(key,farSeaPose(t,8.1));assert(a.root.visible);
  assert.equal(set.frame(key,farSeaPose(t,11.2)),a);
  assert(parent.children.filter(o=>o.visible).length===1);
  assert(!set.frame(key,farSeaPose(t,22)).root.visible);
  assert.equal(set.frame(undefined,farSeaPose(t,1)),null);
  assert(!parent.children.some(o=>o.visible));
 }
});
test('Each everyday association still has a main act, and no theatre returns within three turns',()=>{
 const cases=[
  ['I missed the last train.','homecoming','railsky'],
  ['今晚下大雨了','rain','mill'],
  ['想放假了','spring','balloon'],
  ['I love summer evenings','lantern','firefly'],
  ['想找个地方凉快一下','quiet','reef'],
  ['Take the kids out for the weekend','market','fair'],
  ['Play some live music','music','band']
 ];
 for(let i=0;i<7;i++){
  const memory={},cast=[];
  for(let j=0;j<14;j++){
   const [text,main,wing]=cases[(i+j)%7],p=plan(text),q=qFor(p,j+1);
   assert.equal(p.event,main,text);assert.equal(p.echo?.name,wing,text);
   bookDrawer({wishMemory:memory},q,p);
   if(q.accent){
    if(!q.accent.auto)assert.equal(q.accent.sea.variant,wing);assert(q.accent.start>q.activeAt);
    assert(!cast.slice(-QUIET_TURNS).includes(q.accent.sea.variant));cast.push(q.accent.sea.variant);
   }
  }
  assert.equal(cast.length,14);assert(new Set(cast).size>=5);
 }
});
test('A direct ask remains available. Negation, scoped characters and silent instructions remain in control',()=>{
 const s={wishMemory:{}};
 for(const w of ['forest concert','do nothing','only the fox']){
  const p=plan(w),q=qFor(p,1);bookDrawer(s,q,p);assert(!q.accent,w);
 }
 // ordinary wishes get a second, smaller answer; it never takes their music
 for(const w of ['morning','let it snow','fireworks','open the market']){
  const p=plan(w),q=qFor(p,1);bookDrawer({wishMemory:{}},q,p);assert(q.accent?.auto,w);
  assert.equal(cueFor({inputSession:q}),cueFor({inputSession:{...q,accent:undefined}}),w);
 }
 for(const w of ['摩天轮旁放花火','让水车在雨里转起来']){
  const p=plan(w),q=qFor(p,2);bookDrawer(s,q,p);assert(q.accent,w);assert(p.echo.explicit);
 }
 for(const w of ["No waterwheel, just rain.","不要热气球，只看雪","keep the sky as it is","不要改变其他人"]){
  const initial=compileStaging(localStaging(w));assert.equal(stageReply(initial,w),initial);
 }
 const p=plan('Bring the Ferris wheel to the market');p.staging.guard.musicUnchanged=true;
 assert.equal(cueFor({inputSession:qFor(p,9)}),null);
 const only=compileStaging(localStaging('the band'));only.staging.guard.othersUnchanged=true;
 assert.equal(stageReply(only,'Play some live music'),only);
 assert.equal(wingFor('A train to work'),null);
});
test('A chorus uses the same input ID, same save clock and no auxiliary water or lamp behaviour',()=>{
 const {s,nav}=setup(),words='让水车在雨里转起来',p=plan(words);
 assert.equal(p.event,'rain');assert.equal(p.pieceKind,'bloom');
 beginInput(s,[],{source:'words',listening:true});
 const opts={plan:p,source:'words',sourceText:words,quietResponse:true};
 const job=queueIntent(s,p.items,opts,nav.activities.objectCatalog);assert(job.accepted);
 activateInput(s,p.items,job.receipt.id,opts);assert.equal(seaPieces(s).length,0);
 for(let i=0;i<150;i++)step(s,nav);
 assert.equal(s.sceneEvent.kind,'rain');assert.equal(s.weather,'rain');
 const a=seaPieces(s)[0];assert.equal(a.id,s.inputSession.id+'/accompaniment');assert.equal(a.sea.variant,'mill');
 assert.equal(seaGlide(s),1);assert.equal(seaSwell(s),0);
 assert(!beginInput(s,[]).accepted);
 const b=restore(serialize(s),nav);
 for(let i=0;i<410;i++){step(s,nav);step(b,nav);}
 assert.deepEqual(s,b);assert.equal(seaPieces(s).length,0);assert(!inputBusy(s));
});
test('If closed early, the moving drawer finishes folding before another turn; cancelled delays stay cancelled',()=>{
 const p=plan('Play music with the animal orchestra'),q=qFor(p,'clip');const s={inputSession:q,wishMemory:{},time:0};
 bookDrawer(s,q,p);assert(q.accent);
 dismissDrawer(s,q);assert(!q.accent);
 const q2=qFor(plan('Fireworks over a Ferris wheel'),'clip2');s.inputSession=q2;
 bookDrawer(s,q2,plan('Fireworks over a Ferris wheel'));s.time=8;
 abortInput(s);assert(inputBusy(s));assert(!beginInput(s,[]).accepted);
 s.time=11;assert(!inputBusy(s));assert.deepEqual(seaPieces(s),[]);
});
test('The same drawing of daylight and moonlight uses a material-only pool which never attaches tokens to the cast',()=>{
 const actor=new Group();actor.position.set(3,.65,-2);
 const bodies=new Map([['resident.test',actor]]),uniforms={leadA:{value:new Vector4()},leadB:{value:new Vector4()}};
 const guide=createCastLight({entities:bodies,uniforms});
 const s={time:.65,inputSession:{activeAt:0,id:'a',phase:'running',items:[{kind:'resident',target:'resident.test',action:'greet'}]},actors:[]};
 guide.frame(s);assert(guide.state().active);assert.equal(actor.children.length,0);
 const old=uniforms.leadA.value.x;actor.position.x+=1.23;guide.frame(s);assert.equal(uniforms.leadA.value.x,old+1.23);
 actor.visible=false;guide.frame(s);assert(!guide.state().active);
 actor.visible=true;s.inputSession.staging={guard:{lightsUnchanged:true}};guide.frame(s);assert(!guide.state().active);
});
test('New street moments use physical locations, distinct music and finite, repeatable poses',()=>{
 const scene=new Scene(),fx=createMoments(scene);
 for(const [text,key,music]of [['毕业啦！','celebration','ribbon'],['Maple leaves','maple','maple'],['我想看彩虹','rainbow','rainbow'],
  ['Good night','stillWater','slumber'],['流星划过夜空','comets','starlace'],['Open the market','supper','supper']]){
  const p=plan(text),q=qFor(p,text);q.sourceText=text;q.moment=momentFor(q);assert.equal(q.moment,key,text);
  const s={time:5.4,inputSession:q,festivalStarted:0};assert.equal(cueFor(s),music);
  fx.frame(s);assert.equal(fx.active(),key);assert.equal(scene.children.filter(x=>x.visible).length,1);
  scene.traverseVisible(o=>{if(o.isInstancedMesh)assert(o.instanceMatrix.array.every(Number.isFinite));});
  q.phase='done';fx.frame(s);assert(!fx.active());assert.equal(windowResponse(q,100,0,0,1),1);
 }
});
test('Both sides of the roll lead to different playable texts; an outgoing line never submits its replacement',()=>{
 const r=createWishRotation(0,{entries:TAPE_LINES,period:100}),all=new Set();
 for(let i=0;i<60;i++){
  const a=r.current();all.add(a.id);assert(r.tick((i+1)*100));assert.equal(r.capture('','en',a.en).text,a.en);
 }
 assert.equal(all.size,ALL_TAPE_LINES.length);
});

