import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {model} from '../scripts/offline-model.mjs';
import {createFoxView} from '../src/fox-view.mjs';
import {advanceFox,ensureFoxBehavior,foxBlocksStep,foxPose,separation} from '../src/fox-behavior.mjs';
import {curlSide} from '../src/fox-tail.mjs';

const id='animal.garden_fox',child='resident.kite_child';
function world(phase='look'){
 const m={p:[0,0,.624],yaw:0,distance:0,speed:0,strideWeight:0};
 const s={tick:1,time:0,seed:11,actors:[],movers:{[id]:m},objectControls:{},eventGuests:{}};
 const f=ensureFoxBehavior(s);
 Object.assign(f,{phase,duration:3});
 return {m,s,f};
}
function rig(){
 const ctx=model(),root=ctx.entities.get(id),view=createFoxView(ctx);
 root.position.set(0,0,0);root.quaternion.identity();
 const brush=root.getObjectByName('fox-brush'),attr=brush.geometry.attributes.position;
 const vertices=Array.from({length:attr.count},()=>new T.Vector3());
 function frame(s,dt){
  view.frame(s,dt);
  brush.updateWorldMatrix(true,false);
  vertices.forEach((v,i)=>v.fromBufferAttribute(attr,i).applyMatrix4(brush.matrixWorld));
  return vertices.slice(-10).reduce((p,v)=>p.add(v),new T.Vector3()).multiplyScalar(.1);
 }
 return {frame,vertices,head:ctx.parts.get(id+'/head')};
}
for(const phase of ['sit','greet','groom','rest','sea']){
 test('The decoded brush wraps forward beside the paws and releases smoothly during '+phase,()=>{
  for(const hz of [30,60,120]){
   const {s,f,m}=world(phase==='sea'?'rest':phase),{frame,vertices}=rig();
   const side=m.tailSide=hz===60?-1:1;
   if(phase==='sea')s.setPiece={kind:'sea'};
   let last,first,peak=0;
   for(let i=0;i<4*hz;i++){
    f.clock=s.time=i/hz;
    if(i===3*hz){f.phase='look';s.setPiece=null;delete m.tailSide;}
    const tip=frame(s,1/hz);
    if(last)peak=Math.max(peak,last.distanceTo(tip)*hz);
    if(f.clock>.85&&f.clock<2.15){
     first??=tip;
     assert(tip.x<-.1&&-side*tip.z>.15,'tip alongside the forepaws');
     assert(tip.distanceTo(first)<.065,'only small tip motion while settled');
     assert(vertices.every(p=>p.x<.41&&p.y>.035&&Math.abs(p.z)<.41),'compact and above ground');
    }
    last=tip;
   }
   assert(last.x>.79,'standing brush extended again');
   assert(peak<6.5,hz+' Hz discontinuity '+peak);
  }
 });
}

const data={nodes:[[0,0,.624]]};
function tick(s){s.time+=.05;advanceFox(s,data,.05);}
test('A held rest waits for the unfolding path and chooses the free flank',()=>{
 const {s,f,m}=world();
 s.objectControls[id]={action:'rest',started:0};
 const a={id:child,p:[4,4,.64]};s.actors.push(a);
 const guest=s.eventGuests[child]={active:true,p:[1.32,0,.64]};
 assert(separation(m.p,m.yaw,guest.p)>.38);
 tick(s);assert.equal(f.phase,'look');
 guest.p=[.25,.96,.64];tick(s);
 assert.equal(f.phase,'rest');assert.equal(m.tailSide,-1);
 assert(foxBlocksStep(m,[.26,-1.36,.64],[.26,-1.30,.64]));
 assert(!foxBlocksStep(m,[.26,-1.30,.64],[.26,-1.36,.64]));
 assert(foxBlocksStep(m,[1.61,0,.64],[1.55,0,.64]));
 for(let i=0;i<700;i++)tick(s);
 assert.equal(foxPose(s).lie,1);
 guest.p=[.25,-.95,.64];tick(s);
 assert.equal(f.phase,'look','a guest entered the reserved side');
 assert.equal(m.tailSide,undefined);
 for(let i=0;i<14;i++)tick(s);
 assert.equal(f.phase,'rest');assert.equal(m.tailSide,1);
});

test('The tail reservation rotates with the fox and protects the whole path into a sit',()=>{
 const {m}=world();
 m.yaw=Math.PI/2;
 assert.equal(curlSide(m,[{p:[0,1.45,.64]}]),0);
 assert.equal(curlSide(m,[{p:[-.94,.25,.64]},{p:[.94,.25,.64]}]),0);
 assert.equal(curlSide(m,[{p:[-.94,.25,.64]}]),-1);
 assert(foxBlocksStep(m,[.67,.37,.64],[.63,.37,.64]));
 assert(!foxBlocksStep(m,[.63,.37,.64],[.67,.37,.64]));
});

test('The seated musician and the moving cyclist count even outside the walking roster',()=>{
 const {s,m}=world();
 s.residents={'resident.musician':{restPosition:[1.38,0,.64]},'resident.cyclist':{restPosition:[5,5,.64]}};
 assert.equal(curlSide(m,[],s),0);
 s.residents['resident.musician'].restPosition=[-2,0,.64];
 s.movers['bicycle.street_bicycle']={p:[.26,.95,.66]};
 assert.equal(curlSide(m,[],s),-1);
});

test('The moving brush clears a passing resident even beyond the body spine',()=>{
 const {s,f,m}=world('walk'),{frame,vertices}=rig();
 const a={id:child,p:[1.24,0,.64]};s.actors.push(a);
 for(let i=0;i<300;i++){
  f.clock=s.time=i/60;m.speed=m.strideWeight=1;m.distance=s.time;
  a.p[1]=Math.sin(i/60*2)*.85;
  assert(separation(m.p,m.yaw,a.p)>.38);
  frame(s,1/60);
  for(const p of vertices)assert(Math.hypot(a.p[0]-p.x,a.p[1]+p.z)>=.36+.12);
 }
});

test('Across-lane zuo yi rejects someone behind and follows the live recipient with the head',()=>{
 const {s,m,f}=world(),{frame,head}=rig();
 s.time=16;s.objectControls[id]={action:'greet',started:0,preserveOthers:true};
 s.actors=[{id:child,p:[1.95,0,.64]}];
 Object.assign(f,{motionVersion:3,command:'greet',seenControl:'greet:0',greetingTravel:2,greetingOrigin:[2,0,.624]});
 tick(s);assert.notEqual(f.phase,'greet');
 const q=[-3,1.5,.64];s.localWalkers={[child]:{root:q}};
 tick(s);assert.equal(f.phase,'greet');assert.equal(f.neighbor,child);
 assert(f.acrossLane&&!f.reacted);
 for(let i=0;i<26;i++){tick(s);frame(s,.05);}
 assert(foxPose(s).beg>.95);
 const v=new T.Vector3(-1,0,0).applyQuaternion(head.getWorldQuaternion(new T.Quaternion()));
 const d=new T.Vector3(q[0],0,-q[1]).sub(head.getWorldPosition(new T.Vector3()));
 v.y=d.y=0;
 assert(v.angleTo(d)<.12);assert.equal(m.yaw,0);
 q[0]=2;tick(s);
 assert(f.duration-f.clock<=.43,'lower the paws when the addressee leaves');
 assert.equal(m.yaw,0);
});
