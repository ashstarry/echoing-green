import test from 'node:test';import assert from 'node:assert/strict';
import {handleApi} from '../server/gateway.mjs';import {makeRequest} from '../server/decision-core.mjs';
const env={OPENROUTER_API_KEY:'synthetic-test-only',ALLOWED_ORIGIN:'https://ashstarry.github.io'};
let counter=0;
const req=(input={poem:'下雨了'},headers={},method='POST')=>new Request('https://example.invalid/api/decision',{method,headers:{Origin:env.ALLOWED_ORIGIN,'Content-Type':'application/json','CF-Connecting-IP':`test-${++counter}`,...headers},body:method==='POST'?JSON.stringify(input):undefined});
const responseFor=body=>{const r=JSON.parse(body);return Response.json({answers:Object.fromEntries(Object.entries(r.questions).map(([key,q])=>{const choice=key==='intent_status'?'change':key==='mood_intent'?'literal':key==='atmosphere'?'none':key.startsWith('scope:')?'no':Object.hasOwn(q.criteria,'keep')?'keep':Object.keys(q.criteria)[0];const selected=Object.hasOwn(q.criteria,choice)?choice:Object.keys(q.criteria)[0];return[key,{type:'choice',choice:selected,probabilities:Object.fromEntries(Object.keys(q.criteria).map(v=>[v,v===selected?1:0]))}]}))});};
test('Health never includes the secret',async()=>{const r=await handleApi(new Request('https://example.invalid/api/health'),env);assert.equal(r.status,200);const data=await r.text();assert(!data.includes(env.OPENROUTER_API_KEY));assert(JSON.parse(data).semantic);});
test('Only the intended origin and JSON input can initiate paid calls',async()=>{let calls=0;const mock=async()=>{calls++;throw Error('must not call');};for(const headers of [{Origin:'https://evil.invalid'},{Origin:''},{'Content-Type':'text/plain'}])assert((await handleApi(req(undefined,headers),env,mock)).status>=400);assert.equal(calls,0);const pre=await handleApi(req(undefined,{},'OPTIONS'),env,mock);assert.equal(pre.status,204);assert.equal(pre.headers.get('access-control-allow-origin'),env.ALLOWED_ORIGIN);});
test('Oversized, blank and malformed inputs do not call the provider',async()=>{let calls=0;const mock=async()=>{calls++;};for(const input of [{poem:''},{poem:'a'.repeat(601)},{poem:'rain',state:[]},{poem:'rain',extra:'x'.repeat(17000)}])assert((await handleApi(req(input),env,mock)).status>=400);assert.equal(calls,0);});
test('One fixed Jev request returns only a validated finite plan',async()=>{let calls=0;const response=await handleApi(req({poem:'下雨了',model:'evil',url:'https://evil.invalid',questions:{anything:'arbitrary'}}),env,async(url,options)=>{calls++;assert.equal(url,'https://openrouter.ai/api/alpha/decisions');assert.equal(options.headers.Authorization,'Bearer '+env.OPENROUTER_API_KEY);const request=JSON.parse(options.body);assert.equal(request.model,'typesafe/jev-1.14');assert(!options.body.includes('evil'));return responseFor(options.body);});assert.equal(response.status,200);const data=await response.json();assert.deepEqual(data.plan.items.map(x=>[x.target,x.action]),[['weather','rain']]);assert.equal(calls,1);assert(!JSON.stringify(data).includes(env.OPENROUTER_API_KEY));assert(!data.answers);});
test('Provider body and unexpected exception details never reach the visitor',async()=>{for(const mock of [async()=>new Response('credential='+env.OPENROUTER_API_KEY,{status:401}),async()=>{throw Error('credential='+env.OPENROUTER_API_KEY)},async()=>Response.json({answers:{}})]){const r=await handleApi(req(),env,mock);assert.equal(r.status,502);assert(!(await r.text()).includes(env.OPENROUTER_API_KEY));}});
test('Per-IP rate limiter stops requests before a thirteenth provider call',async()=>{let calls=0;const mock=async(url,options)=>{calls++;return responseFor(options.body);};for(let i=0;i<12;i++)assert.equal((await handleApi(req(undefined,{'CF-Connecting-IP':'rate-fixture'}),env,mock)).status,200);const limited=await handleApi(req(undefined,{'CF-Connecting-IP':'rate-fixture'}),env,mock);assert.equal(limited.status,429);assert.equal(calls,12);assert.equal(limited.headers.get('retry-after'),'60');});
test('Core retains all production selection questions',()=>{const r=makeRequest('愿每一个晚归的人都有一盏灯。');assert.equal(Object.keys(r.questions).length,128);assert(r.questions.mood_intent&&r.questions.atmosphere&&r.questions.gentle_reply);});

test('Worker-compatible manual redirects never forward the credential to another host',async()=>{let calls=0;const r=await handleApi(req(),env,async(url,options)=>{calls++;assert.equal(options.redirect,'manual');return new Response(null,{status:302,headers:{Location:'https://example.invalid'}});});assert.equal(r.status,502);assert.equal(calls,1);});

test('The exact old, apex and www HTTPS origins can preflight and submit wishes',async()=>{
 for(const origin of ['https://ashstarry.github.io','https://koyoi.fun','https://www.koyoi.fun']){
  const pre=await handleApi(req(undefined,{Origin:origin},'OPTIONS'),env);
  assert.equal(pre.status,204);assert.equal(pre.headers.get('access-control-allow-origin'),origin);assert.equal(pre.headers.get('vary'),'Origin');
  let calls=0;const r=await handleApi(req(undefined,{Origin:origin}),env,async(_url,options)=>{calls++;return responseFor(options.body);});
  assert.equal(r.status,200);assert.equal(r.headers.get('access-control-allow-origin'),origin);assert.equal(calls,1);
 }
});
test('Lookalike domains, HTTP, extra ports and missing origins cannot initiate paid calls',async()=>{
 let calls=0;const mock=async()=>{calls++;throw Error('must not call');};
 for(const origin of ['http://koyoi.fun','https://koyoi.fun.evil.invalid','https://sub.koyoi.fun','https://koyoi.fun:443','null','']){
  for(const method of ['OPTIONS','POST']){const r=await handleApi(req(undefined,{Origin:origin},method),env,mock);assert.equal(r.status,403);assert.equal(r.headers.get('access-control-allow-origin'),null);}
 }
 assert.equal(calls,0);
});
test('Rate limits remain shared per IP across the permitted domains',async()=>{
 let calls=0;const mock=async(_url,options)=>{calls++;return responseFor(options.body);};
 const origins=['https://ashstarry.github.io','https://koyoi.fun','https://www.koyoi.fun'];
 for(let i=0;i<12;i++)assert.equal((await handleApi(req(undefined,{Origin:origins[i%3],'CF-Connecting-IP':'cross-origin-fixture'}),env,mock)).status,200);
 assert.equal((await handleApi(req(undefined,{Origin:origins[1],'CF-Connecting-IP':'cross-origin-fixture'}),env,mock)).status,429);assert.equal(calls,12);
});

test('CP67 health advertises both listening modes and preserves the hosted application id', async()=>{
 const request=new Request('https://example.invalid/api/health',{headers:{origin:'https://koyoi.fun'}});
 const response=await handleApi(request,env);
 assert.equal(response.headers.get('access-control-allow-origin'),'https://koyoi.fun');
 assert.deepEqual(await response.json(),{ok:true,application:'echoing-green',checkpoint:67,listen:['v2','old'],decision_model:'typesafe/jev-1.14',semantic:true});
});
test('omitted and explicit old mode send identical 128-question requests and return identical plans',async()=>{
 const requests=[],plans=[];
 for(const mode of [{},{listen:'old'}]){
  const response=await handleApi(req({poem:'make it snow',...mode}),env,async(_url,init)=>{
   requests.push(JSON.parse(init.body));
   return responseFor(init.body);
  });
  assert.equal(response.status,200);
  plans.push((await response.json()).plan);
 }
 assert.equal(Object.keys(requests[0].questions).length,128);
 assert.deepEqual(requests[0],requests[1]);
 assert.deepEqual(plans[0],plans[1]);
});
