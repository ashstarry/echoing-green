import test from 'node:test';import assert from 'node:assert/strict';
import {inCrisis,wishBesideRefusal,bringsBackRefused,careReply} from '../src/listening-exceptions.mjs';
import {fetchSpokenDecision} from '../src/spoken-decision.mjs';import {stageReply} from '../src/wing-story.mjs';import {connectWords} from '../src/second-line.mjs';
test('Words about not wanting to live are recognised',()=>{for(const t of ['I want to kill myself','i wanna die','I just want to die.','I wish I was dead','I wish I could just die','I’m suicidal','thinking about ending my life','I don’t want to live anymore','I don\'t want to be alive','I dont want to be here anymore','they would be better off without me','nobody would miss me if I was gone','there is no reason to live','I can’t go on living','I want to hurt myself','my friend wants to kill herself','活着好累，不想活了','我不想活了','想死','我真的好想死','活不下去了','我想自杀','不如死了算了','想结束自己的生命','没有人会在乎我死了','我想跳楼','活着没意思'])assert(inCrisis(t),t);});
test('Ordinary, joking, angry and grieving words are not',()=>{for(const t of ['I got fired today','We broke up','My dog died this morning','I miss my grandmother','I am dying to see the sea','this heat is killing me','I nearly died laughing at dinner','I could kill myself laughing','I want to die laughing','I want to dye my hair','burn it all down','I hate this stupid town','I don’t want to live in this city','I don’t want to wake up early','I don\'t want to die','suicide squad was fun','end the show','stop everything','My phone is dead','I want the dragon to die','Goodbye everyone','I want to be alone','想死你了','想死我了，外婆做的菜','笑死我了','累死了','我不想死','热得不想活了','跳楼价大甩卖','猫死了','我恨你们所有人','活动取消了','不想动','生活好难','想你','I hurt myself skating','wish you were here'])assert(!inCrisis(t),t);});
test('A refusal with a separate wish yields only the wish',()=>{
 for(const [t,w] of [['不要放烟花，来点音乐就好','来点音乐就好'],['make it night but no fireworks please','make it night'],['No fireworks, just some music','some music'],['别放烟花了，下点雪吧','下点雪吧'],['Don’t play music. Let it snow','Let it snow']])assert.equal(wishBesideRefusal(t),w);
 for(const t of ['stop','no fireworks','不要放烟花','stop everything, please','停下，保持这样','no music, keep it quiet','Let it snow','下雪吧，也来点音乐','quiet. just quiet.','don’t change anything, thank you','不要音乐，安静一点'])assert.equal(wishBesideRefusal(t),null,t);
 assert(bringsBackRefused('make it night but no fireworks',{show:'fireworks'}));assert(!bringsBackRefused('make it night but no fireworks',{show:'lantern_night',weather:'clear'}));assert(bringsBackRefused('不要下雨，来点音乐',{show:'music',weather:'rain'}));
});
const reply=(show,more={})=>({ok:true,json:async()=>({id:show,model:'m',ms:1,plan:{status:'change',items:[],summary:show,staging:{source:'model',show,weather:'clear',...more}}})});
const run=async(text,answers)=>{const asked=[],r=await fetchSpokenDecision('/x',text,text,{},{fetcher:async(u,o)=>{asked.push(JSON.parse(o.body).poem);return answers[asked.length-1]??reply('rest');}});return {asked,show:r.plan.staging.show,r};};
test('Only a town that stood still asks a second time, and it may keep standing',async()=>{
 const T='不要放烟花，来点音乐就好';
 assert.deepEqual((({asked,show})=>[asked,show])(await run(T,[reply('stillness'),reply('music')])),[[T,'来点音乐就好'],'music']);
 assert.deepEqual((({asked,show})=>[asked,show])(await run(T,[reply('music')])),[[T],'music']);
 assert.equal((await run(T,[reply('stillness'),reply('fireworks')])).show,'stillness');
 assert.equal((await run(T,[reply('stillness'),{ok:false}])).show,'stillness');
 assert.deepEqual((await run('stop',[reply('stillness')])).asked,['stop']);
});
test('The care reply asks no server, rests the town and accepts no additions',async()=>{
 for(const [t,l] of [['I want to die by the sea with fireworks','en'],['我不想活了','zh']]){
  const {asked,r}=await run(t,[]);assert.deepEqual(asked,[]);assert.equal(r.plan.care,l);assert.equal(r.plan.staging.show,'rest');assert.equal(r.plan.staging.weather,'clear');assert.equal(r.plan.event,'quiet');assert(!/guessing/.test(r.plan.summary));
  const same=stageReply(connectWords(r.plan,t,{from:'far_sea',id:'x'},{}),t,{});assert.deepEqual(same,r.plan);
 }
 assert.equal(careReply('x',{weather:'rain',day_phase:'day'}).plan.staging.weather,'clear');
});
