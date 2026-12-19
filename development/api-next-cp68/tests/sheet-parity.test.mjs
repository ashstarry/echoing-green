import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {handleApi} from '../server/gateway.mjs';
import {decide} from '../../app/runtime-cp68/decision-api.mjs';
import {fetchSpokenDecision} from '../../app/runtime-cp68/src/spoken-decision.mjs';

const corpus=new URL('../../../outputs/koyoi-2.0-kernel/k3/live-v2-k3b/raw/',import.meta.url);
const env={OPENROUTER_API_KEY:'synthetic-test-only'};
const origin='https://koyoi.fun';
const endpoint='https://example.invalid/api/decision';

async function compare(poem,state,answers,ip){
 let expected;
 const local=await decide(poem,state,'v2',{
  credentialFor:async()=>'in-memory-fixture',
  exchange:async request=>{expected=request;return {status:200,response:{answers}};},
  archive:async()=>{}
 });
 let sent, calls=0;
 const page=await fetchSpokenDecision(endpoint,poem,poem,state,{fetcher:async(url,options)=>{
  const request=new Request(url,options);
  request.headers.set('origin',origin);
  request.headers.set('cf-connecting-ip',ip);
  return handleApi(request,env,async(provider,init)=>{
   calls++;
   assert.equal(provider,'https://openrouter.ai/api/alpha/decisions');
   sent=JSON.parse(init.body);
   return Response.json({answers});
  });
 }});
 assert.equal(calls,1);
 assert.deepEqual(sent,expected);
 assert.equal(page.model,local.model);
 assert.equal(typeof page.ms,'number');
 assert.match(page.id,/^[\da-f-]{36}$/);
 assert.equal(page.plan.staging.source,'model');
 assert.deepEqual(page.plan,JSON.parse(JSON.stringify(local.plan)));
 return page.plan;
}

async function fixture(id){
 const saved=JSON.parse(await readFile(new URL(id+'-1.json',corpus)));
 const answers=saved.response.answers;
 // K3b predates the sea show. Keep the recorded distribution and choice intact.
 answers.show.probabilities.far_sea ??= 0;
 return {...JSON.parse(saved.request.state),answers};
}
for(let i=0;i<20;i++){
 const id='G'+String(1+i%15).padStart(2,'0')+'-'+String(i+1).padStart(2,'0');
 test('CP68 page and gateway match local compiler for '+id,async()=>{
  const {user_utterance,current,answers}=await fixture(id);
  await compare(user_utterance,current,answers,id);
 });
}
for(const [poem,reading,show,expected] of [
 ['Take me to the ocean','request','far_sea','far_sea'],
 ['Encore!','request','spring','far_sea'],
 ['Good afternoon','greeting','lantern_night','spring']
]){
 test('CP68 staging and reply slip for '+poem,async()=>{
  const {answers,current}=await fixture('G01-01');
  for(const [key,choice] of Object.entries({reading,show,only_this:'no',negated:'no'})){
   answers[key].choice=choice;
   for(const id of Object.keys(answers[key].probabilities))answers[key].probabilities[id]=Number(id===choice);
  }
  const plan=await compare(poem,{...current,history:['far_sea'],running_show:'music'},answers,poem);
  assert.equal(plan.staging.show,expected);
  assert.ok(plan.summary);
  if(expected==='far_sea'){assert.equal(plan.pieceKind,'sea');assert.equal(plan.event,'reunion');}
  else assert.equal(plan.staging.sky,'day');
 });
}
test('reject unknown contract and invalid v2 answers',async()=>{
 const request=listen=>new Request(endpoint,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({poem:'hello',listen})});
 assert.equal((await handleApi(request(null),env,()=>assert.fail())).status,400);
 assert.equal((await handleApi(request('v2'),env,()=>Response.json({answers:{}}))).status,502);
});
