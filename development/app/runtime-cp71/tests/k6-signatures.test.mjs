import test from 'node:test';
import assert from 'node:assert/strict';
import {shows} from '../src/sheet-v2.mjs';
import {signatureScores,synthesizeScore,bellScore,marketBell,playSignature} from '../src/show-signatures.mjs';
import {createCueTracker} from '../src/sound-cues.mjs';
import * as T from 'three';
import {sampleContacts} from '../scripts/head-contacts.mjs';
import {headGap} from '../src/head-scale.mjs';
import {createHash} from 'node:crypto';

test('Every show has its opening policy, bounded PCM and a distinct audible phrase',()=>{
 assert.deepEqual(Object.keys(signatureScores).sort(),Object.keys(shows).sort());
 const rate=24000,peak=a=>a.reduce((m,x)=>Math.max(m,Math.abs(x)),0);
 const limit=peak(synthesizeScore(bellScore(marketBell),rate)),heard=new Set();
 for(const [show,score] of Object.entries(signatureScores)){
  if(['music','stillness','fireworks'].includes(show)){assert.deepEqual(score,[]);continue;}
  const pcm=synthesizeScore(score,rate),p=peak(pcm);
  assert(p>0&&p<=limit,show);
  assert(pcm.length>=.6*rate&&pcm.length<=1.8*rate,show);
  assert(Math.abs(pcm[0])<1e-6&&Math.abs(pcm.at(-1))<.001,show);
  heard.add(createHash('sha256').update(Buffer.from(pcm.buffer)).digest('hex'));
 }
 assert.equal(heard.size,17);
});
test('Acceptance follows the breath once, including silent shows and mute/resume',()=>{
 const tracker=createCueTracker(),session=(id,phase,show)=>({id,phase,sceneId:'market-event',staging:{show,precise:[]}});
 const frame=(t,q,e=null,audible=true)=>tracker.update({time:t,inputSession:q,sceneEvent:e},audible);
 frame(0,null);
 const listening=session('a','listening','market'),active={...listening,phase:'running'};
 assert.deepEqual(frame(.05,listening).map(x=>x.type),['listening_pluck']);
 assert.deepEqual(frame(.1,active,{kind:'market',id:'market-event',phase:'gather'}).map(x=>x.variant),['market']);
 assert.deepEqual(frame(.15,active),[]);
 assert.deepEqual(frame(.2,session('b','running','music')).map(x=>x.variant),['music']);
 assert.deepEqual(frame(.25,session('c','running','rest'),null,false),[]);
 tracker.rebase();assert.deepEqual(frame(.3,session('c','running','rest')),[]);
});
test('The opening is one buffer source, with a 60 ms linear release even on repeated cancellation',()=>{
 const events=[],ctx={currentTime:4,sampleRate:22050,createBuffer:(k,len)=>({getChannelData:()=>new Float32Array(len)}),
  createBufferSource:()=>({connect(){},start(t){events.push(['start',t]);},stop(t){events.push(['stop',t]);}}),
  createGain:()=>({connect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(...v){events.push(v);}}})};
 const g=playSignature(ctx,{},'reunion',4);
 assert.equal(g.voices.length,1);g.stop();g.stop();
 assert.deepEqual(events,[['start',4],[0,4.06],['stop',4.06]]);
 assert.equal(playSignature(ctx,{},'stillness',4),null);
});
test('Head spacing preserves the original floor and uses the two specific dressed radii',()=>{
 const nav={headRadii:{wide:.40,narrow:.21}};
 assert.equal(headGap({},'wide','wide',.62),.62);
 assert.equal(headGap(nav,'wide','narrow',.62),.40+.21+.035);
 assert.equal(headGap(nav,'narrow','narrow',.62),.62);
});

test('Indexed hat triangles hit the second moving stage instance and another resident’s torso',()=>{
 const scene=new T.Scene(),nav={activities:{dinerGestures:{}}};
 const resident=new T.Group(),head=new T.Group(),neighbor=new T.Group();
 resident.userData.entity_id='resident.a';neighbor.userData.entity_id='resident.b';
 head.userData.part_id='anim_head';resident.add(head);scene.add(resident,neighbor);
 const trim=new T.Mesh(new T.BoxGeometry(.4,.2,.3));trim.position.set(.9,1,0);head.add(trim);
 const body=new T.Mesh(new T.BoxGeometry(.25,.8,.25));body.position.set(1.03,.9,0);neighbor.add(body);
 const machinery=new T.InstancedMesh(new T.BoxGeometry(.2,.4,.25),new T.MeshStandardMaterial(),2);
 machinery.name='stage pole';machinery.setMatrixAt(0,new T.Matrix4().makeTranslation(-10,1,0));
 machinery.setMatrixAt(1,new T.Matrix4().makeTranslation(1.05,1,0));scene.add(machinery);
 assert.deepEqual([...sampleContacts({scene},nav)].sort(),['body|resident.a|resident.b','static|resident.a|stage pole']);
 trim.position.y+=2;assert.equal(sampleContacts({scene},nav).size,0);
});
