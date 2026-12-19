import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRequest} from '../server/decision-core.mjs';
import {directWish} from '../runtime/wish-direction.mjs';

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

