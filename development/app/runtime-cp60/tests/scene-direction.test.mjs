import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRequest} from '../decision-api.mjs';
import {directWish} from '../src/wish-direction.mjs';
import {advanceConversations,conversationGesture} from '../src/plaza-conversation.mjs';
import {advanceBlossoms,TREE} from '../src/blossom-wind.mjs';

const baseline={status:'change',items:[{kind:'macro',target:'occasion',action:'quiet'}]};
const answer=(choice,status='change')=>({intent_status:{choice:status},scene_direction:{choice,probabilities:{[choice]:.95}}});
const ctx={scene_direction:1,shore_ready:true};

test('New clients opt in to direction in the existing model call; named, compound and negative wishes keep their scope',()=>{
  assert.equal(Object.keys(makeRequest('x').questions).length,128);
  assert.equal(Object.keys(makeRequest('x',ctx).questions).length,129);
  const mixed={...baseline,items:[...baseline.items,{kind:'macro',target:'weather',action:'snow'}]};
  assert.equal(directWish(mixed,answer('waterside'),ctx),mixed);
  assert.equal(directWish(baseline,answer('waterside','no_change'),ctx),baseline);
  assert.equal(directWish(baseline,answer('waterside'),{...ctx,selected_entity:'resident.gardener'}),baseline);
  assert.deepEqual(directWish(baseline,answer('waterside'),ctx).items.map(i=>i.action),['watch_ripples']);
  assert.deepEqual(directWish(baseline,answer('waterside'),{...ctx,shore_ready:false,shore_companion:true}).items.map(i=>[i.target,i.action]),[['resident.water_companion','watch_ripples']]);
  assert.equal(directWish(baseline,answer('waterside'),{...ctx,shore_ready:false}).items.length,0);
});

test('Two nearby, available neighbors have reciprocal roles and release their partner on departure',()=>{
  const actor=(id,x,node)=>({id,node,p:[x,0,.6],mode:'idle',path:[]});
  const s={time:10,actors:[actor('a',1,2),actor('b',2,3),actor('c',8,4)],sceneEvent:{id:1,kind:'reunion',phase:'active',slots:{a:2,b:3,c:4}}};
  advanceConversations(s);
  assert.deepEqual(s.sceneEvent.conversations,[{first:'a',second:'b',since:10}]);
  s.time=11.45;
  assert.ok(conversationGesture(s,'a').speaking);
  assert.ok(!conversationGesture(s,'b').speaking);
  s.time+=3;
  assert.ok(conversationGesture(s,'b').speaking);
  s.actors[1].path=[4];advanceConversations(s);assert.equal(s.sceneEvent.conversations.length,0);
});

test('A tree-only gust sheds a finite number of petals and the last one settles',()=>{
  const s={time:0,weather:'clear',breeze:'gentle',windSpeed:.35,objectControls:{[TREE]:{action:'rustle',started:0}}};
  let peak=0;
  for(let i=0;i<180;i++){s.time=i*.05;advanceBlossoms(s,.05);peak=Math.max(peak,s.blossomDrift.petals.length);}
  assert.ok(peak>=8&&peak<=24);
  assert.equal(s.blossomDrift.petals.length,0);
});
