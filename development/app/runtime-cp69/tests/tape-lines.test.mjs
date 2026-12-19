import {stageReply} from '../src/wing-story.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {ALL_TAPE_LINES,TAPE_LINES,TAPE_PERIOD_MS,tagForText} from '../src/tape-lines.mjs';
import {createWishRotation,WISH_SUGGESTIONS} from '../src/wish-suggestions.mjs';
import {localStaging,compileStaging} from '../src/sheet-v2.mjs';
import {quickWishItems} from '../src/quick-wishes.mjs';
const roll=(options={})=>createWishRotation(0,{entries:TAPE_LINES,period:TAPE_PERIOD_MS,...options});

test('One complete paper roll is readable, varied, bilingual and unambiguous',()=>{
 const r=roll(),ids=new Set();
 assert.equal(TAPE_LINES.length,30);assert.equal(ALL_TAPE_LINES.length,36);
 for(const lang of ['en','zh']){
  const sentences=ALL_TAPE_LINES.map(x=>x[lang]);assert.equal(new Set(sentences).size,ALL_TAPE_LINES.length);
  assert.ok(sentences.every(line=>line.length<=35&&line.trim()===line));
 }
 for(let i=0;i<TAPE_LINES.length;i++){
  const entry=r.current();assert(!ids.has(entry.id));ids.add(entry.id);
  assert.equal(r.tick((i+1)*TAPE_PERIOD_MS-1),false);
  assert.equal(r.capture('','en').text,entry.en);
  assert.equal(r.tick((i+1)*TAPE_PERIOD_MS),true);
 }
 assert.equal(r.current().id,TAPE_LINES[0].alternate.id);
 for(let k=0;k<30;k++){ids.add(r.current().id);r.tick((31+k)*TAPE_PERIOD_MS);}
 assert.equal(ids.size,ALL_TAPE_LINES.length);
 assert(!ids.has('whale')&&!ids.has('tired')&&!ids.has('lullaby'));
 for(const key of ['sea','dance','shadow','storm','market','festival','fox','snow','paper'])assert(ids.has(key));
});
test('Suggestions for the four plaques play their exact physical action, from either language',()=>{
 const r=roll();
 for(const [tag,action]of [['lantern','night'],['festival','festival'],['snow','snow'],['market','market']]){
  const card=TAPE_LINES.find(w=>w.tag===tag);
  for(const lang of ['zh','en']){
   assert.equal(tagForText.get(card[lang]),tag);
   const wish=r.capture('',lang,card[lang]);assert.equal(wish.source,'suggestion');
   assert.deepEqual(wish.items,action==='night'?WISH_SUGGESTIONS.find(w=>w.id==='night').items:quickWishItems(action));
  }
 }
});
test('During a roll the old ink still plays its line. Real words, including a typed copy, always go to Jev',()=>{
 const r=roll();
 r.tick(TAPE_PERIOD_MS);const outgoing=r.current();r.tick(2*TAPE_PERIOD_MS);
 assert.notEqual(r.current().id,outgoing.id);
 assert.equal(r.capture('','en',outgoing.en).id,outgoing.id);
 assert.deepEqual(r.capture('Let me dance','en',outgoing.en),{source:'words',text:'Let me dance'});
 assert.equal(r.capture(outgoing.en,'en',outgoing.en).source,'words');
});
test('Typing, reading, an ongoing wish and a hidden tab all restart the dwell time',()=>{
 for(const flag of ['typed','focused','pending','hidden']){
  const r=roll();assert.equal(r.tick(38000,{[flag]:true}),false);
  assert.equal(r.tick(38000+TAPE_PERIOD_MS-1),false);assert.equal(r.tick(38000+TAPE_PERIOD_MS),true);
 }
});
test('The original readiness rules still apply, and a reel with no eligible lines cannot loop forever',()=>{
 const state={train:{mode:'ride'},passengers:{'resident.station_traveler':{phase:'waiting'}}};
 const r=roll({state:()=>state});
 for(let j=0;j<72;j++){r.tick(j*TAPE_PERIOD_MS);assert.notEqual(r.current().id,'parcel');}
 const one=roll({entries:TAPE_LINES.filter(w=>w.id==='parcel'),state:()=>state});
 assert.equal(one.refresh(1),false);
 assert.equal(one.tick(TAPE_PERIOD_MS+1),false);
});
test('Every open-ended line enters the words path and has a matching scene in both offline dictionaries',()=>{
 for(const entry of ALL_TAPE_LINES.filter(w=>w.words)){
  const r=roll();const a=localStaging(entry.en),b=localStaging(entry.zh);
  for(const lang of ['zh','en']){
   const selection=r.capture('',lang,entry[lang]);assert.equal(selection.source,'words');
   assert.equal(selection.text,entry[lang]);assert.equal(selection.example,entry.id);
  }
  const first=stageReply(compileStaging(a),entry.en);
  const second=stageReply(compileStaging(b),entry.zh);
  assert.equal(first.staging?.show,second.staging?.show,entry.id);
  assert.equal(first.staging?.wing,second.staging?.wing,entry.id);
  for(const answer of [first,second]){
   assert.notEqual(answer.staging?.reading,'noise',entry.id);assert.ok(answer.items.length>0);
  }
 }
});

test('A long tap across a roll keeps the visible ink, even when the next line is queued',()=>{
 for(const lang of ['en','zh']){
  const r=roll(),first=r.current();
  r.tick(TAPE_PERIOD_MS);
  const next=r.current();
  r.hold(TAPE_PERIOD_MS+50,lang,first[lang]);
  assert.equal(r.current(),first);
  assert.equal(r.tick(TAPE_PERIOD_MS*2),false);
  assert.equal(r.capture('',lang).text,first[lang]);
  assert.equal(r.tick(TAPE_PERIOD_MS*2+51),true);
  assert.equal(r.current(),next);
 }
});
